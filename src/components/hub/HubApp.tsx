import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Copy, KeyRound, Minimize2, RefreshCw, X } from "lucide-react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import {
  DEFAULT_AI_CONFIG,
  EMPTY_PROVIDER_API_KEYS,
  getProviderApiKey,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
} from "@/lib/ai/aiConfig";
import {
  connectOpenRouterWithPkce,
  detectApiKeyProvider,
  detectLocalAiServers,
  FREE_KEY_PORTALS,
  type LocalAiServerInfo,
} from "@/lib/ai/aiExpressConnect";
import { clearAiChatHistory, countAiChatMessages } from "@/lib/ai/aiHistoryDb";
import { testAiConnection, type AiConnectionTestResult } from "@/lib/ai/cloudAiEngine";
import { MORNING_BRIEFING_SETTING_KEY } from "@/lib/dailyBriefingService";
import {
  getDashboardCounts,
  getSetting,
  setSetting,
  type DashboardCounts,
} from "@/lib/database";
import { soundEngine } from "@/lib/soundEngine";
import {
  broadcastSettings,
  getAppVersion,
  getAutostartEnabled,
  getAutostartStatus,
  isTauriRuntime,
  onAuthChanged,
  onHubClosing,
  onHubCollapseRequest,
  onHubNavigate,
  onSettingsUpdated,
  openExternalUrl,
  sendDesktopNotification,
  setAutostartEnabled,
  setAutostartStatus,
  type AutostartStatus,
  type HubTabId,
} from "@/lib/tauriBridge";
import { type AssistantMode, useAssistantStore } from "@/stores/assistantStore";
import { useAuthStore } from "@/stores/authStore";
import { useHubOverlayStore } from "@/stores/hubOverlayStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";
import { HUB_NAV_ITEMS, HubSidebar } from "./HubSidebar";
import { ConfiguracoesView, InicioView } from "./HubViews";
import { AgendaView } from "./agenda/AgendaView";
import { EmailView } from "./email/EmailView";
import { FinanceiroView } from "./financeiro/FinanceiroView";
import { SpotifyView } from "./spotify/SpotifyView";
import { TreinosView } from "./treinos/TreinosView";
import { WhatsAppView } from "./whatsapp/WhatsAppView";

interface HubAppProps {
  initialTab: HubTabId;
  isIslandOverlay?: boolean;
  onCloseToIsland?: () => void;
}

const EMPTY_COUNTS: DashboardCounts = {
  engine: "preview",
  workoutPlans: 0,
  workoutLogs: 0,
  agendaEvents: 0,
  financeTransactions: 0,
  financeInvestments: 0,
  financeGoals: 0,
};

