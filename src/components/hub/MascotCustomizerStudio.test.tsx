import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HubApp } from "./HubApp";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { renderMascot25DFrame } from "@/components/mascot/mascot25DRenderer";
import {
  buildRandomMascotAppearance,
  DEFAULT_MASCOT_APPEARANCE,
  MASCOT_CATALOG,
  parseMascotAppearance,
  RANDOM_STUDIO_ANIMATIONS,
} from "@/lib/mascotCustomization";
import { soundEngine } from "@/lib/soundEngine";
import { MASCOT_STATE_META, useAssistantStore } from "@/stores/assistantStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";

const mockSetSetting = vi.fn().mockResolvedValue(undefined);
const mockBroadcastSettings = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: (...args: unknown[]) => mockSetSetting(...args),
  getDashboardCounts: vi.fn().mockResolvedValue({
    engine: "sqlite",
    workoutPlans: 2,
    workoutLogs: 4,
    agendaEvents: 3,
    financeTransactions: 5,
    financeInvestments: 2,
    financeGoals: 1,
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  getAppVersion: vi.fn().mockResolvedValue("0.16.0"),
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
    message: "Inicialização automática ativada.",
  }),
  sendDesktopNotification: vi.fn().mockResolvedValue(true),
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
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("Etapa 15 — Customização do Mascote Sexta-Feira e Efeito Ki Super Saiyajin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAssistantStore.setState({
      mascotState: "idle",
      isExpanded: false,
      muted: false,
      assistantMode: "no-ai",
      statusMessage: null,
    });
    useMascotCustomizationStore.setState({
      appearance: { ...DEFAULT_MASCOT_APPEARANCE },
      hydrated: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sanitiza JSON salvo com valores inválidos e gera combinações aleatórias válidas", () => {
    expect(parseMascotAppearance("json-quebrado")).toEqual(DEFAULT_MASCOT_APPEARANCE);
    expect(
      parseMascotAppearance(
        JSON.stringify({
          head: "super-saiyan",
          eyes: "invalido",
          neck: "scarf",
          costume: "pumpkin",
        })
      )
    ).toEqual({
      head: "super-saiyan",
      eyes: "none",
      neck: "scarf",
      costume: "pumpkin",
    });

    const randomLook = buildRandomMascotAppearance(() => 0.99);
    expect(randomLook.head).not.toBe("none");
  });

  it("rotaciona da aba Início para o Estúdio de Customização, equipa acessórios combinados, sincroniza e volta", async () => {
    const user = userEvent.setup();
    render(<HubApp initialTab="inicio" />);

    expect(await screen.findByTestId("inicio-overview-panel")).toBeInTheDocument();

    // Clica no botão Customizar Sexta-Feira
    await user.click(screen.getByRole("button", { name: /Customizar Sexta-Feira/i }));

    const studio = await screen.findByTestId("mascot-customizer-studio");
    const stage = within(studio).getByTestId("mascot-studio-stage");
    const catalog = within(studio).getByTestId("mascot-studio-catalog");

    // Equipa Coroa + Óculos Escuros + Cachecol + Abóbora simultaneamente
    await user.click(within(catalog).getByTestId("mascot-option-head-crown"));
    await user.click(within(catalog).getByTestId("mascot-option-eyes-sunglasses"));
    await user.click(within(catalog).getByTestId("mascot-option-neck-scarf"));
    await user.click(within(catalog).getByTestId("mascot-option-costume-pumpkin"));

    expect(within(stage).getByTestId("mascot-accessory-crown")).toBeInTheDocument();
    expect(within(stage).getByTestId("mascot-accessory-sunglasses")).toBeInTheDocument();
    expect(within(stage).getByTestId("mascot-accessory-scarf")).toBeInTheDocument();
    expect(within(stage).getByTestId("mascot-costume-pumpkin")).toBeInTheDocument();

    expect(mockSetSetting).toHaveBeenCalledWith(
      "mascot_appearance",
      JSON.stringify({
        head: "crown",
        eyes: "sunglasses",
        neck: "scarf",
        costume: "pumpkin",
      })
    );
    expect(mockBroadcastSettings).toHaveBeenCalledWith({ mascotAppearanceUpdated: true });

    // Palco limpo sem descrições de animação ("Observando", "Apaixonada", etc.) nem badge "Efeito Ki"
    expect(within(stage).queryByTestId("mascot-studio-activity-pill")).not.toBeInTheDocument();
    expect(within(studio).queryByText(/Efeito Ki/i)).not.toBeInTheDocument();

    // Testa filtro de categoria, botão Animar e botão Limpar
    await user.click(within(catalog).getByRole("button", { name: /Cabeça & Cabelo/i }));
    expect(within(catalog).getByTestId("mascot-option-head-witch-hat")).toBeInTheDocument();
    expect(within(catalog).queryByTestId("mascot-option-neck-scarf")).not.toBeInTheDocument();

    await user.click(within(stage).getByRole("button", { name: /Fazer animação divertida aleatória/i }));
    expect(soundEngine.play).toHaveBeenCalledWith("tick", false);

    await user.click(within(studio).getByRole("button", { name: /Limpar/i }));
    await waitFor(() => {
      expect(useMascotCustomizationStore.getState().appearance).toEqual(DEFAULT_MASCOT_APPEARANCE);
    });

    // Volta para o Início (rotação reversa)
    await user.click(within(studio).getByRole("button", { name: /Voltar para o Início/i }));
    expect(await screen.findByTestId("inicio-overview-panel")).toBeInTheDocument();
  }, 15000);

  it("equipa Cabelo Super Saiyajin e dispara aleatoriamente o efeito de carregar o Ki ou carinho ao clicar na Sexta-Feira", async () => {
    const user = userEvent.setup();
    render(<HubApp initialTab="inicio" />);

    await user.click(screen.getByRole("button", { name: /Customizar Sexta-Feira/i }));
    const studio = await screen.findByTestId("mascot-customizer-studio");
    const stage = within(studio).getByTestId("mascot-studio-stage");

    // Equipa cabelo Super Saiyajin (toca efeito sonoro real de Ki, sem texto "Efeito Ki" ou banner extra)
    await user.click(within(studio).getByTestId("mascot-option-head-super-saiyan"));
    expect(within(stage).getByTestId("mascot-accessory-super-saiyan")).toBeInTheDocument();
    expect(within(studio).queryByText(/Efeito Ki/i)).not.toBeInTheDocument();
    expect(soundEngine.play).toHaveBeenCalledWith("ki", false);

    // Testa o trigger aleatório diretamente no MascotRenderer:
    // 1) Quando Math.random() < chance -> dispara efeito Ki Super Saiyajin
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.1);
    const onKiCharge = vi.fn();
    const onPet = vi.fn();

    const { unmount } = render(
      <MascotRenderer
        state="idle"
        size={96}
        interactive
        appearanceOverride={{ ...DEFAULT_MASCOT_APPEARANCE, head: "super-saiyan" }}
        kiTriggerChance={0.42}
        onKiCharge={onKiCharge}
        onPet={onPet}
      />
    );

    const triggers = screen.getAllByTestId("mascot-pet-trigger");
    const isolatedTrigger = triggers[triggers.length - 1];

    fireEvent.click(isolatedTrigger);
    expect(isolatedTrigger).toHaveAttribute("data-ki-charging", "true");
    expect(onKiCharge).toHaveBeenCalledTimes(1);
    expect(soundEngine.play).toHaveBeenCalledWith("ki", false);

    // 2) Quando Math.random() >= chance -> faz o carinho normal com estrelinhas
    randomSpy.mockReturnValue(0.95);
    fireEvent.click(isolatedTrigger);
    expect(isolatedTrigger).toHaveAttribute("data-ki-charging", "false");
    expect(isolatedTrigger).toHaveAttribute("data-petted", "true");
    expect(onPet).toHaveBeenCalledTimes(1);
    expect(soundEngine.play).toHaveBeenCalledWith("pet", false);

    unmount();
  });

  it("renderiza sem erros todos os 11 acessórios, Ki Super Saiyajin e animações divertidas no motor 2.5D", () => {
    const gradientMock = { addColorStop: vi.fn() };
    const ctxMock = {
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      clip: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      quadraticCurveTo: vi.fn(),
      bezierCurveTo: vi.fn(),
      arc: vi.fn(),
      ellipse: vi.fn(),
      roundRect: vi.fn(),
      fillRect: vi.fn(),
      fillText: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      drawImage: vi.fn(),
      createRadialGradient: vi.fn(() => gradientMock),
      createLinearGradient: vi.fn(() => gradientMock),
      fillStyle: "",
      strokeStyle: "",
      shadowColor: "",
      shadowBlur: 0,
      imageSmoothingEnabled: true,
      imageSmoothingQuality: "high",
      lineWidth: 1,
      lineCap: "butt",
      lineJoin: "miter",
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      font: "",
    } as unknown as CanvasRenderingContext2D;

    // Testa cada um dos 11 itens do catálogo no renderizador 2.5D
    for (const item of MASCOT_CATALOG) {
      renderMascot25DFrame(ctxMock, 220, 220, {
        timeSec: 1.2,
        state: "idle",
        meta: MASCOT_STATE_META.idle,
        appearance: { ...DEFAULT_MASCOT_APPEARANCE, [item.slot]: item.value },
        yaw: 0.22,
        pitch: -0.08,
        isBlinking: false,
        isPetted: false,
        petElapsedSec: 0,
        isKiCharging: item.value === "super-saiyan",
        kiElapsedSec: item.value === "super-saiyan" ? 0.6 : 0,
        funAnimation: item.reaction,
        funElapsedSec: 0.4,
        badgeBubble: true,
        badgeVariant: "dots",
        musicVibing: true,
      });
    }

    // Testa todas as animações divertidas aleatórias + carinho
    for (const anim of RANDOM_STUDIO_ANIMATIONS) {
      renderMascot25DFrame(ctxMock, 220, 220, {
        timeSec: 2.4,
        state: "waving",
        meta: MASCOT_STATE_META.waving,
        appearance: {
          head: "crown",
          eyes: "glasses",
          neck: "scarf",
          costume: "none",
        },
        yaw: -0.18,
        pitch: 0.1,
        isBlinking: false,
        isPetted: false,
        petElapsedSec: 0,
        isKiCharging: false,
        kiElapsedSec: 0,
        funAnimation: anim.id,
        funElapsedSec: 0.5,
      });
    }

    expect(ctxMock.fill).toHaveBeenCalled();
    expect(ctxMock.createRadialGradient).toHaveBeenCalled();
  });
});
