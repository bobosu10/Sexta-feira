import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HubApp } from "@/components/hub/HubApp";
import { useAuthStore } from "@/stores/authStore";
import { AuthScreen } from "./AuthScreen";

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: vi.fn().mockResolvedValue(undefined),
  getDashboardCounts: vi.fn().mockResolvedValue({
    engine: "sqlite",
    workoutPlans: 1,
    workoutLogs: 2,
    agendaEvents: 1,
    financeTransactions: 2,
    financeInvestments: 1,
    financeGoals: 1,
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => true,
  getAppVersion: vi.fn().mockResolvedValue("0.21.0"),
  getAutostartEnabled: vi.fn().mockResolvedValue(false),
  getAutostartStatus: vi.fn().mockResolvedValue({
    enabled: false,
    targetPath: null,
    isDevTarget: false,
    needsRepair: false,
    disabledByTaskManager: false,
    message: null,
  }),
  setAutostartEnabled: vi.fn().mockResolvedValue(true),
  setAutostartStatus: vi.fn().mockResolvedValue({
    enabled: true,
    targetPath: null,
    isDevTarget: false,
    needsRepair: false,
    disabledByTaskManager: false,
    message: null,
  }),
  sendDesktopNotification: vi.fn().mockResolvedValue(true),
  broadcastSettings: vi.fn().mockResolvedValue(undefined),
  broadcastWorkoutTimer: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaChanged: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaAlert: vi.fn().mockResolvedValue(undefined),
  broadcastSpotifyChanged: vi.fn().mockResolvedValue(undefined),
  broadcastWhatsAppChanged: vi.fn().mockResolvedValue(undefined),
  broadcastEmailChanged: vi.fn().mockResolvedValue(undefined),
  broadcastAuthChanged: vi.fn().mockResolvedValue(undefined),
  onHubNavigate: vi.fn().mockResolvedValue(null),
  onHubClosing: vi.fn().mockResolvedValue(null),
  onHubExpand: vi.fn().mockResolvedValue(null),
  onHubCollapseRequest: vi.fn().mockResolvedValue(null),
  onSettingsUpdated: vi.fn().mockResolvedValue(null),
  onWorkoutTimerUpdate: vi.fn().mockResolvedValue(null),
  requestWorkoutTimerSync: vi.fn().mockResolvedValue(undefined),
  onWorkoutTimerSyncRequest: vi.fn().mockResolvedValue(null),
  onAgendaChanged: vi.fn().mockResolvedValue(null),
  onAgendaAlert: vi.fn().mockResolvedValue(null),
  onSpotifyChanged: vi.fn().mockResolvedValue(null),
  onWhatsAppChanged: vi.fn().mockResolvedValue(null),
  onEmailChanged: vi.fn().mockResolvedValue(null),
  onAuthChanged: vi.fn().mockResolvedValue(null),
  getSpotifySmtcStatus: vi.fn().mockResolvedValue(null),
  controlSpotifySmtc: vi.fn().mockResolvedValue(true),
  seekSpotifySmtc: vi.fn().mockResolvedValue(true),
  getSpotifyAudioPeak: vi.fn().mockResolvedValue(0),
  setSpotifyAudioVolume: vi.fn().mockResolvedValue(70),
  setSpotifyAudioMute: vi.fn().mockResolvedValue(true),
  startGowaGateway: vi.fn().mockResolvedValue({ started: false, installed: false, message: "" }),
  installGowaGateway: vi.fn().mockResolvedValue({ started: false, installed: false, message: "" }),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  listenSpotifyOAuthCallback: vi.fn(),
  cancelOpenRouterOAuth: vi.fn().mockResolvedValue(undefined),
  listenOpenRouterOAuthCallback: vi.fn(),
  fetchImapEmailsNative: vi.fn().mockResolvedValue([]),
  markImapEmailReadNative: vi.fn().mockResolvedValue(true),
  sendSmtpEmailNative: vi.fn().mockResolvedValue({ sent: true, message: "OK" }),
  listenEmailOAuthCallback: vi.fn(),
  cancelEmailOAuth: vi.fn().mockResolvedValue(undefined),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: { play: vi.fn() },
}));