export function HubApp({ initialTab, isIslandOverlay = false, onCloseToIsland }: HubAppProps) {
  const { muted, assistantMode, setMuted, setAssistantMode } = useAssistantStore();
  const {
    status: authStatus,
    user: authUser,
    lastRecoveryKey,
    hydrate: hydrateAuth,
    logout: logoutAuth,
    clearLastRecoveryKey,
  } = useAuthStore();
  const hydrateMascotAppearance = useMascotCustomizationStore((s) => s.hydrate);
  const originBounds = useHubOverlayStore((s) => s.originBounds);
  const restingTargetBounds = useHubOverlayStore((s) => s.restingTargetBounds);
  const targetViewport = useHubOverlayStore((s) => s.targetViewport);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: targetViewport?.width || (typeof window !== "undefined" ? window.innerWidth || 1280 : 1280),
    height: targetViewport?.height || (typeof window !== "undefined" ? window.innerHeight || 720 : 720),
  }));
  // Em runtime Tauri, aguarda o WebView2 concluir o redimensionamento para tela cheia antes de iniciar o morph,
  // eliminando qualquer flash de 1 frame com viewport antigo (640x620)
  const [morphReady, setMorphReady] = useState(() => !(isIslandOverlay && isTauriRuntime()));
  const collapseTimeoutRef = useRef<number | null>(null);
  const [recoveryCopied, setRecoveryCopied] = useState(false);
  const [showManualAuth, setShowManualAuth] = useState(false);
  const [activeTab, setActiveTab] = useState<HubTabId>(initialTab);
  const [collapsed, setCollapsed] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [version, setVersion] = useState("0.10.4");
  const [counts, setCounts] = useState<DashboardCounts>(EMPTY_COUNTS);
  const [autostartEnabled, setAutostartState] = useState(false);
  const [autostartBusy, setAutostartBusy] = useState(false);
  const [autostartFeedback, setAutostartFeedback] = useState<string | null>(null);
  const [autostartWarning, setAutostartWarning] = useState<string | null>(null);
  const [morningBriefingEnabled, setMorningBriefingEnabled] = useState(true);
  const [notificationFeedback, setNotificationFeedback] = useState<string | null>(null);
  const [aiConfig, setAiConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [aiSaveFeedback, setAiSaveFeedback] = useState<string | null>(null);
  const [aiTesting, setAiTesting] = useState(false);
  const [aiTestResult, setAiTestResult] = useState<AiConnectionTestResult | null>(null);
  const [aiHistoryCount, setAiHistoryCount] = useState(0);
  const [openRouterBusy, setOpenRouterBusy] = useState(false);
  const [detectingLocalAi, setDetectingLocalAi] = useState(false);
  const [localAiServers, setLocalAiServers] = useState<LocalAiServerInfo[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [clockText, setClockText] = useState("");

  const refreshData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [
        ver,
        dbCounts,
        autoStatus,
        savedMuted,
        savedMorningBriefing,
        loadedAi,
        historyCount,
      ] = await Promise.all([
        getAppVersion(),
        getDashboardCounts(),
        typeof getAutostartStatus === "function"
          ? getAutostartStatus()
          : getAutostartEnabled().then(
              (enabled): AutostartStatus => ({
                enabled,
                targetPath: null,
                isDevTarget: false,
                needsRepair: false,
                disabledByTaskManager: false,
                message: null,
              })
            ),
        getSetting("muted", "false"),
        getSetting(MORNING_BRIEFING_SETTING_KEY, "true"),
        loadAiConfig(),
        countAiChatMessages(),
        hydrateMascotAppearance(),
      ]);

      setVersion(ver);
      setCounts(dbCounts);
      setAutostartState(autoStatus.enabled);
      setAutostartWarning(autoStatus.needsRepair ? autoStatus.message : null);
      setMuted(savedMuted === "true");
      setMorningBriefingEnabled(savedMorningBriefing !== "false");
      setAssistantMode(loadedAi.assistantMode);
      setAiConfig(loadedAi);
      setAiHistoryCount(historyCount);
    } finally {
      window.setTimeout(() => setRefreshing(false), 260);
    }
  }, [hydrateMascotAppearance, setAssistantMode, setMuted]);

  useEffect(() => {
    void hydrateAuth();
    void refreshData();
  }, [hydrateAuth, refreshData]);

  // Sincroniza estado de login/logout entre Ilha e Hub
  useEffect(() => {
    let unlistenAuth: (() => void) | null = null;
    if (typeof onAuthChanged === "function") {
      void onAuthChanged(() => {
        void hydrateAuth();
      }).then((fn) => {
        unlistenAuth = fn;
      });
    }
    return () => {
      if (unlistenAuth) unlistenAuth();
    };
  }, [hydrateAuth]);

  // Relogio discreto no cabecalho
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClockText(
        now.toLocaleDateString("pt-BR", {
          weekday: "short",
          day: "2-digit",
          month: "short",
        }) +
          " · " +
          now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const syncViewport = () => {
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      setViewportSize({ width: w, height: h });
      return { w, h };
    };

    let rafId1 = 0;
    let rafId2 = 0;
    let fallbackTimer = 0;

    const finishPrepare = () => {
      syncViewport();
      rafId1 = window.requestAnimationFrame(() => {
        rafId2 = window.requestAnimationFrame(() => {
          setMorphReady(true);
        });
      });
    };

    const onResize = () => {
      const { w } = syncViewport();
      if (!morphReady) {
        const expectedW = targetViewport?.width ? targetViewport.width - 16 : 800;
        if (w >= expectedW) {
          finishPrepare();
        }
      }
    };

    window.addEventListener("resize", onResize);

    if (!morphReady) {
      const { w } = syncViewport();
      const expectedW = targetViewport?.width ? targetViewport.width - 16 : 800;
      if (w >= expectedW) {
        finishPrepare();
      } else {
        fallbackTimer = window.setTimeout(finishPrepare, 140);
      }
    }

    return () => {
      window.removeEventListener("resize", onResize);
      if (rafId1) window.cancelAnimationFrame(rafId1);
      if (rafId2) window.cancelAnimationFrame(rafId2);
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
    };
  }, [morphReady, targetViewport]);

  useEffect(() => {
    return () => {
      if (collapseTimeoutRef.current) {
        window.clearTimeout(collapseTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleCollapseToIsland = useCallback(() => {
    if (!onCloseToIsland || isClosing) return;
    setIsClosing(true);
    const overlayStore = useHubOverlayStore.getState();
    overlayStore.setSkipNextReturnBanner(true);
    overlayStore.setHubClosing(true);
    soundEngine.play("close", useAssistantStore.getState().muted);
    if (collapseTimeoutRef.current) window.clearTimeout(collapseTimeoutRef.current);
    collapseTimeoutRef.current = window.setTimeout(() => {
      collapseTimeoutRef.current = null;
      onCloseToIsland();
    }, 630);
  }, [isClosing, onCloseToIsland]);

  // Escuta comandos de navegacao e fechamento animado vindos da Ilha/Tauri
  useEffect(() => {
    let unlistenNav: (() => void) | null = null;
    let unlistenSettings: (() => void) | null = null;
    let unlistenClosing: (() => void) | null = null;
    let unlistenCollapseReq: (() => void) | null = null;

    void onHubNavigate((tab) => setActiveTab(tab)).then((fn) => {
      unlistenNav = fn;
    });
    void onSettingsUpdated((payload) => {
      if (typeof payload.muted === "boolean") setMuted(payload.muted);
      if (typeof payload.morningBriefingEnabled === "boolean") {
        setMorningBriefingEnabled(payload.morningBriefingEnabled);
      }
      if (payload.assistantMode) setAssistantMode(payload.assistantMode);
      if (payload.mascotAppearanceUpdated) void hydrateMascotAppearance();
    }).then((fn) => {
      unlistenSettings = fn;
    });
    void onHubClosing(() => {
      setIsClosing(true);
      soundEngine.play("close", useAssistantStore.getState().muted);
    }).then((fn) => {
      unlistenClosing = fn;
    });
    if (typeof onHubCollapseRequest === "function") {
      void onHubCollapseRequest(() => {
        handleCollapseToIsland();
      }).then((fn) => {
        unlistenCollapseReq = fn;
      });
    }

    return () => {
      if (unlistenNav) unlistenNav();
      if (unlistenSettings) unlistenSettings();
      if (unlistenClosing) unlistenClosing();
      if (unlistenCollapseReq) unlistenCollapseReq();
    };
  }, [handleCollapseToIsland, hydrateMascotAppearance, setAssistantMode, setMuted]);

  // Tecla Esc recolhe o Hub de volta para a Ilha Dinâmica (exceto quando digitando em campos)
  useEffect(() => {
    if (!isIslandOverlay || !onCloseToIsland) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      e.preventDefault();
      handleCollapseToIsland();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCollapseToIsland, isIslandOverlay, onCloseToIsland]);

  const handleSelectTab = (tab: HubTabId) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    soundEngine.play("tick", muted);
  };

  const handleToggleAutostart = async () => {
    setAutostartBusy(true);
    setAutostartFeedback(null);
    try {
      const targetState = !autostartEnabled;
      let next = targetState;
      let feedbackMsg: string;
      let nextWarning: string | null = null;

      if (typeof setAutostartStatus === "function") {
        const status = await setAutostartStatus(targetState);
        next = status.enabled;
        nextWarning = status.needsRepair ? status.message : null;
        feedbackMsg =
          status.message ??
          (next ? "Inicialização automática ativada." : "Inicialização automática desativada.");
      } else {
        next = await setAutostartEnabled(targetState);
        feedbackMsg = next
          ? "Inicialização automática ativada."
          : "Inicialização automática desativada.";
      }

      setAutostartState(next);
      setAutostartWarning(nextWarning);
      await setSetting("autostart", String(next));
      setAutostartFeedback(feedbackMsg);
      soundEngine.play("tick", muted);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setAutostartFeedback(`Não foi possível alterar: ${msg}`);
    } finally {
      setAutostartBusy(false);
    }
  };

  const handleToggleMuted = async () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    await setSetting("muted", String(nextMuted));
    await broadcastSettings({ muted: nextMuted });
    if (!nextMuted) soundEngine.play("tick", false);
  };

  const handleToggleMorningBriefing = async () => {
    const nextEnabled = !morningBriefingEnabled;
    setMorningBriefingEnabled(nextEnabled);
    await setSetting(MORNING_BRIEFING_SETTING_KEY, String(nextEnabled));
    await broadcastSettings({ morningBriefingEnabled: nextEnabled });
    soundEngine.play("tick", muted);
  };

  const handleChangeMode = async (mode: AssistantMode) => {
    setAssistantMode(mode);
    setAiConfig((prev) => ({ ...prev, assistantMode: mode }));
    await setSetting("assistantMode", mode);
    await broadcastSettings({ assistantMode: mode });
    soundEngine.play("tick", muted);
  };

  const handleUpdateAiConfig = (partial: Partial<AiConfig>) => {
    setAiConfig((prev) => {
      const nextProvider = partial.provider ?? prev.provider;
      const baseKeys = { ...EMPTY_PROVIDER_API_KEYS, ...(prev.apiKeys ?? {}) };
      if (prev.apiKey && !baseKeys[prev.provider]) {
        baseKeys[prev.provider] = prev.apiKey;
      }
      if (partial.apiKeys) {
        Object.assign(baseKeys, partial.apiKeys);
      }
      if (partial.apiKey !== undefined) {
        baseKeys[nextProvider] = partial.apiKey;
      }
      const nextApiKey =
        partial.apiKey !== undefined ? partial.apiKey : baseKeys[nextProvider] ?? "";

      return {
        ...prev,
        ...partial,
        provider: nextProvider,
        apiKey: nextApiKey,
        apiKeys: baseKeys,
      };
    });
    setAiSaveFeedback(null);
    setAiTestResult(null);
  };

  const handleSaveAiConfig = async () => {
    try {
      const mergedKeys = {
        ...EMPTY_PROVIDER_API_KEYS,
        ...(aiConfig.apiKeys ?? {}),
        [aiConfig.provider]: aiConfig.apiKey,
      };
      await saveAiConfig({ ...aiConfig, assistantMode, apiKeys: mergedKeys });
      await broadcastSettings({ assistantMode, aiConfigUpdated: true });
      setAiSaveFeedback("Configurações de Inteligência salvas e sincronizadas com a Ilha.");
      soundEngine.play("success", muted);
    } catch (err) {
      setAiSaveFeedback(
        err instanceof Error ? `Erro ao salvar: ${err.message}` : "Erro ao salvar configurações."
      );
    }
  };

  const handleConnectOpenRouter = async () => {
    setOpenRouterBusy(true);
    setAiTestResult(null);
    setAiSaveFeedback("Abrindo OpenRouter no navegador... autorize para conectar em 1 clique.");
    soundEngine.play("open", muted);
    try {
      const res = await connectOpenRouterWithPkce();
      const mergedKeys = {
        ...EMPTY_PROVIDER_API_KEYS,
        ...(aiConfig.apiKeys ?? {}),
        custom: res.apiKey,
      };
      const nextCfg: AiConfig = {
        ...aiConfig,
        assistantMode: "cloud-ai",
        provider: "custom",
        customBaseUrl: res.baseUrl,
        model: res.defaultModel,
        apiKey: res.apiKey,
        apiKeys: mergedKeys,
      };
      setAssistantMode("cloud-ai");
      setAiConfig(nextCfg);
      await saveAiConfig(nextCfg);
      await broadcastSettings({ assistantMode: "cloud-ai", aiConfigUpdated: true });
      setAiSaveFeedback(
        `OpenRouter conectado em 1 clique (${res.defaultModel})! Pronto para conversar na Ilha.`
      );
      soundEngine.play("success", muted);
    } catch (err) {
      setAiTestResult({
        ok: false,
        providerLabel: "OpenRouter",
        model: "openrouter/free",
        latencyMs: 0,
        errorKind: "unknown",
        message: err instanceof Error ? err.message : "Não foi possível conectar ao OpenRouter.",
      });
      setAiSaveFeedback(null);
      soundEngine.play("alert", muted);
    } finally {
      setOpenRouterBusy(false);
    }
  };

  const handleDetectLocalAi = async () => {
    setDetectingLocalAi(true);
    setAiTestResult(null);
    soundEngine.play("tick", muted);
    try {
      const servers = await detectLocalAiServers();
      setLocalAiServers(servers);
      if (servers.length === 0) {
        setAiTestResult({
          ok: false,
          providerLabel: "IA Local",
          model: "Ollama / LM Studio",
          latencyMs: 0,
          errorKind: "network",
          message:
            "Nenhum servidor local encontrado em 127.0.0.1:11434 (Ollama) ou 127.0.0.1:1234 (LM Studio).",
        });
      } else {
        setAiSaveFeedback(
          `Detectado: ${servers.map((s) => `${s.label} (${s.models.length} modelos)`).join(" · ")}. Clique em um modelo abaixo para ativar.`
        );
        soundEngine.play("success", muted);
      }
    } finally {
      setDetectingLocalAi(false);
    }
  };

  const handleSelectLocalAiModel = async (server: LocalAiServerInfo, model: string) => {
    const mergedKeys = {
      ...EMPTY_PROVIDER_API_KEYS,
      ...(aiConfig.apiKeys ?? {}),
      custom: "",
    };
    const nextCfg: AiConfig = {
      ...aiConfig,
      assistantMode: "cloud-ai",
      provider: "custom",
      customBaseUrl: server.baseUrl,
      model,
      apiKey: "",
      apiKeys: mergedKeys,
    };
    setAssistantMode("cloud-ai");
    setAiConfig(nextCfg);
    await saveAiConfig(nextCfg);
    await broadcastSettings({ assistantMode: "cloud-ai", aiConfigUpdated: true });
    setAiSaveFeedback(`${server.label} ativado com o modelo "${model}" (100% grátis e local).`);
    soundEngine.play("success", muted);
  };

  const handlePasteAndConnectKey = async () => {
    setAiTestResult(null);
    setAiSaveFeedback(null);
    try {
      const clipboardText = (await navigator.clipboard?.readText?.())?.trim() ?? "";
      if (!clipboardText) {
        setAiTestResult({
          ok: false,
          providerLabel: "Área de transferência",
          model: aiConfig.model,
          latencyMs: 0,
          errorKind: "missing_key",
          message: "Copie uma chave de API (Gemini, Groq, OpenRouter, OpenAI ou Claude) primeiro.",
        });
        return;
      }

      const detected = detectApiKeyProvider(clipboardText);
      if (!detected) {
        setAiTestResult({
          ok: false,
          providerLabel: "Auto-detecção",
          model: aiConfig.model,
          latencyMs: 0,
          errorKind: "bad_request",
          message:
            "Texto copiado não parece ser uma chave válida (AIza..., gsk_..., sk-or-..., sk-ant-... ou sk-...).",
        });
        return;
      }

      const mergedKeys = {
        ...EMPTY_PROVIDER_API_KEYS,
        ...(aiConfig.apiKeys ?? {}),
        [detected.provider]: clipboardText,
      };
      const nextCfg: AiConfig = {
        ...aiConfig,
        assistantMode: "cloud-ai",
        provider: detected.provider,
        model: detected.model,
        customBaseUrl: detected.customBaseUrl ?? aiConfig.customBaseUrl,
        apiKey: clipboardText,
        apiKeys: mergedKeys,
      };

      setAssistantMode("cloud-ai");
      setAiConfig(nextCfg);
      await saveAiConfig(nextCfg);
      await broadcastSettings({ assistantMode: "cloud-ai", aiConfigUpdated: true });

      setAiTesting(true);
      const testRes = await testAiConnection(nextCfg);
      setAiTestResult(testRes);
      if (testRes.ok) {
        setAiSaveFeedback(`Chave ${detected.label} detectada, salva e conectada!`);
      }
      soundEngine.play(testRes.ok ? "success" : "alert", muted);
    } catch (err) {
      setAiTestResult({
        ok: false,
        providerLabel: "Área de transferência",
        model: getProviderApiKey(aiConfig, aiConfig.provider) ? aiConfig.model : "",
        latencyMs: 0,
        errorKind: "unknown",
        message:
          err instanceof Error
            ? `Não foi possível ler a área de transferência: ${err.message}`
            : "Não foi possível ler a área de transferência.",
      });
    } finally {
      setAiTesting(false);
    }
  };

  const handleOpenFreeKeyPortal = (portal: keyof typeof FREE_KEY_PORTALS) => {
    soundEngine.play("open", muted);
    void openExternalUrl(FREE_KEY_PORTALS[portal]).catch((err) => {
      setAiTestResult({
        ok: false,
        providerLabel: portal,
        model: aiConfig.model,
        latencyMs: 0,
        errorKind: "unknown",
        message: err instanceof Error ? err.message : "Não foi possível abrir o navegador.",
      });
    });
  };

  const handleTestAiConnection = async () => {
    setAiTesting(true);
    setAiTestResult(null);
    soundEngine.play("tick", muted);
    try {
      const result = await testAiConnection({ ...aiConfig, assistantMode: "cloud-ai" });
      setAiTestResult(result);
      soundEngine.play(result.ok ? "success" : "alert", muted);
    } catch (err) {
      setAiTestResult({
        ok: false,
        providerLabel: aiConfig.provider,
        model: aiConfig.model,
        latencyMs: 0,
        errorKind: "unknown",
        message: err instanceof Error ? err.message : "Erro inesperado ao testar conexão.",
      });
      soundEngine.play("alert", muted);
    } finally {
      setAiTesting(false);
    }
  };

  const handleClearAiHistory = async () => {
    await clearAiChatHistory();
    setAiHistoryCount(0);
    setAiSaveFeedback("Histórico de conversas da IA limpo no SQLite local.");
    soundEngine.play("close", muted);
  };

  const handleTestNotification = async () => {
    const sent = await sendDesktopNotification(
      "Sexta-Feira",
      "Notificações nativas do Windows funcionando perfeitamente!"
    );
    if (sent) {
      soundEngine.play("alert", muted);
      setNotificationFeedback("Notificação enviada para a Central de Ações do Windows.");
    } else {
      setNotificationFeedback("Disponível ao executar o app desktop via pnpm tauri dev.");
    }
  };

  const currentNav = HUB_NAV_ITEMS.find((n) => n.id === activeTab) ?? HUB_NAV_ITEMS[0];

  const handleLogout = async () => {
    await logoutAuth();
    soundEngine.play("close", muted);
  };

  // Morph GPU contínuo com unidades px idênticas (garante interpolação 60fps real no Framer Motion)
  const originHalfW = Math.max(0, Math.round((viewportSize.width - originBounds.width) / 2));
  const originBottom = Math.max(0, Math.round(viewportSize.height - originBounds.height));
  const originClip = `inset(0px ${originHalfW}px ${originBottom}px ${originHalfW}px round 0px 0px ${originBounds.radius}px ${originBounds.radius}px)`;

  // Ao recolher, converge diretamente para o tamanho real da pílula de repouso (música 236x48, timer 310x48, alerta 332x48 ou padrão 264x48)
  const restingHalfW = Math.max(0, Math.round((viewportSize.width - restingTargetBounds.width) / 2));
  const restingBottom = Math.max(0, Math.round(viewportSize.height - restingTargetBounds.height));
  const restingPillClip = `inset(0px ${restingHalfW}px ${restingBottom}px ${restingHalfW}px round 0px 0px ${restingTargetBounds.radius}px ${restingTargetBounds.radius}px)`;
  const fullExpandedClip = "inset(0px 0px 0px 0px round 0px 0px 0px 0px)";

  const overlayShellMotion = {
    initial: isIslandOverlay
      ? {
          clipPath: originClip,
          backgroundColor: "#040406",
          opacity: morphReady ? 0.98 : 0,
        }
      : { opacity: 0.92, scale: 0.985, y: -6 },
    animate: isIslandOverlay
      ? !morphReady
        ? {
            clipPath: originClip,
            backgroundColor: "#040406",
            opacity: 0,
          }
        : isClosing
          ? {
              clipPath: restingPillClip,
              backgroundColor: "#040406",
              opacity: [1, 1, 0],
            }
          : {
              clipPath: fullExpandedClip,
              backgroundColor: "#09090D",
              opacity: 1,
            }
      : isClosing
        ? { opacity: 0, scale: 0.84, y: -44, borderRadius: 28 }
        : { opacity: 1, scale: 1, y: 0, borderRadius: 0 },
    transition: isIslandOverlay
      ? !morphReady
        ? { duration: 0 }
        : isClosing
          ? {
              clipPath: { duration: 0.56, ease: [0.22, 1, 0.36, 1] as const },
              backgroundColor: { duration: 0.44, ease: [0.22, 1, 0.36, 1] as const },
              opacity: { duration: 0.62, times: [0, 0.78, 1], ease: "easeOut" as const },
            }
          : {
              clipPath: { duration: 0.62, ease: [0.16, 1, 0.3, 1] as const },
              backgroundColor: { duration: 0.54, ease: [0.16, 1, 0.3, 1] as const },
              opacity: { duration: 0.08, ease: "linear" as const },
            }
      : { duration: 0.24, ease: [0.32, 0.72, 0, 1] as const },
  };

  const innerContentMotion = {
    initial: isIslandOverlay ? { opacity: 0, y: -14, scale: 0.985 } : false,
    animate: isIslandOverlay
      ? !morphReady
        ? { opacity: 0, y: -14, scale: 0.985 }
        : isClosing
          ? { opacity: 0, y: -18, scale: 0.975 }
          : { opacity: 1, y: 0, scale: 1 }
      : undefined,
    transition: !morphReady
      ? { duration: 0 }
      : isClosing
        ? { duration: 0.22, ease: [0.4, 0, 1, 1] as const }
        : { duration: 0.42, delay: 0.14, ease: [0.16, 1, 0.3, 1] as const },
  };

  if (authStatus === "unauthenticated" || showManualAuth) {
    return (
      <motion.div
        data-testid="hub-root-shell"
        data-closing={isClosing ? "true" : "false"}
        data-island-overlay={isIslandOverlay ? "true" : "false"}
        {...overlayShellMotion}
        style={{ transformOrigin: "50% 0%", willChange: "clip-path, opacity" }}
        className="relative h-full w-full overflow-hidden bg-[#09090D]"
      >
        <motion.div {...innerContentMotion} className="relative h-full w-full">
          {isIslandOverlay && onCloseToIsland && (
            <button
              type="button"
              onClick={handleCollapseToIsland}
              data-testid="hub-collapse-to-island-button"
              aria-label="Recolher para a Ilha"
              className="fixed right-5 top-5 z-50 inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.08] px-3.5 text-[12px] font-medium text-white/80 backdrop-blur-md transition-colors hover:bg-white/[0.15] hover:text-white"
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Recolher para a Ilha</span>
            </button>
          )}
          <AuthScreen
            onAuthenticated={() => {
              setShowManualAuth(false);
              void refreshData();
            }}
          />
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      data-testid="hub-root-shell"
      data-closing={isClosing ? "true" : "false"}
      data-island-overlay={isIslandOverlay ? "true" : "false"}
      {...overlayShellMotion}
      style={{ transformOrigin: "50% 0%", willChange: "clip-path, opacity" }}
      className="flex h-full w-full overflow-hidden bg-[#09090D] text-[#F4F4F8]"
    >
      <motion.div
        {...innerContentMotion}
        className="flex h-full w-full overflow-hidden"
      >
      <HubSidebar
        activeTab={activeTab}
        collapsed={collapsed}
        version={version}
        dbConnected={counts.engine === "sqlite"}
        authUser={authUser}
        onSelectTab={handleSelectTab}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        onLogout={() => void handleLogout()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Cabecalho superior contextual (soft sem borda dura) */}
        <header className="flex h-[64px] shrink-0 items-center justify-between bg-[#09090D]/90 px-7">
          <div className="flex items-center gap-3">
            <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              {currentNav.label}
            </h1>
            <span className="text-[12.5px] text-[#6E6E85]">/ {currentNav.subtitle}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="tabular-nums text-[12px] capitalize text-[#8A8AA2]">{clockText}</span>
            <button
              type="button"
              onClick={() => void refreshData()}
              title="Atualizar dados do banco local"
              aria-label="Atualizar dados do banco local"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-white/65 transition-colors duration-150 hover:bg-white/[0.12] hover:text-white active:scale-95"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            {isIslandOverlay && onCloseToIsland && (
              <button
                type="button"
                onClick={handleCollapseToIsland}
                data-testid="hub-collapse-to-island-button"
                title="Recolher para a Ilha Dinâmica (Esc)"
                aria-label="Recolher para a Ilha"
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/18 px-3 text-[12px] font-medium text-violet-200 transition-colors duration-150 hover:bg-violet-500/30 hover:text-white active:scale-95"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Recolher</span>
              </button>
            )}
          </div>
        </header>

        {/* Area principal com transicao fluida */}
        <main className="flex-1 overflow-y-auto px-7 py-6">
          {lastRecoveryKey && (
            <div
              data-testid="recovery-key-banner"
              className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-500/14 px-4 py-3 text-[12.5px] text-violet-100"
            >
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-4 w-4 shrink-0 text-violet-300" />
                <span>
                  Guarde sua <strong>Chave de Recuperação</strong> caso esqueça sua senha:{" "}
                  <code className="rounded-md bg-black/35 px-2 py-0.5 font-mono text-[12px] text-violet-200">
                    {lastRecoveryKey}
                  </code>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(lastRecoveryKey);
                    setRecoveryCopied(true);
                  }}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-white/12 px-3 text-[11.5px] font-medium text-white hover:bg-white/20"
                >
                  <Copy className="h-3 w-3" />
                  <span>{recoveryCopied ? "Copiada!" : "Copiar chave"}</span>
                </button>
                <button
                  type="button"
                  onClick={clearLastRecoveryKey}
                  aria-label="Fechar aviso de chave de recuperação"
                  className="rounded-full p-1 text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            >
              {activeTab === "inicio" && (
                <InicioView
                  counts={counts}
                  autostartEnabled={autostartEnabled}
                  assistantMode={assistantMode}
                  userName={authUser?.name ?? null}
                  onNavigate={handleSelectTab}
                  onDataChanged={refreshData}
                />
              )}
              {activeTab === "treinos" && <TreinosView onDataChanged={refreshData} />}
              {activeTab === "agenda" && <AgendaView onDataChanged={refreshData} />}
              {activeTab === "financeiro" && <FinanceiroView onDataChanged={refreshData} />}
              {activeTab === "spotify" && <SpotifyView />}
              {activeTab === "whatsapp" && <WhatsAppView />}
              {activeTab === "email" && <EmailView />}
              {activeTab === "configuracoes" && (
                <ConfiguracoesView
                  counts={counts}
                  autostartEnabled={autostartEnabled}
                  autostartBusy={autostartBusy}
                  autostartFeedback={autostartFeedback}
                  autostartWarning={autostartWarning}
                  authUser={authUser}
                  onLogout={() => void handleLogout()}
                  onOpenLogin={() => setShowManualAuth(true)}
                  muted={muted}
                  morningBriefingEnabled={morningBriefingEnabled}
                  assistantMode={assistantMode}
                  aiConfig={aiConfig}
                  aiSaveFeedback={aiSaveFeedback}
                  aiTesting={aiTesting}
                  aiTestResult={aiTestResult}
                  aiHistoryCount={aiHistoryCount}
                  openRouterBusy={openRouterBusy}
                  detectingLocalAi={detectingLocalAi}
                  localAiServers={localAiServers}
                  notificationFeedback={notificationFeedback}
                  onToggleAutostart={() => void handleToggleAutostart()}
                  onToggleMuted={() => void handleToggleMuted()}
                  onToggleMorningBriefing={() => void handleToggleMorningBriefing()}
                  onChangeMode={(m) => void handleChangeMode(m)}
                  onUpdateAiConfig={handleUpdateAiConfig}
                  onSaveAiConfig={() => void handleSaveAiConfig()}
                  onTestAiConnection={() => void handleTestAiConnection()}
                  onConnectOpenRouter={() => void handleConnectOpenRouter()}
                  onDetectLocalAi={() => void handleDetectLocalAi()}
                  onSelectLocalAiModel={(server, model) => void handleSelectLocalAiModel(server, model)}
                  onPasteAndConnectKey={() => void handlePasteAndConnectKey()}
                  onOpenFreeKeyPortal={handleOpenFreeKeyPortal}
                  onClearAiHistory={() => void handleClearAiHistory()}
                  onTestNotification={() => void handleTestNotification()}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      </motion.div>
    </motion.div>
  );
}
