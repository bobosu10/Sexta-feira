import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  authenticateWithGoogleOAuth,
  loadSavedGoogleOAuthConfig,
  loginAuthAccount,
  logoutAuthAccount,
  registerAuthAccount,
  requestPasswordResetEmailCode,
  resetPasswordWithRecovery,
  restorePersistedSession,
  validateStrongPassword,
} from "./authService";

const mockSendEmailFromAccount = vi.fn();
const mockBroadcastAuthChanged = vi.fn().mockResolvedValue(undefined);
const mockListenEmailOAuthCallback = vi.fn();
const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);
const settingsMap = new Map<string, string>();

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation(async (k: string, fb: string) =>
    settingsMap.has(k) ? settingsMap.get(k)! : fb
  ),
  setSetting: vi.fn().mockImplementation(async (k: string, v: string) => {
    settingsMap.set(k, v);
  }),
}));

vi.mock("@/lib/email/emailService", () => ({
  sendEmailFromAccount: (...args: unknown[]) => mockSendEmailFromAccount(...args),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastAuthChanged: (...args: unknown[]) => mockBroadcastAuthChanged(...args),
  listenEmailOAuthCallback: (...args: unknown[]) => mockListenEmailOAuthCallback(...args),
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
}));

describe("authService — senha forte, login único persistido, esqueci senha e Google OAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    settingsMap.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("valida política de senha forte (maiúscula, número, símbolo e 6+ caracteres)", async () => {
    expect(validateStrongPassword("abc123!").isValid).toBe(false); // sem maiúscula
    expect(validateStrongPassword("Abcdef!").isValid).toBe(false); // sem número
    expect(validateStrongPassword("Abcdef1").isValid).toBe(false); // sem símbolo
    expect(validateStrongPassword("Ab1!").isValid).toBe(false); // curta demais
    expect(validateStrongPassword("Sexta@2026").isValid).toBe(true);

    await expect(
      registerAuthAccount({
        name: "Lucas",
        email: "fraco@teste.com",
        password: "semSimbolo1",
        confirmPassword: "semSimbolo1",
      })
    ).rejects.toThrow(/símbolo/i);
  });

  it("cadastra conta com hash PBKDF2, persiste sessão única até logout e exige login ao sair", async () => {
    const { user, recoveryKey } = await registerAuthAccount({
      name: "Lucas Silva",
      email: "lucas@sextafeira.app",
      password: "Minha@Senha123",
      confirmPassword: "Minha@Senha123",
    });

    expect(user.name).toBe("Lucas Silva");
    expect(recoveryKey).toMatch(/^SF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(mockBroadcastAuthChanged).toHaveBeenCalled();

    const restored = await restorePersistedSession();
    expect(restored.hasAnyAccount).toBe(true);
    expect(restored.user?.email).toBe("lucas@sextafeira.app");

    await logoutAuthAccount();
    const afterLogout = await restorePersistedSession();
    expect(afterLogout.hasAnyAccount).toBe(true);
    expect(afterLogout.user).toBeNull();

    await expect(
      loginAuthAccount({ email: "lucas@sextafeira.app", password: "Senha@Errada1" })
    ).rejects.toThrow(/Senha incorreta/i);

    const loggedIn = await loginAuthAccount({
      email: "lucas@sextafeira.app",
      password: "Minha@Senha123",
    });
    expect(loggedIn.id).toBe(user.id);
    const restoredAgain = await restorePersistedSession();
    expect(restoredAgain.user?.id).toBe(user.id);
  });

  it("permite redefinir senha forte com Chave de Recuperação offline e também via código por e-mail", async () => {
    const { recoveryKey } = await registerAuthAccount({
      name: "Lucas",
      email: "lucas@teste.com",
      password: "Senha@Antiga1",
      confirmPassword: "Senha@Antiga1",
    });
    await logoutAuthAccount();

    const userAfterKey = await resetPasswordWithRecovery({
      email: "lucas@teste.com",
      recoveryCodeOrKey: recoveryKey,
      newPassword: "Nova#Senha456",
      confirmPassword: "Nova#Senha456",
    });
    expect(userAfterKey.email).toBe("lucas@teste.com");

    await logoutAuthAccount();
    await expect(
      loginAuthAccount({ email: "lucas@teste.com", password: "Senha@Antiga1" })
    ).rejects.toThrow(/Senha incorreta/i);
    await expect(
      loginAuthAccount({ email: "lucas@teste.com", password: "Nova#Senha456" })
    ).resolves.toMatchObject({ email: "lucas@teste.com" });

    let capturedCode = "";
    mockSendEmailFromAccount.mockImplementationOnce(async (payload: { body: string }) => {
      const m = payload.body.match(/(\d{6})/);
      capturedCode = m ? m[1] : "";
      return { ok: true, message: "Enviado" };
    });

    await logoutAuthAccount();
    const req = await requestPasswordResetEmailCode("lucas@teste.com");
    expect(req.sentViaEmail).toBe(true);
    expect(capturedCode).toHaveLength(6);

    const userAfterEmailCode = await resetPasswordWithRecovery({
      email: "lucas@teste.com",
      recoveryCodeOrKey: capturedCode,
      newPassword: "Senha!Final789",
      confirmPassword: "Senha!Final789",
    });
    expect(userAfterEmailCode.email).toBe("lucas@teste.com");
  });

  it("cria conta e faz login expresso via Google OAuth 2.0 PKCE com sessão única persistida", async () => {
    mockListenEmailOAuthCallback.mockImplementation(async (_port: number, state: string) => ({
      code: "google_auth_code_xyz",
      state,
    }));

    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("oauth2.googleapis.com/token")) {
        return {
          ok: true,
          json: async () => ({ access_token: "ya29.test_token" }),
        };
      }
      if (url.includes("googleapis.com/oauth2/v3/userinfo")) {
        return {
          ok: true,
          json: async () => ({
            email: "lucas.google@gmail.com",
            name: "Lucas Google",
          }),
        };
      }
      return { ok: false, status: 404, text: async () => "not found" };
    });
    vi.stubGlobal("fetch", fetchMock);

    // 1. Primeira vez: cria conta automaticamente via Google
    const first = await authenticateWithGoogleOAuth({
      clientId: "123456.apps.googleusercontent.com",
    });
    expect(first.isNewAccount).toBe(true);
    expect(first.user.email).toBe("lucas.google@gmail.com");
    expect(first.recoveryKey).toMatch(/^SF-/);
    expect(mockOpenExternalUrl).toHaveBeenCalledWith(
      expect.stringContaining("accounts.google.com/o/oauth2/v2/auth")
    );

    // 2. Após logout, entrar com Google reutiliza a mesma conta sem duplicar
    await logoutAuthAccount();
    const second = await authenticateWithGoogleOAuth({
      clientId: "123456.apps.googleusercontent.com",
    });
    expect(second.isNewAccount).toBe(false);
    expect(second.user.id).toBe(first.user.id);
    expect(second.recoveryKey).toBeNull();
  });

  it("carrega credenciais Google OAuth embutidas via VITE_GOOGLE_CLIENT_ID (.env.local) em modo 1-clique", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "bundled-client.apps.googleusercontent.com");
    vi.stubEnv("VITE_GOOGLE_CLIENT_SECRET", "bundled-secret-123");
    try {
      const cfg = await loadSavedGoogleOAuthConfig();
      expect(cfg.fromBuildEnv).toBe(true);
      expect(cfg.clientId).toBe("bundled-client.apps.googleusercontent.com");
      expect(cfg.clientSecret).toBe("bundled-secret-123");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
