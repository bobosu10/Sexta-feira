import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DynamicIsland } from "./DynamicIsland";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { MASCOT_STATE_META, MASCOT_STATE_ORDER, useAssistantStore } from "@/stores/assistantStore";
import { INITIAL_WORKOUT_TIMER, useWorkoutTimerStore } from "@/stores/workoutTimerStore";

const mockOpenHubWindow = vi.fn().mockResolvedValue(undefined);
const mockBroadcastSettings = vi.fn().mockResolvedValue(undefined);
const mockBroadcastWorkoutTimer = vi.fn().mockResolvedValue(undefined);
const mockSyncIslandHitbox = vi.fn().mockResolvedValue(undefined);
const mockSetIslandLayer = vi.fn().mockResolvedValue(undefined);
const mockSetSetting = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  syncIslandHitbox: (...args: unknown[]) => mockSyncIslandHitbox(...args),
  setIslandLayer: (...args: unknown[]) => mockSetIslandLayer(...args),
  openHubWindow: (...args: unknown[]) => mockOpenHubWindow(...args),
  broadcastSettings: (...args: unknown[]) => mockBroadcastSettings(...args),
  broadcastWorkoutTimer: (...args: unknown[]) => mockBroadcastWorkoutTimer(...args),
  sendDesktopNotification: vi.fn().mockResolvedValue(true),
  onIslandShortcutToggle: vi.fn().mockResolvedValue(null),
  onIslandPinToggle: vi.fn().mockResolvedValue(null),
  onSettingsUpdated: vi.fn().mockResolvedValue(null),
  onWorkoutTimerUpdate: vi.fn().mockResolvedValue(null),
  requestWorkoutTimerSync: vi.fn().mockResolvedValue(undefined),
  onWorkoutTimerSyncRequest: vi.fn().mockResolvedValue(null),
  onAgendaChanged: vi.fn().mockResolvedValue(null),
  onAgendaAlert: vi.fn().mockResolvedValue(null),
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

