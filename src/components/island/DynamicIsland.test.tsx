import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import gsap from "gsap";
import { DynamicIsland } from "./DynamicIsland";
import { INTRO_TIME_SCALE } from "./IslandIntroStage";
import { soundEngine } from "@/lib/soundEngine";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAiActivityStore } from "@/stores/aiActivityStore";
import { useAssistantStore } from "@/stores/assistantStore";
import { saveEmailAccount, upsertEmailMessages } from "@/lib/email/emailDb";
import { useEmailStore } from "@/stores/emailStore";
import { useHubOverlayStore } from "@/stores/hubOverlayStore";
import { useSpotifyStore } from "@/stores/spotifyStore";
import { EMPTY_GOWA_STATUS, useWhatsAppStore } from "@/stores/whatsappStore";
import { DEFAULT_WHATSAPP_CONFIG } from "@/lib/whatsapp/whatsappDb";
import { EMPTY_SPOTIFY_AUTH } from "@/lib/spotify/spotifyAuth";
import { clearLyricsCache } from "@/lib/spotify/lyricsService";
import { EMPTY_SPOTIFY_PLAYBACK } from "@/lib/spotify/spotifyService";
import { INITIAL_WORKOUT_TIMER, useWorkoutTimerStore } from "@/stores/workoutTimerStore";

const mockOpenHubWindow = vi.fn().mockResolvedValue(undefined);
const mockBroadcastSettings = vi.fn().mockResolvedValue(undefined);
const mockBroadcastWorkoutTimer = vi.fn().mockResolvedValue(undefined);
const mockSyncIslandHitbox = vi.fn().mockResolvedValue(undefined);
const mockSetIslandLayer = vi.fn().mockResolvedValue(undefined);
const mockSetSetting = vi.fn().mockResolvedValue(undefined);

