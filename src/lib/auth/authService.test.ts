import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  loginAuthAccount,
  logoutAuthAccount,
  registerAuthAccount,
  requestPasswordResetEmailCode,
  resetPasswordWithRecovery,
  restorePersistedSession,
} from "./authService";

const mockSendEmailFromAccount = vi.fn();
const mockBroadcastAuthChanged = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockResolvedValue(""),
  setSetting: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/email/emailService", () => ({
  sendEmailFromAccount: (...args: unknown[]) => mockSendEmailFromAccount(...args),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastAuthChanged: (...args: unknown[]) => mockBroadcastAuthChanged(...args),
}));

describe("authService — registro, login único persistido, logout e esqueci minha senha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("cadastra conta com hash PBKDF2, persiste sessão única até logout e exige login ao sair", async () => {
    const { user, recoveryKey } = await registerAuthAccount({
      name: "Lucas Silva",
      email: "lucas@sextafeira.app",
      password: "MinhaSenha123",
      confirmPassword: "MinhaSenha123",
    });

    expect(user.name).toBe("Lucas Silva");
    expect(recoveryKey).toMatch(/^SF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(mockBroadcastAuthChanged).toHaveBeenCalled();

    // Sessão permanece ativa sem pedir login novamente
    const restored = await restorePersistedSession();
    expect(restored.hasAnyAccount).toBe(true);
    expect(restored.user?.email).toBe("lucas@sextafeira.app");

    // Usuário clica em Sair (Logout) -> sessão encerrada
    await logoutAuthAccount();
    const afterLogout = await restorePersistedSession();
    expect(afterLogout.hasAnyAccount).toBe(true);
    expect(afterLogout.user).toBeNull();

    // Senha errada é rejeitada
    await expect(
      loginAuthAccount({ email: "lucas@sextafeira.app", password: "SenhaErrada" })
    ).rejects.toThrow(/Senha incorreta/i);

    // Login com senha correta restaura sessão persistente
    const loggedIn = await loginAuthAccount({
      email: "lucas@sextafeira.app",
      password: "MinhaSenha123",
    });
    expect(loggedIn.id).toBe(user.id);
    const restoredAgain = await restorePersistedSession();
    expect(restoredAgain.user?.id).toBe(user.id);
  });

  it("permite redefinir senha com Chave de Recuperação offline e também via código por e-mail", async () => {
    const { recoveryKey } = await registerAuthAccount({
      name: "Lucas",
      email: "lucas@teste.com",
      password: "SenhaAntiga1",
      confirmPassword: "SenhaAntiga1",
    });
    await logoutAuthAccount();

    // 1. Redefinição via Chave de Recuperação offline
    const userAfterKey = await resetPasswordWithRecovery({
      email: "lucas@teste.com",
      recoveryCodeOrKey: recoveryKey,
      newPassword: "NovaSenha456",
      confirmPassword: "NovaSenha456",
    });
    expect(userAfterKey.email).toBe("lucas@teste.com");

    await logoutAuthAccount();
    await expect(
      loginAuthAccount({ email: "lucas@teste.com", password: "SenhaAntiga1" })
    ).rejects.toThrow(/Senha incorreta/i);
    await expect(
      loginAuthAccount({ email: "lucas@teste.com", password: "NovaSenha456" })
    ).resolves.toMatchObject({ email: "lucas@teste.com" });

    // 2. Redefinição via código de 6 dígitos enviado pelo e-mail conectado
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
      newPassword: "SenhaFinal789",
      confirmPassword: "SenhaFinal789",
    });
    expect(userAfterEmailCode.email).toBe("lucas@teste.com");
  });
});