describe("DynamicIsland — rotina de testes de todos os botões", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAssistantStore.setState({
      mascotState: "idle",
      isExpanded: false,
      isPinnedOnTop: false,
      muted: false,
      assistantMode: "no-ai",
      statusMessage: null,
    });
    useWorkoutTimerStore.setState({ timer: { ...INITIAL_WORKOUT_TIMER } });
    useAgendaAlertStore.setState({ activeAlert: null });
    window.localStorage.clear();
  });

  it("expande ao clicar na pílula compacta e recolhe ao clicar em Fechar", async () => {
    const user = userEvent.setup();
    render(<DynamicIsland />);

    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByPlaceholderText(/Pergunte as horas/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Recolher Ilha/i }));
    await waitFor(() => {
      expect(screen.queryByPlaceholderText(/Pergunte as horas/i)).not.toBeInTheDocument();
    });
  });

  it("aciona openHubWindow com a aba correta nos 4 atalhos e no botão Hub", async () => {
    const user = userEvent.setup();
    render(<DynamicIsland />);

    const cases: Array<{ label: RegExp; expectedTab: string }> = [
      { label: /Abrir Início no Hub/i, expectedTab: "inicio" },
      { label: /Abrir Treinos no Hub/i, expectedTab: "treinos" },
      { label: /Abrir Agenda no Hub/i, expectedTab: "agenda" },
      { label: /Abrir Financeiro no Hub/i, expectedTab: "financeiro" },
      { label: /Abrir Hub em Tela Cheia/i, expectedTab: "inicio" },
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

  it("alterna microfone (Ouvindo) e valida todos os 8 botões de estado e luz", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    await user.click(screen.getByRole("button", { name: /Comando de voz/i }));
    expect(useAssistantStore.getState().mascotState).toBe("listening");

    await user.click(screen.getByRole("button", { name: /Comando de voz/i }));
    expect(useAssistantStore.getState().mascotState).toBe("idle");

    for (const stateKey of MASCOT_STATE_ORDER) {
      const label = MASCOT_STATE_META[stateKey].label;
      await user.click(screen.getByRole("button", { name: label }));
      expect(useAssistantStore.getState().mascotState).toBe(stateKey);
    }
  });

  it("detecta digitação, responde comandos rápidos e alterna nível de pensamento no modo IA Nuvem", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    const input = screen.getByPlaceholderText(/Pergunte as horas/i);
    await user.type(input, "15% de 200");
    expect(useAssistantStore.getState().mascotState).toBe("typing");

    await user.click(screen.getByRole("button", { name: /Enviar comando/i }));

    await waitFor(
      () => {
        expect(screen.getByTestId("island-reply-card")).toHaveTextContent("Resultado: 30.");
      },
      { timeout: 1500 }
    );

    // Alterna para IA Nuvem e testa o botao de nivel de pensamento (Antigravity)
    await user.click(screen.getByRole("button", { name: /Sem IA/i }));
    const thinkingBtn = screen.getByRole("button", { name: /Alternar nível de pensamento/i });
    expect(thinkingBtn).toHaveTextContent("Médio");
    await user.click(thinkingBtn);
    expect(thinkingBtn).toHaveTextContent("Alto");
  });

  it("exibe e controla timer de descanso ao vivo na Ilha compacta e expandida", async () => {
    const user = userEvent.setup();
    useWorkoutTimerStore.getState().startRestTimer(90, "Descanso · Supino Reto");
    render(<DynamicIsland />);

    // Modo compacto exibe selo do timer ao vivo
    expect(screen.getByTestId("island-compact-timer")).toBeInTheDocument();

    // Expande e testa Pausar, Retomar, +15s e Encerrar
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

  it("exibe alerta animado da Agenda (luz Âmbar) na Ilha e permite abrir ou dispensar", async () => {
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

    // Modo compacto mostra alerta Ambar
    expect(screen.getByTestId("island-compact-alert")).toHaveTextContent("Dentista");

    // Expande e verifica banner de alerta com acoes
    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(screen.getByTestId("island-agenda-alert")).toBeInTheDocument();

    // Dispensa alerta -> volta mascote ao idle
    await user.click(screen.getByRole("button", { name: /Dispensar lembrete/i }));
    expect(useAgendaAlertStore.getState().activeAlert).toBeNull();
    expect(useAssistantStore.getState().mascotState).toBe("idle");
  });

  it("preserva bordas arredondadas, área rolável na resposta e barra inferior sem duplicar texto", async () => {
    const user = userEvent.setup();
    useAssistantStore.setState({ isExpanded: true });
    render(<DynamicIsland />);

    const input = screen.getByPlaceholderText(/Pergunte as horas/i);
    await user.type(input, "25 + 17");
    await user.click(screen.getByRole("button", { name: /Enviar comando/i }));

    const replyCard = await screen.findByTestId("island-reply-card");
    expect(replyCard).toHaveTextContent("Resultado: 42.");

    // Área de resposta deve ter rolagem controlada para não estourar a altura da janela
    const scrollArea = screen.getByTestId("island-reply-scroll");
    expect(scrollArea.className).toContain("overflow-y-auto");
    expect(scrollArea.className).toContain("max-h-[168px]");

    // Container principal mantém limite de altura e bordas arredondadas completas
    const region = screen.getByRole("region", { name: /Ilha Dinâmica Sexta-Feira/i });
    expect(region.className).toContain("rounded-[26px]");
    expect(region.className).toContain("max-h-[556px]");

    // Seletor inferior de estados permanece acessível junto com a resposta
    expect(screen.getByRole("button", { name: "Foco" })).toBeInTheDocument();

    // Não duplica o texto da resposta na linha de dica acima do cartão
    expect(screen.getAllByText(/Resultado: 42\./)).toHaveLength(1);

    // Seletor de estados usa grade limpa 4x2 sem barra de rolagem horizontal
    const stateSelector = screen.getByTestId("island-state-selector");
    expect(stateSelector.className).toContain("grid-cols-4");
    expect(stateSelector.className).not.toContain("overflow-x-auto");
  });

  it("exibe os 4 mini-mascotes orquestrados na pílula compacta e controla camada atrás/frente", async () => {
    const user = userEvent.setup();
    render(<DynamicIsland />);

    // Por padrão fica atrás das janelas para não bloquear abas do navegador
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);

    // Exibe o esquadrão de 4 mini-mascotes no lugar das bolinhas simples
    expect(screen.getByTestId("mini-mascot-squad")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-inicio")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-treinos")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-agenda")).toBeInTheDocument();
    expect(screen.getByTestId("mini-mascot-financeiro")).toBeInTheDocument();

    // Ao expandir sobe à frente e recebe foco
    await user.click(screen.getByRole("button", { name: /Expandir Ilha Dinâmica Sexta-Feira/i }));
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, true);

    // Fixar na frente das janelas via botão Pin
    await user.click(screen.getByRole("button", { name: /Fixar Ilha na frente das janelas/i }));
    expect(useAssistantStore.getState().isPinnedOnTop).toBe(true);

    // Recolher estando fixada mantém a Ilha na frente (sem roubar foco)
    await user.click(screen.getByRole("button", { name: /Recolher Ilha/i }));
    await waitFor(() => {
      expect(screen.getByTestId("island-compact-pin-badge")).toBeInTheDocument();
    });
    expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, false);

    // Desafixar devolve a Ilha para trás das janelas
    act(() => {
      useAssistantStore.getState().setPinnedOnTop(false);
    });
    await waitFor(() => {
      expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);
    });
  });

  it("executa animação de inicialização maior com mini-mascotes e contrai para o tamanho normal", async () => {
    vi.useFakeTimers();
    try {
      useAssistantStore.setState({ mascotState: "waving", isExpanded: false });
      render(<DynamicIsland />);

      // Durante a intro: ilha maior visível com Sexta-Feira + 4 mini-mascotes à frente
      expect(screen.getByTestId("island-intro-stage")).toBeInTheDocument();
      expect(screen.getByTestId("mini-mascot-inicio")).toBeInTheDocument();
      expect(screen.getByTestId("mini-mascot-financeiro")).toBeInTheDocument();
      expect(mockSetIslandLayer).toHaveBeenLastCalledWith(true, false);

      // Após a animação inicial (~2.65s): muda estado para idle e devolve a janela para trás
      act(() => {
        vi.advanceTimersByTime(2700);
      });

      expect(useAssistantStore.getState().mascotState).toBe("idle");
      expect(mockSetIslandLayer).toHaveBeenLastCalledWith(false, false);
    } finally {
      vi.useRealTimers();
    }

    // Aguarda AnimatePresence concluir a contração para a pílula compacta normal
    await waitFor(() => {
      expect(screen.queryByTestId("island-intro-stage")).not.toBeInTheDocument();
    });
    expect(screen.getByTestId("mini-mascot-squad")).toBeInTheDocument();
  });
});