describe("AuthScreen + HubApp — fluxo ponta a ponta de Registro, Login único, Logout e Esqueci Senha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
    vi.stubEnv("VITE_GOOGLE_CLIENT_SECRET", "");
    window.localStorage.clear();
    useAuthStore.setState({
      status: "unauthenticated",
      user: null,
      hasAnyAccount: false,
      lastRecoveryKey: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("navega entre Login, Registro e Esqueci minha senha na AuthScreen", async () => {
    const user = userEvent.setup();
    render(<AuthScreen />);

    expect(screen.getByText(/Entrar na Sexta-Feira/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Entrar com o Google/i })).toBeInTheDocument();

    // Botão Google abre configuração rápida quando ainda não há Client ID
    await user.click(screen.getByTestId("auth-google-button"));
    expect(screen.getByTestId("auth-google-config-panel")).toBeInTheDocument();

    // Link para Registro mostra botão "Criar conta com o Google" e checklist de senha forte
    await user.click(screen.getByRole("button", { name: /Criar conta \(Registro\)/i }));
    expect(screen.getByText(/Criar sua conta/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Criar conta com o Google/i })).toBeInTheDocument();
    expect(screen.getByTestId("password-rules-checklist")).toBeInTheDocument();

    // Volta para Login e abre Esqueci minha senha
    await user.click(screen.getByRole("button", { name: /Voltar para o login/i }));
    await user.click(screen.getByRole("button", { name: /Esqueci minha senha/i }));
    expect(screen.getByText(/Recuperar acesso/i)).toBeInTheDocument();
  });

  it("registra conta no Hub, exibe Chave de Recuperação, sai da conta e exige novo login (e permite redefinir senha)", async () => {
    const user = userEvent.setup();
    // Simula desktop exigindo login na primeira abertura
    useAuthStore.setState({ status: "unauthenticated", user: null, hasAnyAccount: false });
    render(<HubApp initialTab="inicio" />);

    expect(screen.getByTestId("auth-screen")).toBeInTheDocument();

    // 1. Cria conta com senha forte (maiúscula + número + símbolo)
    await user.click(screen.getByRole("button", { name: /Criar conta \(Registro\)/i }));
    await user.type(screen.getByLabelText(/Seu nome/i), "Lucas");
    await user.type(screen.getByLabelText(/^E-mail$/i), "lucas@hub.app");
    await user.type(screen.getByLabelText(/^Senha$/i), "Segredo@123");
    await user.type(screen.getByLabelText(/Confirmar senha/i), "Segredo@123");
    await user.click(screen.getByRole("button", { name: /Criar conta e entrar/i }));

    // 2. Entra no Hub com saudação personalizada + Chave de Recuperação
    const recoveryBanner = await screen.findByTestId("recovery-key-banner", {}, { timeout: 4000 });
    const recoveryKey = recoveryBanner.textContent?.match(/SF-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/)?.[0] ?? "";
    expect(recoveryKey).toMatch(/^SF-/);
    expect(screen.getByText(/Lucas!/i)).toBeInTheDocument();
    expect(screen.getByTestId("sidebar-auth-profile")).toHaveTextContent("Lucas");

    // 3. Clica em Sair da conta na sidebar -> volta para a tela de Login
    await user.click(screen.getByRole("button", { name: /Sair da conta/i }));
    await waitFor(
      () => {
        expect(screen.getByTestId("auth-screen")).toBeInTheDocument();
      },
      { timeout: 3000 }
    );

    // 4. Usa "Esqueci minha senha" com a chave de recuperação e entra novamente
    await user.click(screen.getByRole("button", { name: /Esqueci minha senha/i }));
    await user.type(screen.getByLabelText(/^E-mail$/i), "lucas@hub.app");
    await user.type(screen.getByLabelText(/Código por e-mail ou Chave de Recuperação/i), recoveryKey);
    await user.type(screen.getByLabelText(/^Nova senha$/i), "Nova@Senha999");
    await user.type(screen.getByLabelText(/Confirmar nova senha/i), "Nova@Senha999");
    await user.click(screen.getByRole("button", { name: /Redefinir senha e entrar/i }));

    await waitFor(
      () => {
        expect(screen.getByTestId("hub-root-shell")).toBeInTheDocument();
      },
      { timeout: 5000 }
    );
  }, 15000);
});
