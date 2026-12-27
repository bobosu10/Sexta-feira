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
import { prepareAvatarImageFile } from "@/lib/auth/profileAvatar";
import {
  broadcastSettings,
  getAppVersion,
  getAutostartEnabled,
  getAutostartStatus,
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
import { useWeatherStore } from "@/stores/weatherStore";
import { PaperCalendarClock } from "@/components/ui/PaperCalendarClock";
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
    updateAvatar: updateAuthAvatar,
    resetAvatar: resetAuthAvatar,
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
  const collapseTimeoutRef = useRef<number | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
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
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarFeedback, setAvatarFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const [weatherFeedback, setWeatherFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const weatherSnapshot = useWeatherStore((s) => s.snapshot);
  const weatherBusy = useWeatherStore((s) => s.loading);
  const setWeatherLocationByName = useWeatherStore((s) => s.setLocationByName);
  const detectWeatherLocation = useWeatherStore((s) => s.detectAndSaveLocation);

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

  useEffect(() => {
    const syncViewport = () => {
      setViewportSize({
        width: window.innerWidth || 1280,
        height: window.innerHeight || 720,
      });
    };
    syncViewport();
    window.addEventListener("resize", syncViewport);
    return () => window.removeEventListener("resize", syncViewport);
  }, []);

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
    overlayStore.markOverlayCollapsed();
    overlayStore.setHubClosing(true);
    soundEngine.play("close", useAssistantStore.getState().muted);
    if (collapseTimeoutRef.current) window.clearTimeout(collapseTimeoutRef.current);
    collapseTimeoutRef.current = window.setTimeout(() => {
      collapseTimeoutRef.current = null;
      onCloseToIsland();
    }, 490);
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

  const handleChangeProfilePhoto = async (file: File) => {
    if (!authUser) {
      setAvatarFeedback({
        kind: "error",
        text: "Entre na sua conta para salvar uma foto de perfil personalizada.",
      });
      return;
    }
    setAvatarBusy(true);
    setAvatarFeedback(null);
    try {
      const optimizedDataUrl = await prepareAvatarImageFile(file);
      await updateAuthAvatar(optimizedDataUrl);
      soundEngine.play("success", muted);
      setAvatarFeedback({
        kind: "ok",
        text: "Foto de perfil atualizada e salva localmente!",
      });
    } catch (err) {
      soundEngine.play("alert", muted);
      setAvatarFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível atualizar a foto de perfil.",
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleResetProfilePhoto = async () => {
    if (!authUser) return;
    setAvatarBusy(true);
    setAvatarFeedback(null);
    try {
      await resetAuthAvatar();
      soundEngine.play("tick", muted);
      setAvatarFeedback({
        kind: "ok",
        text: "Foto personalizada removida. Voltando para a foto da conta de e-mail / iniciais.",
      });
    } catch (err) {
      soundEngine.play("alert", muted);
      setAvatarFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível restaurar a foto de perfil.",
      });
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleApplyWeatherLocation = async () => {
    const query = aiConfig.weatherCity.trim();
    if (!query) {
      setWeatherFeedback({
        kind: "error",
        text: "Digite o nome da sua cidade ou região (ex.: Rio de Janeiro, RJ).",
      });
      return;
    }
    setWeatherFeedback(null);
    try {
      const { location, weather } = await setWeatherLocationByName(query);
      setAiConfig((prev) => ({ ...prev, weatherCity: location.label }));
      soundEngine.play("success", muted);
      setWeatherFeedback({
        kind: "ok",
        text: `Localização salva: ${location.label} · ${weather.temperature}°C (${weather.isDay ? "Dia" : "Noite"}).`,
      });
    } catch (err) {
      soundEngine.play("alert", muted);
      setWeatherFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível buscar essa localização.",
      });
    }
  };

  const handleDetectWeatherLocation = async () => {
    setWeatherFeedback(null);
    try {
      const { location, weather } = await detectWeatherLocation();
      setAiConfig((prev) => ({ ...prev, weatherCity: location.label }));
      soundEngine.play("success", muted);
      setWeatherFeedback({
        kind: "ok",
        text: `Região detectada: ${location.label} · ${weather.temperature}°C (${weather.isDay ? "Dia" : "Noite"}).`,
      });
    } catch (err) {
      soundEngine.play("alert", muted);
      setWeatherFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível detectar sua região.",
      });
    }
  };

  useEffect(() => {
    if (mainScrollRef.current && typeof mainScrollRef.current.scrollTo === "function") {
      mainScrollRef.current.scrollTo({ top: 0, behavior: "auto" });
    } else if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  // Morph físico top-center (overflow-hidden) partindo exatamente das dimensões reais da Ilha
  // com cross-dissolve suave (sem retângulo preto vazio no início ou fim) e zero reflow interno
  const overlayShellMotion = {
    initial: isIslandOverlay
      ? {
          width: originBounds.width,
          height: originBounds.height,
          borderBottomLeftRadius: originBounds.radius,
          borderBottomRightRadius: originBounds.radius,
          backgroundColor: "#060609",
          opacity: 0,
        }
      : { opacity: 0.92, scale: 0.985, y: -6 },
    animate: isIslandOverlay
      ? isClosing
        ? {
            width: restingTargetBounds.width,
            height: restingTargetBounds.height,
            borderBottomLeftRadius: restingTargetBounds.radius,
            borderBottomRightRadius: restingTargetBounds.radius,
            backgroundColor: "#040406",
            opacity: [1, 0.92, 0],
          }
        : {
            width: viewportSize.width,
            height: viewportSize.height,
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
            backgroundColor: "#09090D",
            opacity: 1,
          }
      : isClosing
        ? { opacity: 0, scale: 0.84, y: -44, borderRadius: 28 }
        : { opacity: 1, scale: 1, y: 0, borderRadius: 0 },
    transition: isIslandOverlay
      ? isClosing
        ? {
            width: { duration: 0.46, ease: [0.22, 1, 0.36, 1] as const },
            height: { duration: 0.46, ease: [0.22, 1, 0.36, 1] as const },
            borderBottomLeftRadius: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
            borderBottomRightRadius: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
            backgroundColor: { duration: 0.36, ease: [0.22, 1, 0.36, 1] as const },
            opacity: { duration: 0.48, times: [0, 0.56, 1], ease: "easeOut" as const },
          }
        : {
            width: { duration: 0.52, ease: [0.16, 1, 0.3, 1] as const },
            height: { duration: 0.52, ease: [0.16, 1, 0.3, 1] as const },
            borderBottomLeftRadius: { duration: 0.48, ease: [0.16, 1, 0.3, 1] as const },
            borderBottomRightRadius: { duration: 0.48, ease: [0.16, 1, 0.3, 1] as const },
            backgroundColor: { duration: 0.44, ease: [0.16, 1, 0.3, 1] as const },
            opacity: { duration: 0.18, ease: [0.16, 1, 0.3, 1] as const },
          }
      : { duration: 0.24, ease: [0.32, 0.72, 0, 1] as const },
  };

  const innerContentMotion = {
    initial: isIslandOverlay ? { opacity: 0, y: -10, scale: 0.97 } : false,
    animate: isIslandOverlay
      ? isClosing
        ? { opacity: 0, y: -14, scale: 0.975 }
        : { opacity: 1, y: 0, scale: 1 }
      : undefined,
    transition: isClosing
      ? { duration: 0.24, ease: [0.4, 0, 1, 1] as const }
      : { duration: 0.38, delay: 0.04, ease: [0.16, 1, 0.3, 1] as const },
  };

  const shellPositionStyle = isIslandOverlay
    ? ({
        position: "fixed",
        top: 0,
        left: "50%",
        x: "-50%",
        transformOrigin: "50% 0%",
        willChange: "width, height, opacity",
      } as const)
    : ({
        transformOrigin: "50% 0%",
      } as const);

  const innerLockedViewportStyle = isIslandOverlay
    ? ({
        position: "absolute",
        top: 0,
        left: "50%",
        x: "-50%",
        width: viewportSize.width,
        height: viewportSize.height,
      } as const)
    : undefined;

  if (authStatus === "unauthenticated" || showManualAuth) {
    return (
      <motion.div
        data-testid="hub-root-shell"
        data-closing={isClosing ? "true" : "false"}
        data-island-overlay={isIslandOverlay ? "true" : "false"}
        {...overlayShellMotion}
        style={shellPositionStyle}
        className={
          isIslandOverlay
            ? "overflow-hidden bg-[#040406]"
            : "relative h-full w-full overflow-hidden bg-[#09090D]"
        }
      >
        <motion.div
          {...innerContentMotion}
          style={innerLockedViewportStyle}
          className={isIslandOverlay ? "overflow-hidden" : "relative h-full w-full"}
        >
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
      style={shellPositionStyle}
      className={
        isIslandOverlay
          ? "overflow-hidden bg-[#040406] text-[#F4F4F8]"
          : "flex h-full w-full overflow-hidden bg-[#09090D] text-[#F4F4F8]"
      }
    >
      <motion.div
        {...innerContentMotion}
        style={innerLockedViewportStyle}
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

      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Cabecalho superior smoke/translucido flutuante sobre o conteudo rolavel em todas as paginas */}
        <header
          data-testid="hub-smoke-header"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-7 pt-3 pb-4"
        >
          <div
            aria-hidden="true"
            className="hub-smoke-blur-veil pointer-events-none absolute inset-x-0 top-0 -bottom-6 -z-10"
          />
          <div
            aria-hidden="true"
            className="hub-smoke-gradient-veil pointer-events-none absolute inset-x-0 top-0 -bottom-6 -z-10"
          />

          <div className="pointer-events-auto flex items-center gap-3">
            <h1 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8] drop-shadow-[0_1px_10px_rgba(0,0,0,0.65)]">
              {currentNav.label}
            </h1>
            <span className="text-[12.5px] text-[#8B8BA4] drop-shadow-[0_1px_8px_rgba(0,0,0,0.55)]">
              / {currentNav.subtitle}
            </span>
          </div>

          {/* Ordem horizontal direita: [Recarregar] [Recolher] [Calendario Fisico + Relogio] */}
          <div
            data-testid="hub-header-actions"
            className="pointer-events-auto flex items-center gap-3"
          >
            <button
              type="button"
              onClick={() => void refreshData()}
              title="Atualizar dados do banco local"
              aria-label="Atualizar dados do banco local"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.08] text-white/75 backdrop-blur-md transition-colors duration-150 hover:bg-white/[0.15] hover:text-white active:scale-95"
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
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/22 px-3 text-[12px] font-medium text-violet-100 backdrop-blur-md transition-colors duration-150 hover:bg-violet-500/34 hover:text-white active:scale-95"
              >
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Recolher</span>
              </button>
            )}

            <PaperCalendarClock
              variant="header"
              onClick={() => handleSelectTab("agenda")}
            />
          </div>
        </header>

        {/* Area principal com rolagem sem scrollbar visivel fluindo sob o cabecalho smoke */}
        <main
          ref={mainScrollRef}
          data-testid="hub-main-scroll"
          className="h-full flex-1 overflow-y-auto px-5 pt-[88px] pb-8 lg:px-6"
        >
          {lastRecoveryKey && (
            <div
              data-testid="recovery-key-banner"
              className="mx-auto mb-5 flex max-w-[1440px] flex-wrap items-center justify-between gap-3 rounded-2xl bg-violet-500/14 px-4 py-3 text-[12.5px] text-violet-100"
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
              {activeTab === "agenda" && (
                <AgendaView
                  onDataChanged={refreshData}
                  onOpenEmailTab={() => handleSelectTab("email")}
                />
              )}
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
                  avatarBusy={avatarBusy}
                  avatarFeedback={avatarFeedback}
                  onChangeProfilePhoto={(file) => void handleChangeProfilePhoto(file)}
                  onResetProfilePhoto={() => void handleResetProfilePhoto()}
                  weatherSnapshot={weatherSnapshot}
                  weatherBusy={weatherBusy}
                  weatherFeedback={weatherFeedback}
                  onApplyWeatherLocation={() => void handleApplyWeatherLocation()}
                  onDetectWeatherLocation={() => void handleDetectWeatherLocation()}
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
