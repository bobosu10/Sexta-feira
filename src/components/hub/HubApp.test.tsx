import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HubApp } from "./HubApp";
import { useAssistantStore } from "@/stores/assistantStore";
import { useAuthStore } from "@/stores/authStore";
import { useWeatherStore } from "@/stores/weatherStore";

const mockSetSetting = vi.fn().mockResolvedValue(undefined);
const mockGetDashboardCounts = vi.fn().mockResolvedValue({
  engine: "sqlite",
  workoutPlans: 2,
  workoutLogs: 5,
  agendaEvents: 3,
  financeTransactions: 4,
  financeInvestments: 1,
  financeGoals: 1,
});
const mockSetAutostartEnabled = vi.fn().mockResolvedValue(true);
const mockGetAutostartStatus = vi.fn().mockResolvedValue({
  enabled: false,
  targetPath: null,
  isDevTarget: false,
  needsRepair: false,
  disabledByTaskManager: false,
  message: null,
});
const mockSetAutostartStatus = vi.fn().mockImplementation(async (active: boolean) => ({
  enabled: active,
  targetPath: active ? "E:\\PROJETOS\\Sexta-feira\\src-tauri\\target\\release\\sexta-feira.exe" : null,
  isDevTarget: false,
  needsRepair: false,
  disabledByTaskManager: false,
  message: active
    ? "Inicialização automática ativada (standalone)."
    : "Inicialização automática desativada.",
}));
const mockSendNotification = vi.fn().mockResolvedValue(true);
const mockBroadcastSettings = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: (...args: unknown[]) => mockSetSetting(...args),
  getDashboardCounts: () => mockGetDashboardCounts(),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  getAppVersion: vi.fn().mockResolvedValue("0.8.0"),
  getAutostartEnabled: vi.fn().mockResolvedValue(false),
  getAutostartStatus: (...args: unknown[]) => mockGetAutostartStatus(...args),
  setAutostartEnabled: (...args: unknown[]) => mockSetAutostartEnabled(...args),
  setAutostartStatus: (...args: unknown[]) => mockSetAutostartStatus(...args),
  sendDesktopNotification: (...args: unknown[]) => mockSendNotification(...args),
  broadcastSettings: (...args: unknown[]) => mockBroadcastSettings(...args),
  broadcastWorkoutTimer: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaChanged: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaAlert: vi.fn().mockResolvedValue(undefined),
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
  getSpotifySmtcStatus: vi.fn().mockResolvedValue(null),
  controlSpotifySmtc: vi.fn().mockResolvedValue(true),
  seekSpotifySmtc: vi.fn().mockResolvedValue(true),
  getSpotifyAudioPeak: vi.fn().mockResolvedValue(0),
  setSpotifyAudioVolume: vi.fn().mockResolvedValue(70),
  setSpotifyAudioMute: vi.fn().mockResolvedValue(true),
  broadcastSpotifyChanged: vi.fn().mockResolvedValue(undefined),
  onSpotifyChanged: vi.fn().mockResolvedValue(null),
  broadcastWhatsAppChanged: vi.fn().mockResolvedValue(undefined),
  onWhatsAppChanged: vi.fn().mockResolvedValue(null),
  broadcastEmailChanged: vi.fn().mockResolvedValue(undefined),
  onEmailChanged: vi.fn().mockResolvedValue(null),
  broadcastAuthChanged: vi.fn().mockResolvedValue(undefined),
  onAuthChanged: vi.fn().mockResolvedValue(null),
  fetchImapEmailsNative: vi.fn().mockResolvedValue([]),
  markImapEmailReadNative: vi.fn().mockResolvedValue(true),
  sendSmtpEmailNative: vi.fn().mockResolvedValue({ sent: true, message: "OK" }),
  listenEmailOAuthCallback: vi.fn(),
  cancelEmailOAuth: vi.fn().mockResolvedValue(undefined),
  startGowaGateway: vi.fn().mockResolvedValue({ started: false, installed: false, message: "" }),
  installGowaGateway: vi.fn().mockResolvedValue({ started: false, installed: false, message: "" }),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  listenSpotifyOAuthCallback: vi.fn(),
  cancelOpenRouterOAuth: vi.fn().mockResolvedValue(undefined),
  listenOpenRouterOAuthCallback: vi.fn(),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("HubApp — rotina de testes de navegação e configurações", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAssistantStore.setState({
      mascotState: "idle",
      isExpanded: false,
      muted: false,
      assistantMode: "no-ai",
      statusMessage: null,
    });
  });

  it(
    "navega por todas as 8 abas da sidebar (incluindo Spotify, WhatsApp e E-mail) e recolhe/expande o menu lateral",
    async () => {
    const user = userEvent.setup();
    render(<HubApp initialTab="inicio" />);

    await waitFor(() => {
      expect(screen.getByText(/SQLite local ativo/i)).toBeInTheDocument();
      expect(screen.getByTestId("hub-smoke-header")).toBeInTheDocument();
      expect(screen.getByTestId("hub-header-actions")).toBeInTheDocument();
      expect(screen.getByTestId("hub-main-scroll")).toBeInTheDocument();
      expect(screen.getByTestId("inicio-paper-mini-calendar")).toBeInTheDocument();
      expect(screen.getByTestId("header-paper-calendar-clock")).toBeInTheDocument();
      expect(screen.getByTestId("header-stacked-clock")).toBeInTheDocument();
    });

    // Ordem horizontal no cabeçalho: Recarregar -> (Recolher quando overlay) -> Calendário físico à direita
    const actionsEl = screen.getByTestId("hub-header-actions");
    const refreshBtn = within(actionsEl).getByRole("button", { name: /Atualizar dados do banco local/i });
    const calBtn = within(actionsEl).getByRole("button", { name: /Abrir Agenda e Calendário/i });
    expect(refreshBtn.compareDocumentPosition(calBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Clicar no calendário físico do cabeçalho abre diretamente a aba Agenda
    await user.click(screen.getByRole("button", { name: /Abrir Agenda e Calendário/i }));
    await waitFor(() => {
      expect(screen.getByText(/Agenda & Calendário/i)).toBeInTheDocument();
    });

    const sidebarNav = screen.getByRole("navigation");

    await user.click(within(sidebarNav).getByRole("button", { name: /Treinos/i }));
    await waitFor(() => {
      expect(screen.getByText(/Treinos — Academia & Corrida/i)).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /Agenda/i }));
    await waitFor(() => {
      expect(screen.getByText(/Agenda & Calendário/i)).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /Financeiro/i }));
    await waitFor(() => {
      expect(screen.getByText(/Investimentos & Financeiro/i)).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /Spotify/i }));
    await waitFor(() => {
      expect(screen.getByText(/Spotify — Player & Controle/i)).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /WhatsApp/i }));
    await waitFor(() => {
      expect(screen.getByTestId("whatsapp-gowa-settings-card")).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /E-mail/i }));
    await waitFor(() => {
      expect(screen.getByTestId("email-hub-view")).toBeInTheDocument();
    });

    await user.click(within(sidebarNav).getByRole("button", { name: /Configurações/i }));
    await waitFor(() => {
      expect(screen.getByText(/Configurações do Sistema/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Recolher menu lateral/i }));
    expect(screen.getByRole("button", { name: /Expandir menu lateral/i })).toBeInTheDocument();
  }, 15000);

  it("valida todos os controles interativos da aba Configurações e o botão Atualizar", async () => {
    const user = userEvent.setup();
    render(<HubApp initialTab="configuracoes" />);

    await waitFor(() => {
      expect(screen.getByText(/Configurações do Sistema/i)).toBeInTheDocument();
    });

    const switches = screen.getAllByRole("switch");
    // 1. Iniciar com o Windows
    await user.click(switches[0]);
    await waitFor(() => {
      expect(mockSetAutostartStatus).toHaveBeenCalledWith(true);
      expect(mockSetSetting).toHaveBeenCalledWith("autostart", "true");
    });

    // 2. Efeitos sonoros da Ilha
    await user.click(switches[1]);
    expect(mockSetSetting).toHaveBeenCalledWith("muted", "true");
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ muted: true });

    // 2b. Resumo proativo ao iniciar o app
    await user.click(screen.getByRole("switch", { name: /Resumo proativo ao iniciar o app/i }));
    expect(mockSetSetting).toHaveBeenCalledWith("morning_briefing_enabled", "false");
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ morningBriefingEnabled: false });

    // 3. Testar notificação nativa
    await user.click(screen.getByRole("button", { name: /Testar notificação/i }));
    await waitFor(() => {
      expect(mockSendNotification).toHaveBeenCalled();
      expect(screen.getByText(/Notificação enviada/i)).toBeInTheDocument();
    });

    // 4. Selecionar modo IA na Nuvem, validar Conexão Expressa, provedor OpenAI, pensamento Alto e salvar
    expect(screen.getByTestId("ai-express-connect-card")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Conectar OpenRouter \(1 clique\)/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Colar chave e conectar/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Detectar Ollama \/ LM Studio/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /IA na Nuvem/i }));
    expect(mockSetSetting).toHaveBeenCalledWith("assistantMode", "cloud-ai");
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ assistantMode: "cloud-ai" });

    await user.selectOptions(screen.getByLabelText(/Provedor de IA/i), "openai");
    await user.click(screen.getByRole("button", { name: /^Alto$/i }));
    await user.click(screen.getByRole("button", { name: /Testar conexão/i }));
    await waitFor(() => {
      expect(screen.getByTestId("ai-connection-test-result")).toHaveTextContent(
        /Informe sua chave de API/i
      );
    });
    await user.click(screen.getByRole("button", { name: /Salvar configurações de IA/i }));
    await waitFor(() => {
      expect(screen.getByText(/Configurações de Inteligência salvas/i)).toBeInTheDocument();
    });

    // 5. Botão Atualizar no cabeçalho
    const beforeCalls = mockGetDashboardCounts.mock.calls.length;
    await user.click(screen.getByRole("button", { name: /Atualizar dados do banco local/i }));
    await waitFor(() => {
      expect(mockGetDashboardCounts.mock.calls.length).toBeGreaterThan(beforeCalls);
    });
  });

  it("exibe aviso de reparo quando o autostart aponta para binário dev e mostra erro claro se falhar", async () => {
    mockGetAutostartStatus.mockResolvedValueOnce({
      enabled: false,
      targetPath: "E:\\PROJETOS\\Sexta-feira\\src-tauri\\target\\debug\\sexta-feira.exe",
      isDevTarget: true,
      needsRepair: true,
      disabledByTaskManager: false,
      message:
        "A entrada atual no Windows aponta para o executável de desenvolvimento (target\\debug).",
    });
    mockSetAutostartStatus.mockRejectedValueOnce(
      new Error("Execute 'pnpm build:standalone' para gerar o executável standalone.")
    );

    const user = userEvent.setup();
    render(<HubApp initialTab="configuracoes" />);

    await waitFor(() => {
      expect(
        screen.getByText(/aponta para o executável de desenvolvimento/i)
      ).toBeInTheDocument();
    });

    const switches = screen.getAllByRole("switch");
    await user.click(switches[0]);

    await waitFor(() => {
      expect(screen.getByText(/pnpm build:standalone/i)).toBeInTheDocument();
    });
  });

  it("executa ações rápidas (+ Tarefa, + Gasto, + Nota) e alterna Pulso Vivo no Bento Grid do Início", async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    render(<HubApp initialTab="inicio" />);

    await waitFor(() => {
      expect(screen.getByTestId("inicio-bento-dashboard")).toBeInTheDocument();
    });

    // Cria uma tarefa rápida pela pílula "+ Tarefa"
    await user.click(screen.getByRole("button", { name: /\+ Tarefa/i }));
    await user.type(screen.getByLabelText(/Texto da ação rápida/i), "Enviar proposta");
    await user.click(screen.getByRole("button", { name: /^Salvar$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Tarefa "Enviar proposta" salvo na Agenda/i)).toBeInTheDocument();
    });

    // Cria uma nota rápida pela pílula "+ Nota"
    await user.click(screen.getByRole("button", { name: /\+ Nota/i }));
    await user.type(screen.getByLabelText(/Texto da ação rápida/i), "Ideia de vídeo para sexta");
    await user.click(screen.getByRole("button", { name: /^Salvar$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Nota rápida salva/i)).toBeInTheDocument();
    });

    // Alterna Pulso Vivo para Inbox & Som
    await user.click(screen.getByRole("button", { name: /Inbox & Som/i }));
    expect(screen.getByText(/Spotify em repouso/i)).toBeInTheDocument();

    // Arte animada do Rio de Janeiro no Hero alterna Dia ↔ Noite conforme Open-Meteo
    const backdrop = screen.getByTestId("rio-hero-backdrop");
    expect(backdrop).toBeInTheDocument();
    useWeatherStore.getState().applyExternalSnapshot({
      cityLabel: "Rio de Janeiro, RJ",
      latitude: -22.9068,
      longitude: -43.1729,
      temperature: 27,
      apparentTemperature: 29,
      windSpeed: 12,
      weatherCode: 0,
      condition: "Céu limpo",
      maxToday: 31,
      minToday: 23,
      rainChance: 10,
      isDay: false,
      sunrise: "05:18",
      sunset: "18:43",
      fetchedAtMs: Date.now(),
    });
    await waitFor(() => {
      expect(screen.getByTestId("rio-hero-backdrop")).toHaveAttribute("data-solar-mode", "night");
      expect(screen.getByTestId("rio-hero-artwork-night")).toBeInTheDocument();
      expect(screen.getByTestId("inicio-weather-pill")).toHaveTextContent(/Rio de Janeiro, RJ · 27°C/i);
    });
  });

  it("expande o Hub dentro da própria Ilha Dinâmica (sem barra de tarefas) e recolhe via botão ou tecla Esc", async () => {
    const user = userEvent.setup();
    const onCloseToIsland = vi.fn();
    render(
      <HubApp initialTab="inicio" isIslandOverlay onCloseToIsland={onCloseToIsland} />
    );

    const shell = await screen.findByTestId("hub-root-shell");
    expect(shell).toHaveAttribute("data-island-overlay", "true");
    expect(shell).toHaveAttribute("data-closing", "false");

    const collapseBtn = screen.getByTestId("hub-collapse-to-island-button");
    await user.click(collapseBtn);

    expect(shell).toHaveAttribute("data-closing", "true");
    await waitFor(
      () => {
        expect(onCloseToIsland).toHaveBeenCalledTimes(1);
      },
      { timeout: 1500 }
    );

    // Também recolhe via tecla Esc fora de inputs
    const onCloseEsc = vi.fn();
    render(<HubApp initialTab="agenda" isIslandOverlay onCloseToIsland={onCloseEsc} />);
    await screen.findByTestId("calendar-month-view");
    await user.keyboard("{Escape}");
    await waitFor(
      () => {
        expect(onCloseEsc).toHaveBeenCalledTimes(1);
      },
      { timeout: 1500 }
    );
  });

  it("exibe foto de perfil do e-mail na barra lateral e permite alterar ou restaurar nas Configurações", async () => {
    const user = userEvent.setup();
    const googleUrl = "https://lh3.googleusercontent.com/a/lucas-email-photo";
    const originalHydrate = useAuthStore.getState().hydrate;
    const originalUpdate = useAuthStore.getState().updateAvatar;
    const originalReset = useAuthStore.getState().resetAvatar;

    useAuthStore.setState({
      status: "authenticated",
      user: {
        id: "usr_lucas",
        name: "Lucas Barbosa",
        email: "lucas@gmail.com",
        createdAt: "2026-12-26T00:00:00.000Z",
        avatarUrl: googleUrl,
        avatarSource: "email",
        emailAvatarUrl: googleUrl,
      },
      hydrate: vi.fn().mockResolvedValue(undefined),
      updateAvatar: vi.fn().mockImplementation(async (dataUrl: string) => {
        useAuthStore.setState((state) => ({
          user: state.user
            ? { ...state.user, avatarUrl: dataUrl, avatarSource: "custom" }
            : null,
        }));
      }),
      resetAvatar: vi.fn().mockImplementation(async () => {
        useAuthStore.setState((state) => ({
          user: state.user
            ? { ...state.user, avatarUrl: googleUrl, avatarSource: "email" }
            : null,
        }));
      }),
    });

    try {
      render(<HubApp initialTab="configuracoes" />);

      const sidebarAvatar = await screen.findByTestId("sidebar-user-avatar");
      expect(sidebarAvatar).toHaveAttribute("data-avatar-mode", "image");
      expect(within(sidebarAvatar).getByRole("img")).toHaveAttribute("src", googleUrl);

      const settingsAvatar = screen.getByTestId("settings-user-avatar");
      expect(within(settingsAvatar).getByRole("img")).toHaveAttribute("src", googleUrl);
      expect(screen.getByText(/Foto do e-mail/i)).toBeInTheDocument();

      // Altera para foto personalizada mesmo já tendo foto do e-mail
      const fileInput = screen.getByTestId("profile-photo-file-input") as HTMLInputElement;
      const customFile = new File([new Uint8Array([137, 80, 78, 71])], "nova-foto.png", {
        type: "image/png",
      });
      await user.upload(fileInput, customFile);

      await waitFor(() => {
        expect(screen.getByText(/Foto de perfil atualizada e salva localmente/i)).toBeInTheDocument();
        expect(screen.getByText(/Foto personalizada/i)).toBeInTheDocument();
      });
      expect(within(screen.getByTestId("sidebar-user-avatar")).getByRole("img").getAttribute("src")).toMatch(
        /^data:image\/png;base64,/
      );

      // Restaura foto original do e-mail em 1 clique
      await user.click(screen.getByRole("button", { name: /Usar foto do e-mail/i }));
      await waitFor(() => {
        expect(screen.getByText(/Foto do e-mail/i)).toBeInTheDocument();
        expect(within(screen.getByTestId("sidebar-user-avatar")).getByRole("img")).toHaveAttribute(
          "src",
          googleUrl
        );
      });
    } finally {
      useAuthStore.setState({
        status: "guest",
        user: null,
        hydrate: originalHydrate,
        updateAvatar: originalUpdate,
        resetAvatar: originalReset,
      });
    }
  });
});