let hubReturnedCallback: (() => void) | null = null;
let summonCallback: ((open: boolean) => void) | null = null;
let settingsUpdatedCallback:
  | ((payload: { muted?: boolean; assistantMode?: "no-ai" | "cloud-ai"; aiConfigUpdated?: boolean }) => void)
  | null = null;

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  getActiveShortcut: vi.fn().mockResolvedValue("Ctrl+Shift+Espaço"),
  syncIslandHitbox: (...args: unknown[]) => mockSyncIslandHitbox(...args),
  setIslandLayer: (...args: unknown[]) => mockSetIslandLayer(...args),
  openHubWindow: (...args: unknown[]) => mockOpenHubWindow(...args),
  broadcastSettings: (...args: unknown[]) => mockBroadcastSettings(...args),
  broadcastWorkoutTimer: (...args: unknown[]) => mockBroadcastWorkoutTimer(...args),
  sendDesktopNotification: vi.fn().mockResolvedValue(true),
  onIslandSummon: vi.fn().mockImplementation((cb: (open: boolean) => void) => {
    summonCallback = cb;
    return Promise.resolve(() => {
      summonCallback = null;
    });
  }),
  onIslandShortcutToggle: vi.fn().mockResolvedValue(null),
  onIslandBlur: vi.fn().mockResolvedValue(null),
  onIslandHubReturned: vi.fn().mockImplementation((cb: () => void) => {
    hubReturnedCallback = cb;
    return Promise.resolve(() => {
      hubReturnedCallback = null;
    });
  }),
  onSettingsUpdated: vi.fn().mockImplementation(
    (
      cb: (payload: {
        muted?: boolean;
        assistantMode?: "no-ai" | "cloud-ai";
        aiConfigUpdated?: boolean;
      }) => void
    ) => {
      settingsUpdatedCallback = cb;
      return Promise.resolve(() => {
        settingsUpdatedCallback = null;
      });
    }
  ),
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
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_key: string, fallback: string) => Promise.resolve(fallback)),
  setSetting: (...args: unknown[]) => mockSetSetting(...args),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("DynamicIsland — rotina de testes de todos os botões e comportamentos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hubReturnedCallback = null;
    summonCallback = null;
    settingsUpdatedCallback = null;
    useAssistantStore.setState({
      mascotState: "idle",
      isExpanded: false,
      muted: false,
      assistantMode: "no-ai",
      statusMessage: null,
    });
    useWorkoutTimerStore.setState({ timer: { ...INITIAL_WORKOUT_TIMER } });
    useAgendaAlertStore.setState({ activeAlert: null });
    useAiActivityStore.getState().resetActivity();
    useAiActivityStore.setState({ alwaysAllowedTools: [], permissionGateEnabled: false });
    window.localStorage.clear();
    useEmailStore.setState({
      accounts: [],
      messages: [],
      loading: false,
      syncing: false,
      error: null,
      hydrated: false,
    });
    useSpotifyStore.setState({
      auth: { ...EMPTY_SPOTIFY_AUTH },
      playback: { ...EMPTY_SPOTIFY_PLAYBACK },
      loading: false,
      actionBusy: false,
      errorMessage: null,
    });
    useWhatsAppStore.setState({
      contacts: [],
      remoteContacts: [],
      chats: [],
      messages: [],
      activeThreadMessages: [],
      loadingThread: false,
      config: { ...DEFAULT_WHATSAPP_CONFIG, mode: "desktop" },
      gowaStatus: { ...EMPTY_GOWA_STATUS },
      qrData: null,
      loading: false,
      syncingGowa: false,
      sending: false,
      feedback: null,
      errorMessage: null,
    });
    clearLyricsCache();
    window.localStorage.clear();
  });

  it("expande ao clicar na pílula e recolhe automaticamente ao clicar fora (sem botão X nem Pin)", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <div data-testid="outside-area">Fora da Ilha</div>
        <DynamicIsland />
      </div>
    );

    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByPlaceholderText(/Pergunte as horas/i)).toBeInTheDocument();

    // Não existe mais botão X para fechar nem botão de fixar/desafixar
    expect(screen.queryByRole("button", { name: /Recolher Ilha/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Fixar Ilha/i })).not.toBeInTheDocument();

    // Clicar fora da Ilha recolhe automaticamente para a pílula compacta
    fireEvent.mouseDown(screen.getByTestId("outside-area"));
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    });
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);
  });

  it("aciona openHubWindow nos atalhos de módulos e no botão Hub restaurado, e alterna visões internas Casinha/Chat", async () => {
    const user = userEvent.setup();
    render(<DynamicIsland />);

    // Casinha alterna para a visão interna da Central de IA (não abre o Hub)
    act(() => {
      useAssistantStore.setState({ isExpanded: true });
    });
    expect(await screen.findByTestId("island-chat-view")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Central de IA \(Início\)/i }));
    expect(await screen.findByTestId("island-home-view")).toBeInTheDocument();
    expect(mockOpenHubWindow).not.toHaveBeenCalled();

    // Botão Chat volta para a visão principal de chat
    await user.click(screen.getByRole("button", { name: /Chat da Sexta-Feira/i }));
    expect(await screen.findByTestId("island-chat-view")).toBeInTheDocument();

    // Botão Hub restaurado + 4 atalhos de módulos abrem as abas corretas no Hub
    const cases: Array<{ label: RegExp; expectedTab: string }> = [
      { label: /Abrir página inicial do Hub/i, expectedTab: "inicio" },
      { label: /Abrir Treinos no Hub/i, expectedTab: "treinos" },
      { label: /Abrir Agenda no Hub/i, expectedTab: "agenda" },
      { label: /Abrir Financeiro no Hub/i, expectedTab: "financeiro" },
      { label: /Abrir Spotify no Hub/i, expectedTab: "spotify" },
    ];

    for (const item of cases) {
      act(() => {
        useAssistantStore.setState({ isExpanded: true });
      });
      const button = await screen.findByRole("button", { name: item.label });
      await user.click(button);
      await waitFor(() => {
        expect(mockOpenHubWindow).toHaveBeenCalledWith(item.expectedTab);
      });
    }
  });

  it("alterna modo Sem IA / IA Nuvem e botão de som persistindo e sincronizando", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    await user.click(screen.getByRole("button", { name: /Sem IA/i }));
    expect(useAssistantStore.getState().assistantMode).toBe("cloud-ai");
    expect(mockSetSetting).toHaveBeenCalledWith("assistantMode", "cloud-ai");
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ assistantMode: "cloud-ai" });

    await user.click(screen.getByRole("button", { name: /Silenciar efeitos sonoros/i }));
    expect(useAssistantStore.getState().muted).toBe(true);
    expect(mockSetSetting).toHaveBeenCalledWith("muted", "true");
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ muted: true });
  });

  it("oculta botões manuais de estado e mostra badge ao lado do nome apenas em Ouvindo, Digitando e Alerta", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true, mascotState: "idle" });
    render(<DynamicIsland />);

    // Sem barra manual de estados (Normal, Acenando, Pensando, Foco...)
    expect(screen.queryByTestId("island-state-selector")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Acenando" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Foco" })).not.toBeInTheDocument();

    // Em estado Normal (repouso): sem badge ao lado do nome e sem mãozinhas no mascote
    expect(screen.queryByTestId("island-expanded-status-badge")).not.toBeInTheDocument();
    expect(screen.queryByTestId("mascot-hands")).not.toBeInTheDocument();

    // Ao clicar no microfone (Ouvindo): exibe badge "Ouvindo" e mãozinhas ativas
    await user.click(screen.getByRole("button", { name: /Comando de voz/i }));
    expect(useAssistantStore.getState().mascotState).toBe("listening");
    expect(screen.getByTestId("island-expanded-status-badge")).toHaveTextContent("Ouvindo");
    expect(screen.getByTestId("mascot-hands")).toBeInTheDocument();

    // Desativa microfone -> volta a idle (badge e mãozinhas desaparecem)
    await user.click(screen.getByRole("button", { name: /Comando de voz/i }));
    expect(useAssistantStore.getState().mascotState).toBe("idle");
    expect(screen.queryByTestId("island-expanded-status-badge")).not.toBeInTheDocument();

    // Ao digitar: exibe badge "Digitando"
    const input = screen.getByPlaceholderText(/Pergunte as horas/i);
    await user.type(input, "oi");
    expect(screen.getByTestId("island-expanded-status-badge")).toHaveTextContent("Digitando");
  });

  it("detecta digitação, responde comandos rápidos, protege rolagem e alterna nível de pensamento", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    const input = screen.getByPlaceholderText(/Pergunte as horas/i);
    await user.type(input, "15% de 200");
    expect(useAssistantStore.getState().mascotState).toBe("typing");

    await user.click(screen.getByRole("button", { name: /Enviar comando/i }));

    const replyCard = await screen.findByTestId("island-reply-card");
    expect(replyCard).toHaveTextContent("Resultado: 30.");

    // Área de resposta rolável + bordas arredondadas preservadas + sem duplicar texto
    const scrollArea = screen.getByTestId("island-reply-scroll");
    expect(scrollArea.className).toContain("overflow-y-auto");
    expect(scrollArea.className).toContain("max-h-[168px]");
    const region = screen.getByRole("region", { name: /Ilha Dinâmica Sexta-Feira/i });
    expect(region.className).toContain("rounded-t-none");
    expect(region.className).toContain("rounded-b-[26px]");
    expect(region.className).toContain("border-t-0");
    expect(region.className).toContain("max-h-[556px]");
    expect(screen.getAllByText(/Resultado: 30\./)).toHaveLength(1);

    // Iluminação ambiente refletida no próprio cartão do chat + visual soft sem borda dura
    const chatSurface = screen.getByTestId("island-chat-surface");
    expect(chatSurface.style.backgroundImage).toContain("radial-gradient");

    // Seletor de IA embaixo do chat: alterna para IA Nuvem, seleciona provedor/modelo e altera nível de pensamento
    const aiSelector = screen.getByTestId("island-chat-ai-selector");
    await user.click(within(aiSelector).getByRole("button", { name: /Sem IA/i }));

    const providerPickerBtn = within(aiSelector).getByRole("button", {
      name: /Selecionar provedor e modelo de IA/i,
    });
    expect(providerPickerBtn).toHaveTextContent(/Gemini/i);
    await user.click(providerPickerBtn);

    const pickerPanel = await screen.findByTestId("island-ai-picker-panel");
    await user.click(within(pickerPanel).getByRole("button", { name: /^Claude$/i }));
    expect(providerPickerBtn).toHaveTextContent(/Claude/i);
    expect(mockSetSetting).toHaveBeenCalledWith("ai_provider", "anthropic");

    const thinkingBtn = within(aiSelector).getByRole("button", {
      name: /Alternar nível de pensamento/i,
    });
    expect(thinkingBtn).toHaveTextContent("Médio");
    await user.click(thinkingBtn);
    expect(thinkingBtn).toHaveTextContent("Alto");
  });

  it("exibe e controla timer de descanso ao vivo na Ilha compacta e expandida", async () => {
    const user = userEvent.setup();
    useWorkoutTimerStore.getState().startRestTimer(90, "Descanso · Supino Reto");
    render(<DynamicIsland />);

    expect(screen.getByTestId("island-compact-timer")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByTestId("island-expanded-timer")).toBeInTheDocument();
    expect(screen.getByText(/Descanso · Supino Reto/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Pausar timer de treino/i }));
    expect(useWorkoutTimerStore.getState().timer.status).toBe("paused");

    await user.click(screen.getByRole("button", { name: /Retomar timer de treino/i }));
    expect(useWorkoutTimerStore.getState().timer.status).toBe("running");

    await user.click(screen.getByRole("button", { name: /Adicionar 15 segundos ao descanso/i }));
    expect(useWorkoutTimerStore.getState().timer.durationSec).toBe(105);

    await user.click(screen.getByRole("button", { name: /Encerrar timer de treino/i }));
    expect(useWorkoutTimerStore.getState().timer.status).toBe("idle");
    expect(mockBroadcastWorkoutTimer).toHaveBeenCalled();
  });

  it("exibe alerta animado da Agenda (luz Âmbar) com badge Alerta e permite dispensar", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ mascotState: "alert" });
    useAgendaAlertStore.setState({
      activeAlert: {
        eventId: "evt_1",
        occurrenceKey: "2026-12-11T16:00",
        title: "Dentista",
        category: "saude",
        color: "#10B981",
        startAt: new Date(2026, 11, 11, 16, 0, 0).toISOString(),
        remindBeforeMin: 10,
        minutesUntilStart: 10,
        triggeredAtMs: Date.now(),
      },
    });
    render(<DynamicIsland />);

    expect(screen.getByTestId("island-compact-alert")).toHaveTextContent("Dentista");
    expect(screen.getByTestId("island-compact-status")).toHaveTextContent("Lembrete");

    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByTestId("island-agenda-alert")).toBeInTheDocument();
    expect(screen.getByTestId("island-expanded-status-badge")).toHaveTextContent("Alerta");

    await user.click(screen.getByRole("button", { name: /Dispensar lembrete/i }));
    expect(useAgendaAlertStore.getState().activeAlert).toBeNull();
    expect(useAssistantStore.getState().mascotState).toBe("idle");
  });

  it("usa fundo preto puro no repouso com realce roxo apenas no hover, mini-mascotes 2x2 e sem mãozinhas em repouso", () => {
    render(<DynamicIsland />);

    // Sempre atrás das janelas no repouso
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);

    // Fundo preto puro no repouso (sem realce roxo), integrado ao topo da tela estilo notch
    const dock = screen.getByTestId("island-top-dock");
    expect(dock.className).toContain("pt-0");
    expect(screen.getByTestId("island-notch-ear-left")).toBeInTheDocument();
    expect(screen.getByTestId("island-notch-ear-right")).toBeInTheDocument();

    const pill = screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i });
    expect(pill).toHaveAttribute("data-surface", "resting");
    expect(pill).toHaveAttribute("data-docked", "top-notch");
    expect(pill.className).toContain("bg-[#040406]");
    expect(pill.className).toContain("border-t-0");
    expect(pill.className).toContain("rounded-t-none");
    expect(pill.className).toContain("rounded-b-[22px]");

    fireEvent.mouseEnter(pill);
    expect(pill).toHaveAttribute("data-surface", "highlighted");

    fireEvent.mouseLeave(pill);
    expect(pill).toHaveAttribute("data-surface", "resting");

    // 4 mini-mascotes organizados em grade 2x2 (2 em cima, 2 embaixo)
    const squad = screen.getByTestId("mini-mascot-squad");
    expect(squad.className).toContain("grid-cols-2");
    expect(screen.getByTestId("mini-mascot-inicio")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-treinos")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-agenda")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-financeiro")).toBeInTheDocument();

    // Sem mãozinhas no mascote principal nem nos mini-mascotes durante repouso
    expect(screen.queryByTestId("mascot-hands")).not.toBeInTheDocument();
    expect(screen.queryByTestId("mini-mascot-hands-inicio")).not.toBeInTheDocument();
  });

  it("executa intro contínua em Canvas 2D + GSAP (smile → wave → charm → march → dock) e acopla no modo compacto", () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    try {
      useAssistantStore.setState({ mascotState: "waving", isExpanded: false });
      render(<DynamicIsland />);
      const baseTime = gsap.globalTimeline.time();

      // Fase 1 ("smile"): palco Canvas 2D limpo com apenas o pet sorrindo, integrado ao topo da tela
      const pill = screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i });
      expect(pill.style.width).toBe("420px");
      expect(pill.style.height).toBe("120px");
      expect(pill.style.borderRadius).toBe("0px 0px 28px 28px");

      const stage = screen.getByTestId("island-intro-stage");
      expect(stage).toHaveAttribute("data-intro-phase", "smile");
      expect(screen.getByTestId("intro-canvas")).toBeInTheDocument();
      expect(screen.queryByText("Online")).not.toBeInTheDocument();
      expect(screen.queryByTestId("mini-mascot-squad")).not.toBeInTheDocument();
      expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, false);

      // Fase 2 ("wave"): piscada-morph + aceno fluido do pet
      act(() => {
        gsap.globalTimeline.time(baseTime + 1.25 / INTRO_TIME_SCALE, false);
      });
      expect(screen.getByTestId("island-intro-stage")).toHaveAttribute("data-intro-phase", "wave");

      // Fase 3 ("charm"): bolinha expressiva (...) + pulinho elástico
      act(() => {
        gsap.globalTimeline.time(baseTime + 2.45 / INTRO_TIME_SCALE, false);
      });
      expect(screen.getByTestId("island-intro-stage")).toHaveAttribute("data-intro-phase", "charm");

      // Fase 4 ("march"): pet desliza para a esquerda e só agora os 4 mini-pets caminham até a direita
      act(() => {
        gsap.globalTimeline.time(baseTime + 3.2 / INTRO_TIME_SCALE, false);
      });
      expect(screen.getByTestId("island-intro-stage")).toHaveAttribute("data-intro-phase", "march");

      // Fase 5 ("dock"): pílula contrai continuamente até o tamanho exato do modo compacto
      act(() => {
        gsap.globalTimeline.time(baseTime + 5.0 / INTRO_TIME_SCALE, false);
      });
      expect(screen.getByTestId("island-intro-stage")).toHaveAttribute("data-intro-phase", "dock");
      expect(parseFloat(pill.style.width)).toBeLessThan(420);
      expect(parseFloat(pill.style.width)).toBeGreaterThan(264);

      // Conclusão da timeline: handoff contínuo sem corte para o modo compacto em repouso
      act(() => {
        gsap.globalTimeline.time(baseTime + 5.45 / INTRO_TIME_SCALE, false);
      });
      expect(useAssistantStore.getState().mascotState).toBe("idle");
      expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);

      expect(screen.queryByTestId("island-intro-stage")).not.toBeInTheDocument();
      expect(screen.getByTestId("mini-mascot-squad")).toBeInTheDocument();
      expect(screen.queryByTestId("mascot-hands")).not.toBeInTheDocument();
    } finally {
      getContextSpy.mockRestore();
    }
  });

  it("permite interromper a intro imediatamente ao clicar na Ilha para abrir o chat", async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    try {
      const user = userEvent.setup();
      useAssistantStore.setState({ mascotState: "waving", isExpanded: false });
      render(<DynamicIsland />);

      expect(screen.getByTestId("island-intro-stage")).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
      expect(screen.getByPlaceholderText(/Pergunte as horas/i)).toBeInTheDocument();
      expect(useAssistantStore.getState().mascotState).toBe("idle");
      expect(screen.queryByTestId("island-intro-stage")).not.toBeInTheDocument();
    } finally {
      getContextSpy.mockRestore();
    }
  });

  it("executa animação fluida de retorno quando o Hub em Tela Cheia é fechado", async () => {
    render(<DynamicIsland />);
    await waitFor(() => expect(hubReturnedCallback).not.toBeNull());

    act(() => {
      hubReturnedCallback?.();
    });

    expect(screen.getByTestId("island-hub-returning")).toBeInTheDocument();
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, false);

    await waitFor(
      () => {
        expect(screen.queryByTestId("island-hub-returning")).not.toBeInTheDocument();
      },
      { timeout: 1200 }
    );
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);
  });

  it("ao recolher do Hub enquanto há música tocando, mantém diretamente o modo música sem piscar a Sexta-Feira", () => {
    useSpotifyStore.setState({
      playback: {
        ...EMPTY_SPOTIFY_PLAYBACK,
        available: true,
        source: "spotify-api",
        isSpotifyApp: true,
        sourceAppLabel: "Spotify Desktop",
        isPlaying: true,
        title: "Blinding Lights",
        artist: "The Weeknd",
        album: "After Hours",
        artworkUrl: null,
        durationMs: 200_000,
        progressMs: 42_000,
        syncedAtMs: Date.now(),
      },
    });
    render(<DynamicIsland />);

    expect(screen.getByTestId("island-compact-spotify")).toBeInTheDocument();

    act(() => {
      hubReturnedCallback?.();
    });

    // Continua diretamente no modo música compacto, sem alternar para o banner intermediário da Sexta-Feira
    expect(screen.queryByTestId("island-hub-returning")).not.toBeInTheDocument();
    expect(screen.getByTestId("island-compact-spotify")).toBeInTheDocument();
  });

  it("não dispara o banner 388x82 após recolhimento suave do overlay mesmo com eventos duplicados (StrictMode)", () => {
    useHubOverlayStore.getState().markOverlayCollapsed();
    render(<DynamicIsland />);

    act(() => {
      hubReturnedCallback?.();
      hubReturnedCallback?.();
    });

    expect(screen.queryByTestId("island-hub-returning")).not.toBeInTheDocument();
    useHubOverlayStore.setState({ lastOverlayCollapseAtMs: 0 });
  });

  it("não prende erro temporário em amarelo/Lembrete e limpa automaticamente ao abrir ou fechar", async () => {
    const user = userEvent.setup();
    // Simula estado de alerta temporário sem lembrete real da Agenda
    useAssistantStore.setState({ mascotState: "alert", isExpanded: false, statusMessage: "Erro no microfone" });
    render(
      <div>
        <div data-testid="outside-click">Fora</div>
        <DynamicIsland />
      </div>
    );

    // Sem lembrete real da Agenda, exibe "Aviso" (e não "Lembrete")
    expect(screen.getByTestId("island-compact-status")).toHaveTextContent("Aviso");
    expect(screen.queryByText("Lembrete")).not.toBeInTheDocument();

    // Ao abrir o chat para ver, limpa imediatamente o estado amarelo preso
    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(useAssistantStore.getState().mascotState).toBe("idle");
    expect(screen.queryByTestId("island-expanded-status-badge")).not.toBeInTheDocument();

    // Ao clicar fora, volta ao repouso preto puro
    fireEvent.mouseDown(screen.getByTestId("outside-click"));
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i })).toHaveAttribute(
      "data-surface",
      "resting"
    );
  });

  it("traz a Ilha à frente no modo padrão compacto via atalho global island:summon e permite abrir o chat ou dispensar", async () => {
    const user = userEvent.setup();
    render(<DynamicIsland />);
    await waitFor(() => expect(summonCallback).not.toBeNull());

    // 1ª chamada (Ctrl+Shift+Espaço): sobe à frente no modo padrão compacto (chat fechado!)
    act(() => summonCallback?.(true));
    expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-squad")).toBeInTheDocument();
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, true);

    // Clicar na pílula trazida à frente abre o chat normalmente
    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByPlaceholderText(/Pergunte as horas/i)).toBeInTheDocument();

    // Recolhe pelo atalho (Ctrl+Shift+Espaço novamente): fecha chat e volta atrás das janelas
    act(() => summonCallback?.(false));
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    });
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);

    // 2ª chamada consecutiva: volta à frente no modo padrão compacto novamente sem travar
    act(() => summonCallback?.(true));
    expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-squad")).toBeInTheDocument();
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, true);
  });

  it("reage com carinho feliz (estrelinhas e som suave) ao clicar no pet e rastreia o mouse pelos olhos", async () => {
    vi.useFakeTimers();
    try {
      useAssistantStore.setState({ mascotState: "idle", isExpanded: true });
      render(<DynamicIsland />);

      const pet = screen.getByTestId("mascot-pet-trigger");
      expect(pet).toHaveAttribute("data-petted", "false");
      expect(screen.queryByTestId("mascot-pet-sparkles")).not.toBeInTheDocument();

      // Simula caixa do mascote na tela e move o mouse para a direita/cima
      vi.spyOn(pet, "getBoundingClientRect").mockReturnValue({
        left: 100,
        top: 100,
        width: 60,
        height: 60,
        right: 160,
        bottom: 160,
        x: 100,
        y: 100,
        toJSON: () => ({}),
      });

      fireEvent.mouseMove(window, { clientX: 360, clientY: 40 });
      expect(screen.getByTestId("mascot-eyes")).toBeInTheDocument();

      // Clicar no pet dispara animação de carinho + estrelinhas + efeito sonoro "pet"
      fireEvent.click(pet);
      expect(pet).toHaveAttribute("data-petted", "true");
      expect(screen.getByTestId("mascot-pet-sparkles")).toBeInTheDocument();
      expect(soundEngine.play).toHaveBeenCalledWith("pet", false);

      // Após 1,8s volta suavemente ao estado normal
      act(() => {
        vi.advanceTimersByTime(1800);
      });
      expect(pet).toHaveAttribute("data-petted", "false");
      expect(screen.queryByTestId("mascot-pet-sparkles")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("expande música tocando no modo imersivo fundo preto + controles brancos, abre Letra (capa à esquerda, letra à direita) e alterna para o Chat", async () => {
    const user = userEvent.setup();
    const mockControl = vi.fn().mockResolvedValue(undefined);
    const mockLike = vi.fn().mockResolvedValue(undefined);
    const mockSeek = vi.fn().mockResolvedValue(undefined);
    const mockVolume = vi.fn().mockResolvedValue(undefined);
    const mockMute = vi.fn().mockResolvedValue(undefined);
    const mockRefresh = vi.fn().mockResolvedValue({ ...EMPTY_SPOTIFY_PLAYBACK });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          syncedLyrics:
            "[00:10.00] I'm tryna put you in the worst mood\n[00:28.00] Look what you've done\n[00:45.00] I'm a starboy",
          plainLyrics: "I'm tryna put you in the worst mood\nLook what you've done\nI'm a starboy",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    try {
      useSpotifyStore.setState({
        auth: { ...EMPTY_SPOTIFY_AUTH, connected: true, clientId: "cid" },
        playback: {
          ...EMPTY_SPOTIFY_PLAYBACK,
          available: true,
          source: "spotify-api",
          isSpotifyApp: true,
          sourceAppLabel: "Spotify Desktop",
          trackId: "trk-99",
          title: "Starboy",
          artist: "The Weeknd",
          artworkUrl: "data:image/png;base64,AAAA",
          isPlaying: true,
          progressMs: 30_000,
          durationMs: 230_000,
          syncedAtMs: Date.now(),
          volumePercent: 65,
          isMuted: false,
        },
        audioPeak: 0.72,
        runControl: mockControl,
        toggleLikeCurrent: mockLike,
        seekTo: mockSeek,
        setVolume: mockVolume,
        toggleMute: mockMute,
        refreshPlayback: mockRefresh,
      });

      render(<DynamicIsland />);

      // Modo repouso estilo Apple limpo: apenas capa da música + ondas de áudio
      const compactSpotify = screen.getByTestId("island-compact-spotify");
      expect(compactSpotify).toHaveAttribute("aria-label", expect.stringContaining("Starboy"));
      expect(within(compactSpotify).queryByTestId("mascot-music-headset")).not.toBeInTheDocument();
      expect(within(compactSpotify).getByAltText("Capa de Starboy")).toBeInTheDocument();
      expect(within(compactSpotify).getByTestId("spotify-audio-waveform")).toBeInTheDocument();

      // Ao expandir tocando música: abre visão dedicada de música mantendo fundo preto puro + controles brancos (sem chat nem verde)
      await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
      const region = screen.getByRole("region", { name: /Ilha Dinâmica Sexta-Feira/i });
      expect(region).toHaveAttribute("data-expanded-view", "music");
      expect(region).toHaveAttribute("data-surface", "music-black");
      expect(region.className).toContain("bg-[#040406]");
      expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();

      const miniPlayer = await screen.findByTestId("island-spotify-miniplayer");
      expect(miniPlayer).toHaveAttribute("data-theme", "monochrome-black");
      expect(miniPlayer.className).not.toContain("from-[#169244]");
      expect(within(miniPlayer).getByText("Starboy")).toBeInTheDocument();

      // Barras brancas sem transição atrasada (100% sincronizadas com a bolinha)
      expect(within(miniPlayer).getByTestId("spotify-volume-fill").className).not.toContain(
        "transition-[width]"
      );
      expect(within(miniPlayer).getByTestId("spotify-progress-fill").style.transition).toBe("");

      // Linha inferior usa grid simétrico [1fr_auto_1fr] para manter Anterior/Play/Próxima no centro exato
      const controlsRow = within(miniPlayer).getByTestId("spotify-controls-row");
      expect(controlsRow.className).toContain("grid-cols-[1fr_auto_1fr]");

      const pauseBtn = within(miniPlayer).getByRole("button", { name: /Pausar Spotify/i });
      expect(pauseBtn.className).toContain("bg-white");
      await user.click(pauseBtn);
      expect(mockControl).toHaveBeenCalledWith("pause");

      await user.click(within(miniPlayer).getByRole("button", { name: /Próxima música no Spotify/i }));
      expect(mockControl).toHaveBeenCalledWith("next");

      await user.click(within(miniPlayer).getByRole("button", { name: /Curtir música no Spotify/i }));
      expect(mockLike).toHaveBeenCalled();

      // Volume (silenciar + slider)
      await user.click(within(miniPlayer).getByRole("button", { name: /Silenciar Spotify/i }));
      expect(mockMute).toHaveBeenCalled();

      const volumeSlider = within(miniPlayer).getByRole("slider", { name: /Volume do Spotify/i });
      fireEvent.keyDown(volumeSlider, { key: "ArrowUp" });
      expect(mockVolume).toHaveBeenCalledWith(70);

      // Barra de progresso interativa (seek)
      const progressSlider = within(miniPlayer).getByRole("slider", { name: /Progresso da música/i });
      fireEvent.keyDown(progressSlider, { key: "ArrowRight" });
      expect(mockSeek).toHaveBeenCalled();
      expect(mockSeek.mock.calls[0][0]).toBeGreaterThanOrEqual(35_000);

      // Clica no botão Letra: capa fica à esquerda e letra sincronizada aparece à direita
      await user.click(within(miniPlayer).getByRole("button", { name: /Mostrar letra da música/i }));
      const splitLeft = await screen.findByTestId("island-spotify-lyrics-left");
      const lyricsPanel = screen.getByTestId("island-spotify-lyrics-panel");
      expect(within(splitLeft).getByAltText("Capa de Starboy")).toBeInTheDocument();
      expect(
        within(splitLeft).getByTestId("spotify-lyrics-controls-row").className
      ).toContain("grid-cols-[1fr_auto_1fr]");

      const activeVerse = await within(lyricsPanel).findByRole("button", {
        name: /Look what you've done/i,
      });
      expect(activeVerse).toHaveAttribute("data-active", "true");

      // Clicar em outro verso sincronizado faz seek para o timestamp da linha
      const nextVerse = within(lyricsPanel).getByRole("button", { name: /I'm a starboy/i });
      await user.click(nextVerse);
      expect(mockSeek).toHaveBeenCalledWith(45_000);

      // Alternar para o Chat mostra a Sexta-Feira com headset e o input de comando
      await user.click(screen.getByRole("button", { name: /Voltar para o chat da Sexta-Feira/i }));
      expect(screen.getByPlaceholderText(/Pergunte as horas/i)).toBeInTheDocument();
      const expandedPet = screen.getByTestId("mascot-pet-trigger");
      expect(within(expandedPet).getByTestId("mascot-music-headset")).toBeInTheDocument();

      // Clicar no ícone do Spotify na barra superior retorna ao modo música imersivo
      await user.click(screen.getByRole("button", { name: /Abrir player do Spotify na Ilha/i }));
      const musicAgain = screen.getByTestId("island-spotify-miniplayer");
      await user.click(
        within(musicAgain).getByRole("button", { name: /Abrir painel completo do Spotify no Hub/i })
      );
      expect(mockOpenHubWindow).toHaveBeenCalledWith("spotify");
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("Central de IA (Casinha): 4 mini-mascotes trocam fonte de poder sem textos extras, expande empilhando à direita e aprova Deny/Allow/Always", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    // Abre a Casinha
    await user.click(screen.getByRole("button", { name: /Central de IA \(Início\)/i }));
    const homeView = await screen.findByTestId("island-home-view");

    // Visual limpo sem textos redundantes ("Fontes de Poder", "4 IAs", "Motor atual")
    expect(within(homeView).queryByText(/Fontes de Poder/i)).not.toBeInTheDocument();
    expect(within(homeView).queryByText(/Motor atual/i)).not.toBeInTheDocument();
    expect(within(homeView).queryByText(/4 IAs/i)).not.toBeInTheDocument();

    // Grade 2x2 com os 4 mini-mascotes selecionáveis (troca em 1 único clique mesmo com eco assíncrono de settings:updated)
    const grid = within(homeView).getByTestId("island-home-power-grid");
    await user.click(within(grid).getByRole("button", { name: /Selecionar fonte de poder OpenAI/i }));

    expect(screen.getByTestId("power-mini-mascot-openai")).toHaveAttribute("data-selected", "true");
    expect(screen.getByTestId("power-selected-check-openai")).toBeInTheDocument();
    expect(screen.getByTestId("power-glow-effect-openai")).toBeInTheDocument();
    expect(screen.getByTestId("power-channel-glow")).toBeInTheDocument();
    expect(mockSetSetting).toHaveBeenCalledWith("ai_provider", "openai");
    expect(useAssistantStore.getState().assistantMode).toBe("cloud-ai");

    // Simula eco atrasado de settings:updated enquanto usuário troca para Claude em 1 clique
    act(() => {
      settingsUpdatedCallback?.({ aiConfigUpdated: true });
    });
    await user.click(within(grid).getByRole("button", { name: /Selecionar fonte de poder Claude/i }));
    expect(screen.getByTestId("power-mini-mascot-anthropic")).toHaveAttribute("data-selected", "true");
    expect(screen.getByTestId("power-glow-effect-anthropic")).toBeInTheDocument();
    expect(mockSetSetting).toHaveBeenCalledWith("ai_provider", "anthropic");

    // Troca em 1 clique de volta para OpenAI
    await user.click(within(grid).getByRole("button", { name: /Selecionar fonte de poder OpenAI/i }));
    expect(screen.getByTestId("power-mini-mascot-openai")).toHaveAttribute("data-selected", "true");

    // Botão Expandir (↗) amplia o painel da IA atual e empilha os 4 mini-mascotes verticalmente à direita
    await user.click(screen.getByRole("button", { name: /Expandir atividade da IA/i }));
    expect(screen.getByTestId("island-home-expanded-details")).toBeInTheDocument();
    expect(screen.getByTestId("island-home-power-stack")).toBeInTheDocument();
    expect(screen.queryByTestId("island-home-power-grid")).not.toBeInTheDocument();

    // Pedido de permissão real: exibe alerta (!) + comando + botões Deny / Allow / Always
    let firstDecisionPromise: Promise<string>;
    act(() => {
      firstDecisionPromise = useAiActivityStore.getState().requestToolPermission({
        toolName: "register_finance_transaction",
        title: "Registrar no Financeiro",
        commandPreview: "finance.despesa R$ 45.00 · Almoço",
        providerLabel: "OpenAI",
      });
    });

    const promptBox = await screen.findByTestId("island-ai-permission-prompt");
    expect(promptBox).toHaveTextContent("finance.despesa R$ 45.00 · Almoço");
    expect(screen.getByTestId("mascot-badge-bubble")).toHaveAttribute("data-badge-variant", "alert");

    await user.click(within(promptBox).getByRole("button", { name: /Negar ação da IA \(Deny\)/i }));
    expect(await firstDecisionPromise!).toBe("deny");

    // Novo pedido aprovado com "Always": persiste no SQLite e libera automaticamente na próxima chamada
    let secondDecisionPromise: Promise<string>;
    act(() => {
      secondDecisionPromise = useAiActivityStore.getState().requestToolPermission({
        toolName: "schedule_agenda_event",
        title: "Agendar na Agenda",
        commandPreview: 'agenda.add "Dentista" (15:00)',
        providerLabel: "OpenAI",
      });
    });

    const promptBox2 = await screen.findByTestId("island-ai-permission-prompt");
    await user.click(
      within(promptBox2).getByRole("button", { name: /Sempre permitir esta ação da IA \(Always\)/i })
    );
    expect(await secondDecisionPromise!).toBe("always");
    expect(useAiActivityStore.getState().alwaysAllowedTools).toContain("schedule_agenda_event");
    expect(mockSetSetting).toHaveBeenCalledWith(
      "ai_always_allowed_tools",
      JSON.stringify(["schedule_agenda_event"])
    );

    // Próxima chamada da mesma ferramenta aprova imediatamente sem abrir novo prompt
    const autoApproved = await useAiActivityStore.getState().requestToolPermission({
      toolName: "schedule_agenda_event",
      title: "Agendar na Agenda",
      commandPreview: 'agenda.add "Reunião" (17:00)',
      providerLabel: "OpenAI",
    });
    expect(autoApproved).toBe("always");
    expect(screen.queryByTestId("island-ai-permission-prompt")).not.toBeInTheDocument();
  });

  it("abre visão WhatsApp na Ilha com pet à esquerda, lista rolável de >3 não lidas, pesquisa de contato sem não lidas e leitura automática", async () => {
    const user = userEvent.setup();
    const originalSyncGowa = useWhatsAppStore.getState().syncGowa;
    useAssistantStore.setState({ isExpanded: true });
    useWhatsAppStore.setState({
      syncGowa: vi.fn().mockResolvedValue(undefined),
      config: { ...DEFAULT_WHATSAPP_CONFIG, mode: "desktop", markReadOnOpen: true },
      chats: [
        {
          jid: "5511999990001@s.whatsapp.net",
          name: "Léa",
          phone: "5511999990001",
          lastMessage: "Jantar hoje?",
          lastMessageAt: new Date().toISOString(),
          unreadCount: 2,
          isGroup: false,
        },
        {
          jid: "120363001@g.us",
          name: "Equipe",
          phone: "120363001",
          lastMessage: "Sam: build verde",
          lastMessageAt: new Date().toISOString(),
          unreadCount: 5,
          isGroup: true,
        },
        {
          jid: "5511999990003@s.whatsapp.net",
          name: "Carlos",
          phone: "5511999990003",
          lastMessage: "Vamos treinar?",
          lastMessageAt: new Date().toISOString(),
          unreadCount: 1,
          isGroup: false,
        },
        {
          jid: "5511999990004@s.whatsapp.net",
          name: "Ana",
          phone: "5511999990004",
          lastMessage: "Enviei o arquivo",
          lastMessageAt: new Date().toISOString(),
          unreadCount: 2,
          isGroup: false,
        },
      ],
      remoteContacts: [
        {
          jid: "5511988887777@s.whatsapp.net",
          name: "Lucas",
          phone: "5511988887777",
        },
      ],
    });

    render(<DynamicIsland />);

    await user.click(screen.getByRole("button", { name: /WhatsApp na Ilha/i }));
    const waView = await screen.findByTestId("island-whatsapp-view");

    // Pet da Sexta-Feira presente à esquerda + pílula de 10 não lidas + lista rolável (>3 contatos)
    expect(within(waView).getByTestId("mascot-pet-trigger")).toBeInTheDocument();
    expect(within(waView).getByTestId("island-whatsapp-unread-pill")).toHaveTextContent(
      "10 não lidas"
    );

    const chatList = within(waView).getByTestId("island-whatsapp-chat-list");
    expect(chatList.className).toContain("overflow-y-auto");
    expect(chatList.className).toContain("max-h-[114px]");
    expect(within(chatList).getByTestId("whatsapp-chat-row-Léa")).toBeInTheDocument();
    expect(within(chatList).getByTestId("whatsapp-chat-row-Ana")).toBeInTheDocument();

    // Pesquisar contato que NÃO tem mensagem não lida ("Lucas") e enviar mensagem
    await user.click(within(waView).getByRole("button", { name: /Pesquisar contato no WhatsApp/i }));
    const searchInput = within(waView).getByLabelText(/Pesquisar contato ou número do WhatsApp/i);
    await user.type(searchInput, "Lucas");

    const results = within(waView).getByTestId("island-whatsapp-search-results");
    await user.click(within(results).getByRole("button", { name: /Lucas/i }));

    const thread = await within(waView).findByTestId("island-whatsapp-thread");
    await user.type(within(thread).getByLabelText(/Mensagem rápida do WhatsApp/i), "Oi Lucas!");
    await user.click(within(thread).getByRole("button", { name: /Enviar mensagem no WhatsApp/i }));

    expect(await within(waView).findByTestId("island-whatsapp-feedback")).toHaveTextContent(
      /WhatsApp Desktop aberto/i
    );

    // Volta à lista, garante markReadOnOpen=true e abre "Léa" -> zera não lidas de Léa
    await user.click(within(waView).getByRole("button", { name: /Voltar para lista de conversas/i }));
    act(() => {
      useWhatsAppStore.setState((s) => ({
        config: { ...s.config, markReadOnOpen: true },
      }));
    });
    await user.click(within(waView).getByTestId("whatsapp-chat-row-Léa"));
    expect(useWhatsAppStore.getState().chats.find((c) => c.name === "Léa")?.unreadCount).toBe(0);

    await user.click(
      within(waView).getByRole("button", { name: /Abrir painel completo do WhatsApp no Hub/i })
    );
    expect(mockOpenHubWindow).toHaveBeenCalledWith("whatsapp");
    useWhatsAppStore.setState({ syncGowa: originalSyncGowa });
  });

  it("exibe pergunta proativa de resumo matinal ao concluir a intro, gera o resumo e permite fechar", async () => {
    const getContextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
    try {
      const user = userEvent.setup();
      useAssistantStore.setState({ mascotState: "waving", isExpanded: false });
      render(<DynamicIsland />);
      const baseTime = gsap.globalTimeline.time();

      // Conclui a intro -> entra no compacto e agenda a pergunta proativa (450ms)
      act(() => {
        gsap.globalTimeline.time(baseTime + 6.5, false);
      });

      const prompt = await screen.findByTestId(
        "island-morning-briefing-prompt",
        {},
        { timeout: 2500 }
      );
      expect(within(prompt).getByText(/Quer um resumo/i)).toBeInTheDocument();

      // Aceita gerar o resumo
      await user.click(within(prompt).getByRole("button", { name: /Quero o resumo/i }));
      const summary = await screen.findByTestId("island-morning-briefing-summary");
      await waitFor(() => {
        expect(within(summary).getByText(/Agenda hoje/i)).toBeInTheDocument();
        expect(within(summary).getByText(/Treino do dia/i)).toBeInTheDocument();
        expect(within(summary).getByText(/Financeiro/i)).toBeInTheDocument();
        expect(within(summary).getByText(/Conectar E-mail/i)).toBeInTheDocument();
      });

      // Concluir recolhe de volta para o modo compacto
      await user.click(within(summary).getByRole("button", { name: /Concluir/i }));
      expect(useAssistantStore.getState().isExpanded).toBe(false);
    } finally {
      getContextSpy.mockRestore();
      fetchSpy.mockRestore();
    }
  });

  it("exibe atalho de E-mail na Ilha com contador de não lidos e abre visão rápida de E-mail", async () => {
    await saveEmailAccount({
      id: "email_gmail_lucas",
      provider: "gmail",
      authMode: "imap",
      emailAddress: "lucas@gmail.com",
      displayName: "Lucas",
      imapHost: "imap.gmail.com",
      imapPort: 993,
      smtpHost: "smtp.gmail.com",
      smtpPort: 587,
      clientId: "",
      lastSyncAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
    await upsertEmailMessages([
      {
        id: "email_gmail_lucas_1",
        accountId: "email_gmail_lucas",
        remoteId: "1",
        senderName: "Nubank",
        senderEmail: "aviso@nubank.com.br",
        subject: "Fatura fechada",
        snippet: "Disponível para pagamento",
        bodyText: "Disponível para pagamento",
        receivedAt: new Date().toISOString(),
        isRead: false,
        isImportant: true,
        folder: "INBOX",
      },
    ]);

    const user = userEvent.setup();
    useAssistantStore.setState({ mascotState: "idle", isExpanded: true });
    render(<DynamicIsland />);

    await waitFor(() => {
      expect(screen.getByTestId("island-email-unread-badge")).toHaveTextContent("1");
    });

    await user.click(screen.getByRole("button", { name: /E-mail na Ilha/i }));
    const emailView = await screen.findByTestId("island-email-view");
    expect(within(emailView).getByText(/Fatura fechada/i)).toBeInTheDocument();
  });
});
