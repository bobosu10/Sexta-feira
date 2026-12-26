import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  BellRing,
  Dumbbell,
  Mail,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sunrise,
  Timer,
  TrendingUp,
  Wrench,
  X,
} from "lucide-react";
import {
  SolidCalendarIcon,
  SolidChatIcon,
  SolidHomeIcon,
  SolidMicIcon,
  SolidVolumeIcon,
  SolidVolumeMutedIcon,
  WhatsAppIcon,
} from "@/components/icons/SolidIcons";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { MiniMascotSquad } from "@/components/mascot/MiniMascotSquad";
import { IslandAiHomeView, getPowerSourceMeta } from "@/components/island/IslandAiHomeView";
import { IslandChatAiSelector } from "@/components/island/IslandChatAiSelector";
import { IslandIntroStage } from "@/components/island/IslandIntroStage";
import type { MorningBriefingStage } from "@/components/island/IslandMorningBriefingView";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";

const IslandMorningBriefingView = lazy(() =>
  import("@/components/island/IslandMorningBriefingView").then((m) => ({
    default: m.IslandMorningBriefingView,
  }))
);
const IslandSpotifyMiniPlayer = lazy(() =>
  import("@/components/island/IslandSpotifyMiniPlayer").then((m) => ({
    default: m.IslandSpotifyMiniPlayer,
  }))
);
const IslandEmailView = lazy(() =>
  import("@/components/island/IslandEmailView").then((m) => ({ default: m.IslandEmailView }))
);
const IslandWhatsAppView = lazy(() =>
  import("@/components/island/IslandWhatsAppView").then((m) => ({
    default: m.IslandWhatsAppView,
  }))
);
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { SpotifyWaveform } from "@/components/spotify/SpotifyWaveform";
import { useAgendaAlertWatcher } from "@/hooks/useAgendaAlertWatcher";
import { useSpotifyPoller } from "@/hooks/useSpotifyPoller";
import { useWorkoutTimerTick } from "@/hooks/useWorkoutTimerTick";
import {
  AI_PROVIDER_PRESETS,
  DEFAULT_AI_CONFIG,
  loadAiConfig,
  saveAiConfig,
  THINKING_LEVEL_ORDER,
  type AiConfig,
  type AiProviderId,
} from "@/lib/ai/aiConfig";
import { runAssistantQuery } from "@/lib/ai/assistantOrchestrator";
import { formatTimeHHMM } from "@/lib/agendaUtils";
import {
  buildDailyBriefing,
  MORNING_BRIEFING_SETTING_KEY,
  type DailyBriefingSnapshot,
} from "@/lib/dailyBriefingService";
import { getSetting, setSetting } from "@/lib/database";
import { soundEngine } from "@/lib/soundEngine";
import {
  broadcastSettings,
  getActiveShortcut,
  onIslandBlur,
  onIslandHubReturned,
  onIslandShortcutToggle,
  onIslandSummon,
  onAuthChanged,
  onEmailChanged,
  onSettingsUpdated,
  onWhatsAppChanged,
  openHubWindow,
  sendDesktopNotification,
  setIslandLayer,
  syncIslandHitbox,
  type HubTabId,
} from "@/lib/tauriBridge";
import { isSpeechInputSupported, voiceEngine } from "@/lib/voiceEngine";
import { formatDurationClock, type WorkoutTimerSnapshot } from "@/lib/workoutUtils";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAiActivityStore, type PermissionDecision } from "@/stores/aiActivityStore";
import {
  MASCOT_STATE_META,
  type MascotState,
  useAssistantStore,
} from "@/stores/assistantStore";
import { openWhatsAppApp } from "@/lib/whatsapp/whatsappService";
import { useAuthStore } from "@/stores/authStore";
import { useEmailStore } from "@/stores/emailStore";
import { DEFAULT_ISLAND_NOTCH_ORIGIN, useHubOverlayStore } from "@/stores/hubOverlayStore";
import { useSpotifyStore } from "@/stores/spotifyStore";
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";
import { useWhatsAppStore } from "@/stores/whatsappStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";

const ISLAND_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.85,
};

// Apenas estados críticos/ativos exibem badge de status ao lado do nome Sexta-Feira
const IMPORTANT_BADGE_STATES: ReadonlySet<MascotState> = new Set([
  "listening",
  "typing",
  "alert",
]);

export function DynamicIsland() {
  const {
    mascotState,
    isExpanded,
    muted,
    assistantMode,
    statusMessage,
    setMascotState,
    setExpanded,
    setMuted,
    setAssistantMode,
  } = useAssistantStore();

  const isHubOpen = useHubOverlayStore((s) => s.isHubOpen);
  const meta = MASCOT_STATE_META[mascotState];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const responseTimeoutRef = useRef<number | null>(null);
  const hubReturnTimeoutRef = useRef<number | null>(null);
  const hubLaunchTimeoutRef = useRef<number | null>(null);
  const briefingPromptTimeoutRef = useRef<number | null>(null);
  const aiConfigVersionRef = useRef<number>(0);
  const expandedAtRef = useRef<number>(0);
  const summonedAtRef = useRef<number>(0);

  // Animação de inicialização (estilo ilha expandida apresentando a Sexta-Feira e os mini-mascotes)
  const [isIntroPlaying, setIsIntroPlaying] = useState(
    () =>
      useAssistantStore.getState().mascotState === "waving" &&
      !useAssistantStore.getState().isExpanded
  );
  const skipNextCompactEnterRef = useRef(false);
  const [isSummoned, setIsSummoned] = useState(false);
  const isSummonedRef = useRef(false);
  const [isHubReturning, setIsHubReturning] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [expandedView, setExpandedView] = useState<
    "home" | "chat" | "music" | "whatsapp" | "email" | "briefing"
  >("chat");
  const [isHomeExpanded, setIsHomeExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [aiPickerOpen, setAiPickerOpen] = useState(false);
  const morningBriefingEnabledRef = useRef(true);
  const [briefingStage, setBriefingStage] = useState<MorningBriefingStage>("prompt");
  const [briefingSnapshot, setBriefingSnapshot] = useState<DailyBriefingSnapshot | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingSpeaking, setBriefingSpeaking] = useState(false);
  const [briefingAiSummary, setBriefingAiSummary] = useState<string | null>(null);
  const [briefingAiRefining, setBriefingAiRefining] = useState(false);
  const [shortcutLabel, setShortcutLabel] = useState("Ctrl+Shift+Espaço");
  const [commandText, setCommandText] = useState("");
  const [aiConfig, setAiConfig] = useState<AiConfig>(DEFAULT_AI_CONFIG);
  const [queryBusy, setQueryBusy] = useState(false);
  const [lastReply, setLastReply] = useState<{
    text: string;
    tools: string[];
    isError?: boolean;
  } | null>(null);

  const pauseTimer = useWorkoutTimerStore((s) => s.pauseTimer);
  const resumeTimer = useWorkoutTimerStore((s) => s.resumeTimer);
  const addRestSeconds = useWorkoutTimerStore((s) => s.addRestSeconds);
  const resetTimer = useWorkoutTimerStore((s) => s.resetTimer);

  const handleRestFinished = useCallback(
    (finishedTimer: WorkoutTimerSnapshot) => {
      const currentMuted = useAssistantStore.getState().muted;
      setMascotState("alert", `Descanso concluído: ${finishedTimer.label}`);
      soundEngine.play("alert", currentMuted);
      void sendDesktopNotification(
        "Descanso concluído!",
        `${finishedTimer.label} — pronto para a próxima série.`
      );
    },
    [setMascotState]
  );

  const {
    timer: workoutTimer,
    displaySeconds: timerSeconds,
    progressRatio: timerProgress,
  } = useWorkoutTimerTick({
    respondToSync: true,
    onRestFinished: handleRestFinished,
  });

  useAgendaAlertWatcher();
  const activeAlert = useAgendaAlertStore((s) => s.activeAlert);
  const dismissAlert = useAgendaAlertStore((s) => s.dismissAlert);
  const aiIsRunning = useAiActivityStore((s) => s.isRunning);
  const aiSteps = useAiActivityStore((s) => s.steps);
  const aiAlwaysAllowedTools = useAiActivityStore((s) => s.alwaysAllowedTools);
  const pendingAiPermission = useAiActivityStore((s) => s.pendingPermission);
  const hydrateAiPermissions = useAiActivityStore((s) => s.hydratePermissions);
  const setAiPermissionGateEnabled = useAiActivityStore((s) => s.setPermissionGateEnabled);
  const resolveAiPermission = useAiActivityStore((s) => s.resolvePendingPermission);
  const revokeAiAlwaysTool = useAiActivityStore((s) => s.revokeAlwaysTool);
  const spotifyAuth = useSpotifyStore((s) => s.auth);
  const spotifyPlayback = useSpotifyStore((s) => s.playback);
  const spotifyAudioPeak = useSpotifyStore((s) => s.audioPeak);
  const spotifyBusy = useSpotifyStore((s) => s.actionBusy);
  const runSpotifyControl = useSpotifyStore((s) => s.runControl);
  const seekSpotify = useSpotifyStore((s) => s.seekTo);
  const setSpotifyVolume = useSpotifyStore((s) => s.setVolume);
  const toggleSpotifyMute = useSpotifyStore((s) => s.toggleMute);
  const toggleSpotifyLike = useSpotifyStore((s) => s.toggleLikeCurrent);
  const whatsappContacts = useWhatsAppStore((s) => s.contacts);
  const whatsappRemoteContacts = useWhatsAppStore((s) => s.remoteContacts);
  const whatsappChats = useWhatsAppStore((s) => s.chats);
  const whatsappActiveThreadMessages = useWhatsAppStore((s) => s.activeThreadMessages);
  const whatsappLoadingThread = useWhatsAppStore((s) => s.loadingThread);
  const whatsappConfig = useWhatsAppStore((s) => s.config);
  const whatsappGowaStatus = useWhatsAppStore((s) => s.gowaStatus);
  const whatsappSyncingGowa = useWhatsAppStore((s) => s.syncingGowa);
  const whatsappSending = useWhatsAppStore((s) => s.sending);
  const whatsappFeedback = useWhatsAppStore((s) => s.feedback);
  const whatsappError = useWhatsAppStore((s) => s.errorMessage);
  const hydrateWhatsApp = useWhatsAppStore((s) => s.hydrate);
  const hydrateMascotAppearance = useMascotCustomizationStore((s) => s.hydrate);
  const syncWhatsAppGowa = useWhatsAppStore((s) => s.syncGowa);
  const openWhatsAppThread = useWhatsAppStore((s) => s.openChatThread);
  const sendWhatsApp = useWhatsAppStore((s) => s.sendMessage);
  const hasUnreadWhatsApp =
    whatsappConfig.showMessagesInNotch &&
    whatsappChats.some((c) => c.unreadCount > 0);
  const emailAccounts = useEmailStore((s) => s.accounts);
  const emailMessages = useEmailStore((s) => s.messages);
  const emailSyncing = useEmailStore((s) => s.syncing);
  const hydrateEmail = useEmailStore((s) => s.hydrate);
  const syncEmail = useEmailStore((s) => s.syncActiveAccount);
  const markEmailRead = useEmailStore((s) => s.markRead);
  const emailUnreadCount = emailMessages.filter((m) => !m.isRead).length;
  const authStatus = useAuthStore((s) => s.status);
  const hydrateAuth = useAuthStore((s) => s.hydrate);

  const hasActiveTimer = workoutTimer.status !== "idle";
  const hasActiveAlert = activeAlert !== null;
  const hasActiveSpotify = spotifyPlayback.available;
  const isSpotifyPlayingCompact = spotifyPlayback.available && spotifyPlayback.isPlaying;
  const isMusicExpandedMode = isExpanded && expandedView === "music" && hasActiveSpotify;
  const showAppleCompactMusic =
    !isExpanded &&
    !isIntroPlaying &&
    !isHubReturning &&
    !hasActiveAlert &&
    !hasActiveTimer &&
    !IMPORTANT_BADGE_STATES.has(mascotState) &&
    isSpotifyPlayingCompact;

  useSpotifyPoller({
    active: isExpanded,
    sampleAudioPeak: showAppleCompactMusic || isMusicExpandedMode,
  });

  const handleDismissAlert = () => {
    dismissAlert();
    if (mascotState === "alert") {
      setMascotState("idle", null);
    }
    soundEngine.play("close", muted);
  };

  const handleOpenAlertInAgenda = () => {
    dismissAlert();
    if (mascotState === "alert") {
      setMascotState("idle", null);
    }
    void launchHub("agenda");
  };

  // Hidrata preferencias do SQLite, atalho ativo no Windows e sincroniza alteracoes vindas do Hub
  useEffect(() => {
    const hydrate = () => {
      const readVersion = aiConfigVersionRef.current;
      void Promise.all([
        getSetting("muted", "false"),
        getSetting(MORNING_BRIEFING_SETTING_KEY, "true"),
        loadAiConfig(),
        getActiveShortcut(),
      ]).then(([savedMuted, savedMorningBriefing, loadedAi, activeShortcut]) => {
        setMuted(savedMuted === "true");
        morningBriefingEnabledRef.current = savedMorningBriefing !== "false";
        if (aiConfigVersionRef.current === readVersion) {
          setAssistantMode(loadedAi.assistantMode);
          setAiConfig(loadedAi);
        }
        if (activeShortcut) setShortcutLabel(activeShortcut);
      });
    };

    hydrate();
    void hydrateMascotAppearance();
    void hydrateAuth();
    setAiPermissionGateEnabled(true);

    // Fase 2 deferida: módulos secundários (permissões, WhatsApp, E-mail) e pré-aquecimento
    // carregam após o 1o frame quando compacto (ou imediatamente se já expandido).
    const runDeferredHydration = () => {
      void hydrateAiPermissions();
      void hydrateWhatsApp();
      void hydrateEmail();
      void import("@/components/island/IslandMorningBriefingView");
    };
    const deferredTimer = useAssistantStore.getState().isExpanded
      ? (runDeferredHydration(), null)
      : window.setTimeout(runDeferredHydration, 350);

    let unlisten: (() => void) | null = null;
    let unlistenWa: (() => void) | null = null;
    let unlistenEmail: (() => void) | null = null;
    let unlistenAuth: (() => void) | null = null;
    void onWhatsAppChanged(() => {
      void hydrateWhatsApp();
    }).then((fn) => {
      unlistenWa = fn;
    });
    void onEmailChanged(() => {
      void hydrateEmail();
    }).then((fn) => {
      unlistenEmail = fn;
    });
    if (typeof onAuthChanged === "function") {
      void onAuthChanged(() => {
        void hydrateAuth();
      }).then((fn) => {
        unlistenAuth = fn;
      });
    }
    void onSettingsUpdated((payload) => {
      if (typeof payload.muted === "boolean") setMuted(payload.muted);
      if (payload.assistantMode) {
        setAssistantMode(payload.assistantMode);
        setAiConfig((prev) => ({ ...prev, assistantMode: payload.assistantMode! }));
      }
      if (payload.aiConfigUpdated) {
        const readVersion = aiConfigVersionRef.current;
        void loadAiConfig().then((loadedAi) => {
          if (aiConfigVersionRef.current !== readVersion) return;
          setAiConfig(loadedAi);
          setAssistantMode(loadedAi.assistantMode);
        });
      }
      if (payload.mascotAppearanceUpdated) {
        void hydrateMascotAppearance();
      }
      if (typeof payload.morningBriefingEnabled === "boolean") {
        morningBriefingEnabledRef.current = payload.morningBriefingEnabled;
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (deferredTimer !== null) window.clearTimeout(deferredTimer);
      setAiPermissionGateEnabled(false);
      if (unlisten) unlisten();
      if (unlistenWa) unlistenWa();
      if (unlistenEmail) unlistenEmail();
      if (unlistenAuth) unlistenAuth();
    };
  }, [
    setAssistantMode,
    setMuted,
    hydrateAiPermissions,
    hydrateWhatsApp,
    hydrateEmail,
    hydrateAuth,
    hydrateMascotAppearance,
    setAiPermissionGateEnabled,
  ]);

  // Sincronização silenciosa periódica do WhatsApp (GOWA) para manter mensagens não lidas atualizadas na Ilha
  useEffect(() => {
    if (whatsappConfig.mode !== "gowa" || !whatsappConfig.showMessagesInNotch) return;
    const interval = window.setInterval(() => {
      void syncWhatsAppGowa(true);
    }, 15_000);
    return () => window.clearInterval(interval);
  }, [whatsappConfig.mode, whatsappConfig.showMessagesInNotch, syncWhatsAppGowa]);

  // Quando uma ação da IA solicita permissão (Deny / Allow / Always), traz a Ilha à frente na Casinha expandida
  useEffect(() => {
    if (!pendingAiPermission) return;
    setIsIntroPlaying(false);
    setIsHubReturning(false);
    setExpandedView("home");
    setIsHomeExpanded(true);
    setShowLyrics(false);
    setAiPickerOpen(false);
    setExpanded(true);
    soundEngine.play("alert", useAssistantStore.getState().muted);
  }, [pendingAiPermission, setExpanded]);

  // Callback executado ao fim da coreografia contínua de abertura (IslandIntroStage)
  const handleIntroComplete = useCallback(() => {
    skipNextCompactEnterRef.current = true;
    setIsIntroPlaying(false);
    if (useAssistantStore.getState().mascotState === "waving") {
      setMascotState("idle", null);
    }
    if (briefingPromptTimeoutRef.current) {
      window.clearTimeout(briefingPromptTimeoutRef.current);
      briefingPromptTimeoutRef.current = null;
    }
    if (morningBriefingEnabledRef.current && !useAssistantStore.getState().isExpanded) {
      briefingPromptTimeoutRef.current = window.setTimeout(() => {
        briefingPromptTimeoutRef.current = null;
        if (
          !morningBriefingEnabledRef.current ||
          useAssistantStore.getState().isExpanded ||
          useAiActivityStore.getState().pendingPermission !== null
        ) {
          return;
        }
        setBriefingStage("prompt");
        setBriefingAiSummary(null);
        setExpandedView("briefing");
        setShowLyrics(false);
        setAiPickerOpen(false);
        setIsHomeExpanded(false);
        setExpanded(true);
        soundEngine.play("open", useAssistantStore.getState().muted);
      }, 180);
    }
  }, [setExpanded, setMascotState]);

  // Cancela a intro imediatamente caso a ilha seja expandida e registra instante da abertura
  useEffect(() => {
    if (isExpanded) {
      expandedAtRef.current = Date.now();
      if (isIntroPlaying) setIsIntroPlaying(false);
      if (isHubReturning) setIsHubReturning(false);
    } else {
      setShowLyrics(false);
      setAiPickerOpen(false);
      setIsHomeExpanded(false);
      setExpandedView("chat");
    }
  }, [isExpanded, isIntroPlaying, isHubReturning]);

  // Sempre não intrusiva: fica atrás das janelas por padrão e sobe apenas quando chamada pelo atalho, em intro/retorno, expandida, em alerta ou pedindo permissão
  useEffect(() => {
    const shouldBeOnTop =
      isIntroPlaying ||
      isHubReturning ||
      isSummoned ||
      isExpanded ||
      hasActiveAlert ||
      pendingAiPermission !== null;
    const shouldFocus = isExpanded || isSummoned || pendingAiPermission !== null;
    void setIslandLayer(shouldBeOnTop, shouldFocus);
  }, [isIntroPlaying, isHubReturning, isSummoned, isExpanded, hasActiveAlert, pendingAiPermission]);

  // Sincroniza hitbox da Ilha com o backend Rust para click-through preciso
  const pushHitbox = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    void syncIslandHitbox({
      x: rect.left,
      y: rect.top,
      width: rect.width,
      height: rect.height,
    });
  }, []);

  useEffect(() => {
    pushHitbox();
    const t1 = window.setTimeout(pushHitbox, 160);
    const t2 = window.setTimeout(pushHitbox, 360);
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    const observer = new ResizeObserver(() => pushHitbox());
    observer.observe(el);
    window.addEventListener("resize", pushHitbox);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer.disconnect();
      window.removeEventListener("resize", pushHitbox);
    };
  }, [
    pushHitbox,
    isIntroPlaying,
    isHubReturning,
    isExpanded,
    expandedView,
    isHomeExpanded,
    pendingAiPermission,
    showLyrics,
    aiPickerOpen,
    hasActiveTimer,
    hasActiveAlert,
    hasActiveSpotify,
    isSpotifyPlayingCompact,
    lastReply,
    briefingStage,
    briefingSnapshot,
    briefingAiSummary,
  ]);

  const clearTransientAlert = useCallback(() => {
    const hasAgendaAlert = useAgendaAlertStore.getState().activeAlert !== null;
    if (!hasAgendaAlert && useAssistantStore.getState().mascotState === "alert") {
      setMascotState("idle", null);
    }
  }, [setMascotState]);

  const showTransientError = useCallback(
    (msg: string) => {
      if (responseTimeoutRef.current) window.clearTimeout(responseTimeoutRef.current);
      setLastReply({ text: msg, tools: [], isError: true });
      setMascotState("alert", msg);
      soundEngine.play("alert", useAssistantStore.getState().muted);

      // Nunca deixa erro temporário preso em amarelo/alerta indefinidamente
      responseTimeoutRef.current = window.setTimeout(() => {
        clearTransientAlert();
      }, 3600);
    },
    [clearTransientAlert, setMascotState]
  );

  const handleClose = useCallback(() => {
    if (briefingPromptTimeoutRef.current) {
      window.clearTimeout(briefingPromptTimeoutRef.current);
      briefingPromptTimeoutRef.current = null;
    }
    voiceEngine.stopSpeaking();
    setBriefingSpeaking(false);
    setExpanded(false);
    setExpandedView("chat");
    setIsHomeExpanded(false);
    setShowLyrics(false);
    setAiPickerOpen(false);
    setIsSummoned(false);
    isSummonedRef.current = false;
    setIsHovered(false);
    clearTransientAlert();
    soundEngine.play("close", useAssistantStore.getState().muted);
  }, [clearTransientAlert, setExpanded]);

  // Escuta atalho global nativo (island:summon explícito ou island:toggle): traz a Ilha à frente no modo padrão compacto
  useEffect(() => {
    let unlistenSummon: (() => void) | null = null;
    let unlistenToggle: (() => void) | null = null;

    const applySummonState = (show: boolean) => {
      if (briefingPromptTimeoutRef.current) {
        window.clearTimeout(briefingPromptTimeoutRef.current);
        briefingPromptTimeoutRef.current = null;
      }
      setIsIntroPlaying(false);
      setIsHubReturning(false);
      const curr = useAssistantStore.getState();
      if (show) {
        summonedAtRef.current = Date.now();
        if (curr.mascotState === "waving") {
          setMascotState("idle", null);
        } else {
          clearTransientAlert();
        }
        setExpanded(false);
        setIsSummoned(true);
        isSummonedRef.current = true;
      } else {
        clearTransientAlert();
        setExpanded(false);
        setIsSummoned(false);
        isSummonedRef.current = false;
      }
      soundEngine.play(show ? "open" : "close", curr.muted);
    };

    void onIslandSummon((show) => applySummonState(show)).then((fn) => {
      unlistenSummon = fn;
    });
    void onIslandShortcutToggle(() => {
      const currentlyFront = isSummonedRef.current || useAssistantStore.getState().isExpanded;
      applySummonState(!currentlyFront);
    }).then((fn) => {
      unlistenToggle = fn;
    });

    return () => {
      if (unlistenSummon) unlistenSummon();
      if (unlistenToggle) unlistenToggle();
    };
  }, [clearTransientAlert, setExpanded, setMascotState]);

  // Recolhe e retorna atrás das janelas automaticamente ao clicar fora (no modo chat ou quando chamada pelo atalho)
  useEffect(() => {
    if (!isExpanded && !isSummoned) return;

    const dismissIfSettled = () => {
      const state = useAssistantStore.getState();
      if (!state.isExpanded && !isSummonedRef.current) return;
      // Não fecha quando a captura de voz estiver ativa ou houver pedido de permissão pendente
      if (state.mascotState === "listening") return;
      if (useAiActivityStore.getState().pendingPermission !== null) return;
      const lastActivatedAt = Math.max(expandedAtRef.current, summonedAtRef.current);
      if (Date.now() - lastActivatedAt < 350) return;
      handleClose();
    };

    const handleMouseDownOutside = (e: MouseEvent) => {
      if (useAiActivityStore.getState().pendingPermission !== null) return;
      const el = containerRef.current;
      if (!el) return;
      if (!el.contains(e.target as Node)) {
        handleClose();
      }
    };

    window.addEventListener("blur", dismissIfSettled);
    document.addEventListener("mousedown", handleMouseDownOutside);

    let unlistenBlur: (() => void) | null = null;
    void onIslandBlur(() => dismissIfSettled()).then((fn) => {
      unlistenBlur = fn;
    });

    return () => {
      window.removeEventListener("blur", dismissIfSettled);
      document.removeEventListener("mousedown", handleMouseDownOutside);
      if (unlistenBlur) unlistenBlur();
    };
  }, [isExpanded, isSummoned, handleClose]);

  // Sincroniza o tamanho exato da pílula de repouso (música 236x48, timer 310x48, alerta 332x48 ou padrão 264x48)
  // para que o recolhimento do Hub morph-converja diretamente para o estado real da Ilha sem troca brusca
  useEffect(() => {
    const restingWidth = hasActiveAlert
      ? 332
      : hasActiveTimer
        ? 310
        : showAppleCompactMusic
          ? 236
          : 264;
    useHubOverlayStore.getState().setRestingTargetBounds({
      width: restingWidth,
      height: 48,
      radius: 22,
    });
  }, [hasActiveAlert, hasActiveTimer, showAppleCompactMusic]);

  // Animação fluida de retorno quando o Hub em Tela Cheia é fechado
  useEffect(() => {
    let cancelled = false;
    let unlistenReturn: (() => void) | null = null;
    void onIslandHubReturned(() => {
      setIsIntroPlaying(false);
      setIsSummoned(false);
      isSummonedRef.current = false;
      setExpanded(false);

      const overlayState = useHubOverlayStore.getState();
      const collapsedRecentlyViaOverlay = Date.now() - overlayState.lastOverlayCollapseAtMs < 2000;
      const playbackNow = useSpotifyStore.getState().playback;
      const musicActiveNow =
        Boolean(playbackNow.available && playbackNow.isPlaying) &&
        useAgendaAlertStore.getState().activeAlert === null &&
        useWorkoutTimerStore.getState().timer.status === "idle";

      // Quando o Hub já fez o morph contínuo direto para a pílula real (ou há música tocando),
      // não interrompe com o banner intermediário 388x82 — mantém a pílula final imóvel e fluida
      if (collapsedRecentlyViaOverlay || musicActiveNow) {
        setIsHubReturning(false);
        return;
      }

      setIsHubReturning(true);
      if (hubReturnTimeoutRef.current) window.clearTimeout(hubReturnTimeoutRef.current);
      hubReturnTimeoutRef.current = window.setTimeout(() => {
        setIsHubReturning(false);
      }, 420);
    }).then((fn) => {
      if (cancelled) {
        fn?.();
        return;
      }
      unlistenReturn = fn;
    });

    return () => {
      cancelled = true;
      if (unlistenReturn) unlistenReturn();
      if (hubReturnTimeoutRef.current) window.clearTimeout(hubReturnTimeoutRef.current);
      if (hubLaunchTimeoutRef.current) window.clearTimeout(hubLaunchTimeoutRef.current);
    };
  }, [setExpanded]);

  // Tecla Esc recolhe a ilha quando expandida ou chamada à frente
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (isExpanded || isSummoned)) {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isExpanded, isSummoned, handleClose]);

  // Foca o input ao expandir na visão de chat
  useEffect(() => {
    if (isExpanded && expandedView === "chat" && !isMusicExpandedMode) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 140);
      return () => window.clearTimeout(id);
    }
  }, [isExpanded, expandedView, isMusicExpandedMode]);

  // Limpa timers e captura de voz ao desmontar
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      if (responseTimeoutRef.current) window.clearTimeout(responseTimeoutRef.current);
      if (briefingPromptTimeoutRef.current) window.clearTimeout(briefingPromptTimeoutRef.current);
      voiceEngine.stopListening(true);
      voiceEngine.stopSpeaking();
    };
  }, []);

  const handleOpen = () => {
    if (isExpanded) return;
    if (briefingPromptTimeoutRef.current) {
      window.clearTimeout(briefingPromptTimeoutRef.current);
      briefingPromptTimeoutRef.current = null;
    }
    setIsIntroPlaying(false);
    setIsHubReturning(false);
    if (mascotState === "waving") {
      setMascotState("idle", null);
    } else {
      clearTransientAlert();
    }
    const openDirectlyInMusic = isSpotifyPlayingCompact && !hasActiveAlert;
    setExpandedView(openDirectlyInMusic ? "music" : "chat");
    setShowLyrics(false);
    setAiPickerOpen(false);
    setExpanded(true);
    soundEngine.play("open", muted);
  };

  const launchHub = async (tabId: HubTabId) => {
    soundEngine.play("open", muted);
    const rect = containerRef.current?.getBoundingClientRect();
    if (rect && rect.width > 40 && rect.height > 20) {
      useHubOverlayStore.getState().setOriginBounds({
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        radius: isExpanded ? 26 : 22,
      });
    } else {
      useHubOverlayStore.getState().setOriginBounds(DEFAULT_ISLAND_NOTCH_ORIGIN);
    }

    try {
      await openHubWindow(tabId);
      // Aguarda o morph do Hub já estar cobrindo a superfície antes da Ilha recolher silenciosamente por baixo
      if (hubLaunchTimeoutRef.current) window.clearTimeout(hubLaunchTimeoutRef.current);
      hubLaunchTimeoutRef.current = window.setTimeout(() => {
        hubLaunchTimeoutRef.current = null;
        setExpanded(false);
        setIsSummoned(false);
        isSummonedRef.current = false;
      }, 260);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      showTransientError(`Erro ao abrir Hub: ${msg}`);
    }
  };

  const handleQuickTab = (tabId: HubTabId) => {
    void launchHub(tabId);
  };

  const handleOpenHub = () => {
    void launchHub("inicio");
  };

  const loadMorningBriefing = useCallback(
    async (autoSpeak = false) => {
      setBriefingLoading(true);
      try {
        const snap = await buildDailyBriefing({
          weatherCity: aiConfig.weatherCity,
        });
        setBriefingSnapshot(snap);
        if (autoSpeak && aiConfig.voiceOutputEnabled && !useAssistantStore.getState().muted) {
          setBriefingSpeaking(true);
          voiceEngine.speak(snap.spokenText, false);
        }
      } finally {
        setBriefingLoading(false);
      }
    },
    [aiConfig.weatherCity, aiConfig.voiceOutputEnabled]
  );

  const handleAcceptBriefing = () => {
    setBriefingStage("summary");
    setBriefingAiSummary(null);
    soundEngine.play("success", muted);
    void loadMorningBriefing(true);
  };

  const handleToggleBriefingSpeak = () => {
    if (!briefingSnapshot) return;
    if (briefingSpeaking) {
      voiceEngine.stopSpeaking();
      setBriefingSpeaking(false);
      soundEngine.play("tick", muted);
      return;
    }
    const textToSpeak = briefingAiSummary || briefingSnapshot.spokenText;
    setBriefingSpeaking(true);
    voiceEngine.speak(textToSpeak, false);
  };

  const handleRefineBriefingWithAi = async () => {
    if (!briefingSnapshot || assistantMode !== "cloud-ai" || !aiConfig.apiKey.trim()) return;
    setBriefingAiRefining(true);
    soundEngine.play("tick", muted);
    try {
      const prompt = `Crie um resumo matinal conciso, acolhedor e motivador em português (máximo 3 frases) usando exatamente estes dados reais do dia: ${briefingSnapshot.spokenText}`;
      const result = await runAssistantQuery(prompt, {
        ...aiConfig,
        assistantMode: "cloud-ai",
      });
      setBriefingAiSummary(result.reply);
      soundEngine.play("success", useAssistantStore.getState().muted);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Não foi possível refinar o resumo com IA.";
      setBriefingAiSummary(msg);
    } finally {
      setBriefingAiRefining(false);
    }
  };

  const handleSwitchView = (
    nextView: "home" | "chat" | "music" | "whatsapp" | "email" | "briefing"
  ) => {
    if (nextView === "music" && !hasActiveSpotify) {
      handleQuickTab("spotify");
      return;
    }
    setExpandedView(nextView);
    if (nextView === "whatsapp") {
      void hydrateWhatsApp().then(() => {
        if (useWhatsAppStore.getState().config.mode === "gowa") {
          void syncWhatsAppGowa(true);
        }
      });
    }
    if (nextView === "email") {
      void hydrateEmail();
    }
    if (nextView === "briefing") {
      setBriefingStage("summary");
      if (!briefingSnapshot && !briefingLoading) {
        void loadMorningBriefing(false);
      }
    }
    if (nextView !== "music") setShowLyrics(false);
    if (nextView !== "chat") setAiPickerOpen(false);
    if (nextView !== "home") setIsHomeExpanded(false);
    soundEngine.play("tick", muted);
  };

  const handleResolveAiPermission = (decision: PermissionDecision) => {
    resolveAiPermission(decision);
    soundEngine.play(decision === "deny" ? "close" : "success", muted);
  };

  const handleToggleMode = () => {
    const nextMode = assistantMode === "no-ai" ? "cloud-ai" : "no-ai";
    const writeVersion = ++aiConfigVersionRef.current;
    setAssistantMode(nextMode);
    setAiConfig((prev) => ({ ...prev, assistantMode: nextMode }));
    if (nextMode === "no-ai") setAiPickerOpen(false);
    soundEngine.play("tick", muted);
    void setSetting("assistantMode", nextMode).then(() => {
      if (aiConfigVersionRef.current !== writeVersion) return;
      void broadcastSettings({ assistantMode: nextMode });
    });
  };

  const handleSelectAiProvider = (provider: AiProviderId, model?: string) => {
    const nextModel = model ?? AI_PROVIDER_PRESETS[provider].defaultModel;
    const writeVersion = ++aiConfigVersionRef.current;
    const modeChanged = assistantMode !== "cloud-ai";
    const nextKey = aiConfig.apiKeys?.[provider] ?? (aiConfig.provider === provider ? aiConfig.apiKey : "");
    setAiConfig((prev) => ({
      ...prev,
      provider,
      model: nextModel,
      apiKey: prev.apiKeys?.[provider] ?? (prev.provider === provider ? prev.apiKey : ""),
      assistantMode: "cloud-ai",
    }));
    if (modeChanged) {
      setAssistantMode("cloud-ai");
    }
    soundEngine.play("tick", muted);
    // Persiste no SQLite ANTES de emitir broadcastSettings para evitar sobrescrita por leitura atrasada
    void saveAiConfig({
      provider,
      model: nextModel,
      apiKey: nextKey,
      assistantMode: "cloud-ai",
    }).then(() => {
      if (aiConfigVersionRef.current !== writeVersion) return;
      void broadcastSettings(
        modeChanged ? { assistantMode: "cloud-ai", aiConfigUpdated: true } : { aiConfigUpdated: true }
      );
    });
  };

  const handleCycleThinkingLevel = () => {
    const idx = THINKING_LEVEL_ORDER.indexOf(aiConfig.thinkingLevel);
    const nextLevel = THINKING_LEVEL_ORDER[(idx + 1) % THINKING_LEVEL_ORDER.length];
    const writeVersion = ++aiConfigVersionRef.current;
    setAiConfig((prev) => ({ ...prev, thinkingLevel: nextLevel }));
    soundEngine.play("tick", muted);
    void saveAiConfig({ thinkingLevel: nextLevel }).then(() => {
      if (aiConfigVersionRef.current !== writeVersion) return;
      void broadcastSettings({ aiConfigUpdated: true });
    });
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (nextMuted) voiceEngine.stopSpeaking();
    void setSetting("muted", String(nextMuted));
    void broadcastSettings({ muted: nextMuted });
    if (!nextMuted) soundEngine.play("tick", false);
  };

  const handleSpotifyControl = (action: "play" | "pause" | "toggle" | "next" | "previous") => {
    soundEngine.play("tick", muted);
    void runSpotifyControl(action).catch((err) => {
      const msg = err instanceof Error ? err.message : "Erro ao controlar Spotify.";
      showTransientError(msg);
    });
  };

  const handleSpotifyLike = () => {
    soundEngine.play("tick", muted);
    void toggleSpotifyLike().catch((err) => {
      const msg = err instanceof Error ? err.message : "Erro ao curtir música.";
      showTransientError(msg);
    });
  };

  const handleSpotifySeek = (positionMs: number) => {
    void seekSpotify(positionMs).catch((err) => {
      const msg = err instanceof Error ? err.message : "Não foi possível alterar o ponto da música.";
      showTransientError(msg);
    });
  };

  const handleSpotifyVolume = (volumePercent: number) => {
    void setSpotifyVolume(volumePercent).catch((err) => {
      const msg = err instanceof Error ? err.message : "Não foi possível ajustar o volume do Spotify.";
      showTransientError(msg);
    });
  };

  const handleSpotifyMute = () => {
    soundEngine.play("tick", muted);
    void toggleSpotifyMute().catch((err) => {
      const msg = err instanceof Error ? err.message : "Não foi possível alternar mudo no Spotify.";
      showTransientError(msg);
    });
  };

  const handleInputChange = (value: string) => {
    setCommandText(value);
    if (value.trim().length > 0) {
      if (mascotState !== "typing") {
        setMascotState("typing", null);
      }
      if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = window.setTimeout(() => {
        if (useAssistantStore.getState().mascotState === "typing") {
          setMascotState("idle", null);
        }
      }, 1150);
    } else if (mascotState === "typing") {
      setMascotState("idle", null);
    }
  };

  const executePrompt = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || queryBusy) return;

    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    if (responseTimeoutRef.current) window.clearTimeout(responseTimeoutRef.current);

    setCommandText("");
    setQueryBusy(true);
    setLastReply(null);
    soundEngine.play("send", muted);
    setMascotState("thinking", `Analisando: "${text}"`);

    try {
      const effectiveConfig: AiConfig = {
        ...aiConfig,
        assistantMode,
      };
      const result = await runAssistantQuery(text, effectiveConfig, (phase, message) => {
        setMascotState(phase, message ?? null);
      });

      if (result.actionTab) {
        setMascotState("celebrating", result.reply);
        void launchHub(result.actionTab);
        return;
      }

      setLastReply({ text: result.reply, tools: result.executedTools });
      setMascotState("celebrating", result.reply);
      soundEngine.play("success", muted);

      if (effectiveConfig.voiceOutputEnabled && !useAssistantStore.getState().muted) {
        voiceEngine.speak(result.reply, false);
      }

      responseTimeoutRef.current = window.setTimeout(() => {
        if (useAssistantStore.getState().mascotState === "celebrating") {
          setMascotState("idle");
        }
      }, 2800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao processar solicitação.";
      showTransientError(msg);
    } finally {
      setQueryBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executePrompt(commandText);
  };

  const handleMicToggle = () => {
    if (mascotState === "listening") {
      if (voiceEngine.isRecording()) {
        // Encerra captura atual e transcreve imediatamente o que foi falado
        voiceEngine.finishCaptureAndTranscribe();
        setMascotState("thinking", "Transcrevendo sua voz...");
        soundEngine.play("tick", muted);
      } else {
        voiceEngine.stopListening(true);
        setMascotState("idle", null);
        soundEngine.play("close", muted);
      }
      return;
    }

    setMascotState("listening", "Ouvindo... fale seu comando agora.");
    soundEngine.play("open", muted);

    if (!isSpeechInputSupported()) {
      setMascotState("listening", "Ouvindo (microfone indisponível neste ambiente de prévia).");
      return;
    }

    voiceEngine.startListening({
      aiConfig: {
        ...aiConfig,
        assistantMode,
      },
      onStatus: (status) => {
        const curr = useAssistantStore.getState().mascotState;
        if (curr === "listening" || curr === "thinking") {
          setMascotState(
            status.toLowerCase().includes("transcrev") || status.toLowerCase().includes("preparando")
              ? "thinking"
              : "listening",
            status
          );
        }
      },
      onFinal: (finalText) => {
        setCommandText(finalText);
        void executePrompt(finalText);
      },
      onEnd: () => {
        const curr = useAssistantStore.getState().mascotState;
        if (curr === "listening" || curr === "thinking") {
          setMascotState("idle", null);
        }
      },
      onError: (errMsg) => {
        showTransientError(errMsg);
      },
    });
  };

  const showSurfaceHighlight =
    isExpanded ||
    isIntroPlaying ||
    isHubReturning ||
    isHovered ||
    hasActiveAlert ||
    mascotState === "listening" ||
    mascotState === "alert";

  const showStatusBadge = IMPORTANT_BADGE_STATES.has(mascotState);
  const compactStatusLabel =
    mascotState === "alert" && !hasActiveAlert ? "Aviso" : meta.shortLabel;
  const expandedStatusLabel =
    mascotState === "alert" && !hasActiveAlert ? "Aviso" : meta.label;

  const activePowerMeta = getPowerSourceMeta(aiConfig.provider);
  // Cor de iluminação ambiente sincronizada com o que a Sexta-Feira está fazendo (ou sua fonte de poder ativa)
  const ambientGlow = pendingAiPermission
    ? { hex: "#F59E0B", rimHex: "#FDE68A", rgb: "245, 158, 11" }
    : expandedView === "whatsapp" && isExpanded
      ? { hex: "#25D366", rimHex: "#BBF7D0", rgb: "37, 211, 102" }
      : mascotState !== "idle"
        ? { hex: meta.hex, rimHex: meta.rimHex, rgb: meta.rgb }
        : assistantMode === "cloud-ai"
          ? { hex: activePowerMeta.hex, rimHex: activePowerMeta.rimHex, rgb: activePowerMeta.rgb }
          : { hex: meta.hex, rimHex: meta.rimHex, rgb: meta.rgb };

  const notchBgHex = "#040406";
  const notchBorderColor = "transparent";

  return (
    <div
      data-testid="island-top-dock"
      className="flex w-full justify-center px-4 pt-0 pb-12"
    >
      <div
        className="relative flex items-start"
        style={
          {
            "--notch-bg": notchBgHex,
            "--notch-border": notchBorderColor,
          } as React.CSSProperties
        }
      >
        {/* Curva côncava esquerda integrando o notch à borda superior da tela */}
        <motion.svg
          layout={!isIntroPlaying && !isHubOpen ? "position" : false}
          transition={ISLAND_SPRING}
          data-testid="island-notch-ear-left"
          aria-hidden="true"
          viewBox="0 0 15 15"
          className="pointer-events-none relative z-20 -mr-[1px] h-[15px] w-[15px] shrink-0"
        >
          <path
            d="M 0 0 L 15 0 L 15 15 L 14.5 15 A 14.5 14.5 0 0 0 0 0.5 Z"
            style={{
              fill: "var(--notch-bg)",
              transition: "fill 200ms var(--ease-out)",
            }}
          />
          <path
            d="M 14.5 15 A 14.5 14.5 0 0 0 0 0.5"
            fill="none"
            strokeWidth={1}
            style={{
              stroke: "var(--notch-border)",
              transition: "stroke 200ms var(--ease-out)",
            }}
          />
        </motion.svg>

        <motion.div
          ref={containerRef}
          layout={!isIntroPlaying && !isHubOpen}
          transition={ISLAND_SPRING}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => {
            setIsHovered(false);
          }}
          onClick={!isExpanded ? handleOpen : undefined}
          role={!isExpanded ? "button" : "region"}
          tabIndex={!isExpanded ? 0 : undefined}
          aria-label={isExpanded ? "Ilha Dinâmica Sexta-Feira" : "Expandir Ilha Dinâmica Sexta-Feira"}
          data-surface={isMusicExpandedMode ? "music-black" : showSurfaceHighlight ? "highlighted" : "resting"}
          data-expanded-view={
            isExpanded
              ? isMusicExpandedMode
                ? "music"
                : expandedView === "home"
                  ? "home"
                  : expandedView === "whatsapp"
                    ? "whatsapp"
                    : expandedView === "briefing"
                      ? "briefing"
                      : "chat"
              : "compact"
          }
          data-docked="top-notch"
          onKeyDown={
            !isExpanded
              ? (e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleOpen();
                  }
                }
              : undefined
          }
          className={`relative overflow-hidden border-0 border-t-0 bg-[#040406] text-[#F4F4F8] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
            isExpanded
              ? isMusicExpandedMode
                ? showLyrics
                  ? "flex max-h-[556px] w-[576px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-4"
                  : "flex max-h-[556px] w-[520px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-4"
                : "flex max-h-[556px] w-[576px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-3.5"
              : isIntroPlaying
                ? "h-[120px] w-[420px] cursor-pointer rounded-t-none rounded-b-[28px] p-0"
                : isHubReturning
                  ? "h-[82px] w-[388px] cursor-pointer rounded-t-none rounded-b-[26px] px-5 py-3"
                  : hasActiveAlert
                    ? "h-[48px] w-[332px] cursor-pointer rounded-t-none rounded-b-[22px] px-3"
                    : hasActiveTimer
                      ? "h-[48px] w-[310px] cursor-pointer rounded-t-none rounded-b-[22px] px-3"
                      : showAppleCompactMusic
                        ? "h-[48px] w-[236px] cursor-pointer rounded-t-none rounded-b-[22px] px-3"
                        : "h-[48px] w-[264px] cursor-pointer rounded-t-none rounded-b-[22px] px-3"
          }`}
          style={{
            boxShadow: isIntroPlaying
              ? "0 12px 28px -8px rgba(0, 0, 0, 0.72)"
              : isMusicExpandedMode
                ? "0 14px 32px -10px rgba(0, 0, 0, 0.85)"
                : showSurfaceHighlight
                  ? `0 14px 32px -10px rgba(0, 0, 0, 0.82), 0 6px 20px -8px rgba(${ambientGlow.rgb}, ${
                      mascotState === "focus" ? 0.14 : 0.24
                    })`
                  : "0 10px 24px -8px rgba(0, 0, 0, 0.68)",
          }}
        >
          {/* Reflexo inferior difuso e suave (sem linha rígida) — oculto no repouso, intro e modo música P&B */}
          <div
            className="pointer-events-none absolute inset-x-12 bottom-0 h-[1.5px]"
            style={{
              opacity: showSurfaceHighlight && !isIntroPlaying && !isMusicExpandedMode ? 0.52 : 0,
              background: `linear-gradient(90deg, transparent, ${ambientGlow.hex}, transparent)`,
              transition: "opacity 220ms var(--ease-out), background 240ms var(--ease-out)",
            }}
          />

        {/* Halo interno difuso sobre o fundo — oculto na intro e no modo música preto puro */}
        <div
          className="pointer-events-none absolute -top-10 left-6 h-24 w-44 rounded-full blur-2xl"
          style={{
            opacity: showSurfaceHighlight && !isIntroPlaying && !isMusicExpandedMode ? 0.85 : 0,
            background: `rgba(${ambientGlow.rgb}, ${mascotState === "focus" ? 0.12 : 0.2})`,
            transition: "opacity 240ms var(--ease-out), background 260ms var(--ease-out)",
          }}
        />

        {!isExpanded && isIntroPlaying ? (
          /* ================= ANIMAÇÃO DE INICIALIZAÇÃO CONTÍNUA (CANVAS 2D + GSAP) ================= */
          <IslandIntroStage pillRef={containerRef} onComplete={handleIntroComplete} />
        ) : (
        <AnimatePresence mode="popLayout" initial={false}>
          {!isExpanded && isHubReturning ? (
            /* ================= RETORNO FLUIDO DO HUB PARA A ILHA ================= */
            <motion.div
              key="hub-returning"
              data-testid="island-hub-returning"
              initial={{ opacity: 0.7, scale: 1.05 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.24 }}
              className="relative z-10 flex h-full w-full items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <MascotRenderer state="idle" size={42} />
                <span className="text-[13px] font-semibold tracking-[-0.015em] text-[#F4F4F8]">
                  Sexta-Feira
                </span>
              </div>
              <MiniMascotSquad state="idle" variant="compact" />
            </motion.div>
          ) : !isExpanded ? (
            /* ================= MODO COMPACTO (PÍLULA) ================= */
            <motion.div
              key="compact"
              initial={skipNextCompactEnterRef.current ? false : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              onAnimationComplete={() => {
                skipNextCompactEnterRef.current = false;
              }}
              className="relative z-10 flex h-full w-full items-center justify-between gap-2"
            >
              {showAppleCompactMusic ? (
                /* Modo repouso estilo Apple Dynamic Island: capa da musica à esquerda + ondas ao vivo à direita */
                <div
                  data-testid="island-compact-spotify"
                  aria-label={`Tocando agora: ${spotifyPlayback.title}${spotifyPlayback.artist ? ` — ${spotifyPlayback.artist}` : ""}`}
                  title={`${spotifyPlayback.title}${spotifyPlayback.artist ? ` — ${spotifyPlayback.artist}` : ""}`}
                  className="flex h-full w-full items-center justify-between gap-3 px-0.5"
                >
                  <div className="h-[30px] w-[30px] shrink-0 overflow-hidden rounded-[8px] bg-[#142018] shadow-sm ring-1 ring-white/15">
                    {spotifyPlayback.artworkUrl ? (
                      <img
                        src={spotifyPlayback.artworkUrl}
                        alt={`Capa de ${spotifyPlayback.title}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#148A3E] text-white">
                        <SpotifyIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>

                  <SpotifyWaveform
                    isPlaying={spotifyPlayback.isPlaying}
                    peak={spotifyAudioPeak}
                    className="pr-1"
                  />
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <div className="relative">
                      <MascotRenderer
                        state={mascotState}
                        size={36}
                        trackPointer={isHovered}
                        musicVibing={isSpotifyPlayingCompact}
                      />
                    </div>

                    <div className="flex flex-col justify-center leading-tight">
                      <span className="text-[12.5px] font-medium tracking-[-0.015em] text-[#F4F4F8]">
                        Sexta-Feira
                      </span>
                      {showStatusBadge && (
                        <span
                          data-testid="island-compact-status"
                          className="text-[10.5px] font-medium"
                          style={{ color: meta.rimHex }}
                        >
                          {compactStatusLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Indicador compacto de lembrete Âmbar, timer ao vivo OU os 4 mini-mascotes orquestrados */}
                  <div className="flex items-center gap-2">
                    {activeAlert ? (
                      <div
                        data-testid="island-compact-alert"
                        className="inline-flex max-w-[148px] items-center gap-1.5 rounded-full border border-amber-400/55 bg-amber-500/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
                      >
                        <BellRing className="h-3 w-3 shrink-0 animate-pulse text-amber-300" />
                        <span className="truncate">{activeAlert.title}</span>
                      </div>
                    ) : hasActiveTimer ? (
                      <div
                        data-testid="island-compact-timer"
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${
                          workoutTimer.status === "finished"
                            ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                            : workoutTimer.mode === "rest"
                              ? "border-emerald-400/45 bg-emerald-500/18 text-emerald-200"
                              : "border-violet-400/45 bg-violet-500/18 text-violet-200"
                        }`}
                      >
                        <Timer className="h-3 w-3 shrink-0" />
                        <span className="tabular-nums">
                          {workoutTimer.status === "finished"
                            ? "Pronto!"
                            : formatDurationClock(timerSeconds)}
                        </span>
                      </div>
                    ) : (
                      <MiniMascotSquad state={mascotState} variant="compact" />
                    )}
                  </div>
                </>
              )}
            </motion.div>
          ) : isMusicExpandedMode ? (
            /* ================= MODO MÚSICA IMERSIVO (FUNDO PRETO + CONTROLES BRANCOS + LETRAS) ================= */
            <motion.div
              key="expanded-music"
              data-testid="island-music-view"
              initial={{ opacity: 0, scale: 0.97, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex min-h-0 flex-col gap-2.5"
            >
              {/* Cabeçalho discreto monocromático com atalhos para Casinha, Chat e Hub */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleQuickTab("spotify")}
                  title="Abrir Spotify no Hub"
                  aria-label="Abrir Spotify no Hub"
                  className="inline-flex items-center gap-1.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium text-white/75 transition-colors hover:bg-white/[0.08] hover:text-white active:scale-95"
                >
                  <SpotifyIcon className="h-3.5 w-3.5 text-white" />
                  <span>Spotify</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchView("home")}
                    title="Central de IA (Início)"
                    aria-label="Central de IA (Início)"
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-white/80 transition-colors hover:bg-white/[0.16] hover:text-white active:scale-95"
                  >
                    <SolidHomeIcon className="h-3.5 w-3.5" />
                  </button>

                  <LiquidGlassButton
                    variant="clear"
                    onClick={() => handleSwitchView("chat")}
                    title="Voltar para o chat da Sexta-Feira"
                    aria-label="Voltar para o chat da Sexta-Feira"
                    className="inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[11px] font-medium"
                  >
                    <SolidChatIcon className="h-3 w-3" />
                    <span>Chat</span>
                  </LiquidGlassButton>
                </div>
              </div>

              <Suspense fallback={null}>
                <IslandSpotifyMiniPlayer
                  playback={spotifyPlayback}
                  audioPeak={spotifyAudioPeak}
                  connected={spotifyAuth.connected}
                  busy={spotifyBusy}
                  showLyrics={showLyrics}
                  onToggleLyrics={() => {
                    setShowLyrics((prev) => !prev);
                    soundEngine.play("tick", muted);
                  }}
                  onControl={handleSpotifyControl}
                  onSeek={handleSpotifySeek}
                  onVolumeChange={handleSpotifyVolume}
                  onToggleMute={handleSpotifyMute}
                  onToggleLike={handleSpotifyLike}
                  onOpenSpotifyTab={() => handleQuickTab("spotify")}
                />
              </Suspense>
            </motion.div>
          ) : (
            /* ================= MODO EXPANDIDO (COMANDOS + CONTROLES) ================= */
            <motion.div
              key="expanded"
              initial={{ opacity: 0, scale: 0.97, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -4 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 flex min-h-0 flex-col gap-2.5"
            >
              {/* Barra superior soft sem bordas: Visões Internas (Casinha + Chat) | Módulos Rápidos | Hub + Som */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {/* Navegação interna flutuante sem bordas com ícones preenchidos */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleSwitchView("home")}
                      aria-pressed={expandedView === "home"}
                      title="Central de IA (Início)"
                      aria-label="Central de IA (Início)"
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                        expandedView === "home"
                          ? "bg-white/[0.16] text-white"
                          : "text-white/55 hover:bg-white/[0.09] hover:text-white"
                      }`}
                    >
                      <SolidHomeIcon className="h-[17px] w-[17px]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchView("chat")}
                      aria-pressed={expandedView === "chat"}
                      title="Chat da Sexta-Feira"
                      aria-label="Chat da Sexta-Feira"
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                        expandedView === "chat"
                          ? "bg-white/[0.16] text-white"
                          : "text-white/55 hover:bg-white/[0.09] hover:text-white"
                      }`}
                    >
                      <SolidChatIcon className="h-[16px] w-[16px]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchView("briefing")}
                      aria-pressed={expandedView === "briefing"}
                      title="Resumo do Dia"
                      aria-label="Resumo do Dia"
                      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                        expandedView === "briefing"
                          ? "bg-amber-400/20 text-amber-200"
                          : "text-white/55 hover:bg-white/[0.09] hover:text-amber-200"
                      }`}
                    >
                      <Sunrise className="h-[16px] w-[16px]" />
                    </button>
                  </div>

                  <span className="mx-0.5 h-3.5 w-px bg-white/[0.1]" aria-hidden="true" />

                  {/* Atalhos rápidos dos módulos */}
                  <div className="flex items-center gap-0.5">
                    {[
                      { id: "treinos" as HubTabId, icon: Dumbbell, label: "Treinos" },
                      { id: "agenda" as HubTabId, icon: SolidCalendarIcon, label: "Agenda" },
                      { id: "financeiro" as HubTabId, icon: TrendingUp, label: "Financeiro" },
                      { id: "spotify" as HubTabId, icon: SpotifyIcon, label: "Spotify" },
                      { id: "whatsapp" as HubTabId, icon: WhatsAppIcon, label: "WhatsApp" },
                      { id: "email" as HubTabId, icon: Mail, label: "E-mail" },
                    ].map(({ id, icon: Icon, label }) => {
                      const isSpotifyLive = id === "spotify" && isSpotifyPlayingCompact;
                      const opensMusicView = id === "spotify" && hasActiveSpotify;
                      const isWhatsAppTab = id === "whatsapp";
                      const isWhatsAppActive = isWhatsAppTab && expandedView === "whatsapp";
                      const isEmailTab = id === "email";
                      const isEmailActive = isEmailTab && expandedView === "email";
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (opensMusicView) {
                              handleSwitchView("music");
                            } else if (isWhatsAppTab) {
                              handleSwitchView("whatsapp");
                            } else if (isEmailTab) {
                              handleSwitchView("email");
                            } else {
                              handleQuickTab(id);
                            }
                          }}
                          aria-pressed={
                            isWhatsAppTab
                              ? isWhatsAppActive
                              : isEmailTab
                                ? isEmailActive
                                : undefined
                          }
                          title={
                            opensMusicView
                              ? "Abrir player do Spotify na Ilha"
                              : isWhatsAppTab
                                ? "WhatsApp na Ilha"
                                : isEmailTab
                                  ? emailUnreadCount > 0
                                    ? `E-mail na Ilha (${emailUnreadCount} não lidos)`
                                    : "E-mail na Ilha"
                                  : `Abrir ${label} no Hub`
                          }
                          aria-label={
                            opensMusicView
                              ? "Abrir player do Spotify na Ilha"
                              : isWhatsAppTab
                                ? "WhatsApp na Ilha"
                                : isEmailTab
                                  ? "E-mail na Ilha"
                                  : `Abrir ${label} no Hub`
                          }
                          className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 ${
                            isWhatsAppActive
                              ? "bg-[#25D366]/22 text-[#25D366]"
                              : isEmailActive
                                ? "bg-sky-400/22 text-sky-300"
                                : isSpotifyLive
                                  ? "bg-white/[0.14] text-white hover:bg-white/[0.2]"
                                  : "text-white/55 hover:bg-white/[0.09] hover:text-white"
                          }`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={2.05} />
                          {isSpotifyLive && (
                            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                          {isWhatsAppTab && hasUnreadWhatsApp && (
                            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#25D366]" />
                          )}
                          {isEmailTab && emailUnreadCount > 0 && (
                            <span
                              data-testid="island-email-unread-badge"
                              className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-sky-400 px-1 text-[9px] font-bold tabular-nums text-[#09090D]"
                            >
                              {emailUnreadCount > 9 ? "9+" : emailUnreadCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Botão Liquid Glass para a página inicial do Hub */}
                  <LiquidGlassButton
                    variant="accent"
                    accentRgb={ambientGlow.rgb}
                    onClick={handleOpenHub}
                    title="Abrir página inicial do Hub"
                    aria-label="Abrir página inicial do Hub"
                    className="inline-flex h-7 items-center gap-1.5 rounded-full px-3.5 text-[11px] font-medium"
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Hub</span>
                  </LiquidGlassButton>

                  {/* Botao de som / mudo */}
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    title={muted ? "Ativar efeitos sonoros" : "Silenciar efeitos sonoros"}
                    aria-label={muted ? "Ativar efeitos sonoros" : "Silenciar efeitos sonoros"}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-white/60 transition-colors duration-150 hover:bg-white/[0.09] hover:text-white active:scale-95"
                  >
                    {muted ? (
                      <SolidVolumeMutedIcon className="h-4 w-4 text-white/35" />
                    ) : (
                      <SolidVolumeIcon className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Banner animado de alerta da Agenda (soft sem borda, luz Âmbar) */}
              {activeAlert && (
                <motion.div
                  data-testid="island-agenda-alert"
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-amber-500/14 px-3.5 py-2.5"
                  style={{
                    backgroundImage:
                      "radial-gradient(ellipse 80% 120% at 15% 50%, rgba(245, 158, 11, 0.24) 0%, transparent 72%)",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
                      <BellRing className="h-4 w-4 animate-pulse" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: activeAlert.color }}
                        />
                        <p className="truncate text-[12.5px] font-semibold text-[#FFF7E6]">
                          {activeAlert.title}
                        </p>
                      </div>
                      <p className="tabular-nums text-[10.5px] text-amber-200/85">
                        {activeAlert.minutesUntilStart <= 0
                          ? `Começando agora (${formatTimeHHMM(new Date(activeAlert.startAt))})`
                          : `Em ${activeAlert.minutesUntilStart} min · ${formatTimeHHMM(new Date(activeAlert.startAt))}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpenAlertInAgenda}
                      aria-label="Ver lembrete na Agenda"
                      className="rounded-full bg-amber-400 px-3 py-1 text-[11px] font-semibold text-[#140F04] transition-opacity hover:opacity-90 active:scale-95"
                    >
                      Ver Agenda
                    </button>
                    <button
                      type="button"
                      onClick={handleDismissAlert}
                      aria-label="Dispensar lembrete"
                      className="rounded-full bg-white/[0.1] px-2.5 py-1 text-[11px] font-medium text-amber-100 hover:bg-white/[0.16] active:scale-95"
                    >
                      Dispensar
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Barra de Timer de Descanso / Cronometro de Treino ao vivo (soft sem borda) */}
              {hasActiveTimer && (
                <div
                  data-testid="island-expanded-timer"
                  className={`flex flex-col gap-2 rounded-2xl px-3.5 py-2.5 ${
                    workoutTimer.status === "finished"
                      ? "bg-amber-500/14"
                      : workoutTimer.mode === "rest"
                        ? "bg-emerald-500/12"
                        : "bg-violet-500/12"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Timer
                        className={`h-4 w-4 shrink-0 ${
                          workoutTimer.status === "finished"
                            ? "text-amber-300"
                            : workoutTimer.mode === "rest"
                              ? "text-emerald-300"
                              : "text-violet-300"
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-semibold text-[#F4F4F8]">
                          {workoutTimer.label}
                        </p>
                        <p className="text-[10px] text-[#9898AD]">
                          {workoutTimer.mode === "rest"
                            ? workoutTimer.status === "finished"
                              ? "Descanso finalizado — próxima série!"
                              : workoutTimer.status === "paused"
                                ? "Descanso pausado"
                                : "Descanso em andamento"
                            : workoutTimer.status === "paused"
                              ? "Cronômetro pausado"
                              : "Cronômetro de treino"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="tabular-nums mr-1 text-[16px] font-bold text-[#F4F4F8]">
                        {formatDurationClock(timerSeconds)}
                      </span>

                      {workoutTimer.status === "running" ? (
                        <button
                          type="button"
                          onClick={() => {
                            pauseTimer();
                            soundEngine.play("tick", muted);
                          }}
                          aria-label="Pausar timer de treino"
                          title="Pausar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-[#F4F4F8] hover:bg-white/[0.12] active:scale-95"
                        >
                          <Pause className="h-3.5 w-3.5" />
                        </button>
                      ) : workoutTimer.status === "paused" ? (
                        <button
                          type="button"
                          onClick={() => {
                            resumeTimer();
                            soundEngine.play("tick", muted);
                          }}
                          aria-label="Retomar timer de treino"
                          title="Retomar"
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-[#06130E] hover:opacity-90 active:scale-95"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                      ) : null}

                      {workoutTimer.mode === "rest" && (
                        <button
                          type="button"
                          onClick={() => {
                            addRestSeconds(15);
                            soundEngine.play("tick", muted);
                          }}
                          aria-label="Adicionar 15 segundos ao descanso"
                          className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-white/12 bg-white/[0.06] px-2 text-[10.5px] font-medium text-[#E4E4F0] hover:bg-white/[0.12] active:scale-95"
                        >
                          <Plus className="h-3 w-3" />
                          <span>15s</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          resetTimer();
                          soundEngine.play("close", muted);
                        }}
                        aria-label="Encerrar timer de treino"
                        title="Encerrar timer"
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-[#B8B8CC] hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200 active:scale-95"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {workoutTimer.mode === "rest" && (
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
                        style={{ width: `${Math.round(timerProgress * 100)}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Conteúdo principal alternável entre Visão Casinha (Central de IA) e Visão Chat */}
              <AnimatePresence mode="wait" initial={false}>
                {authStatus === "unauthenticated" ? (
                  <div
                    data-testid="island-auth-locked"
                    className="flex items-center gap-4 rounded-2xl bg-[#212129] px-4 py-4"
                  >
                    <MascotRenderer state="waving" size={58} interactive trackPointer />
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-semibold text-[#F4F4F8]">
                        Faça login na Sexta-Feira
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-white/60">
                        Login feito apenas 1 vez — você permanecerá conectado até clicar em Sair.
                      </p>
                      <div className="mt-2.5">
                        <LiquidGlassButton
                          variant="accent"
                          accentRgb="139, 92, 246"
                          onClick={handleOpenHub}
                          className="inline-flex h-8 items-center rounded-full px-4 text-[12px] font-semibold"
                        >
                          Entrar ou Criar conta
                        </LiquidGlassButton>
                      </div>
                    </div>
                  </div>
                ) : expandedView === "home" ? (
                  <IslandAiHomeView
                    mascotState={mascotState}
                    assistantMode={assistantMode}
                    aiConfig={aiConfig}
                    isSpotifyPlaying={isSpotifyPlayingCompact}
                    isExpandedPanel={isHomeExpanded}
                    isRunning={aiIsRunning}
                    steps={aiSteps}
                    alwaysAllowedTools={aiAlwaysAllowedTools}
                    pendingPermission={pendingAiPermission}
                    statusHint={statusMessage || meta.hint}
                    onToggleExpandPanel={() => {
                      setIsHomeExpanded((prev) => !prev);
                      soundEngine.play("tick", muted);
                    }}
                    onSelectPowerSource={(provider) => handleSelectAiProvider(provider)}
                    onResolvePermission={handleResolveAiPermission}
                    onRevokeAlwaysTool={(tool) => {
                      void revokeAiAlwaysTool(tool);
                      soundEngine.play("tick", muted);
                    }}
                  />
                ) : expandedView === "whatsapp" ? (
                  <Suspense fallback={null}>
                    <IslandWhatsAppView
                      mascotState={mascotState}
                      isSpotifyPlaying={isSpotifyPlayingCompact}
                      config={whatsappConfig}
                      gowaStatus={whatsappGowaStatus}
                      chats={whatsappChats}
                      contacts={whatsappContacts}
                      remoteContacts={whatsappRemoteContacts}
                      activeThreadMessages={whatsappActiveThreadMessages}
                      loadingThread={whatsappLoadingThread}
                      syncingGowa={whatsappSyncingGowa}
                      sending={whatsappSending}
                      feedback={whatsappFeedback}
                      errorMessage={whatsappError}
                      onSyncGowa={() => {
                        soundEngine.play("tick", muted);
                        void syncWhatsAppGowa(false);
                      }}
                      onOpenThread={(target) => {
                        soundEngine.play("tick", muted);
                        void openWhatsAppThread(target);
                      }}
                      onSend={async (recipient, msg, options) => {
                        await sendWhatsApp(recipient, msg, options);
                        soundEngine.play("success", muted);
                      }}
                      onOpenApp={(target) => {
                        soundEngine.play("open", muted);
                        void openWhatsAppApp(target).catch((err) => {
                          const msg = err instanceof Error ? err.message : "Erro ao abrir WhatsApp.";
                          showTransientError(msg);
                        });
                      }}
                      onOpenHubWhatsApp={() => handleQuickTab("whatsapp")}
                    />
                  </Suspense>
                ) : expandedView === "email" ? (
                  <Suspense fallback={null}>
                    <IslandEmailView
                      mascotState={mascotState}
                      isSpotifyPlaying={isSpotifyPlayingCompact}
                      account={emailAccounts[0] ?? null}
                      messages={emailMessages}
                      syncing={emailSyncing}
                      onSync={() => {
                        soundEngine.play("tick", muted);
                        void syncEmail().catch((err) => {
                          const msg = err instanceof Error ? err.message : "Erro ao sincronizar e-mails.";
                          showTransientError(msg);
                        });
                      }}
                      onMarkRead={async (msg, read) => {
                        await markEmailRead(msg, read);
                        soundEngine.play("tick", muted);
                      }}
                      onOpenHubEmail={() => handleQuickTab("email")}
                    />
                  </Suspense>
                ) : expandedView === "briefing" ? (
                  <Suspense fallback={null}>
                    <IslandMorningBriefingView
                      key="view-briefing"
                      stage={briefingStage}
                      snapshot={briefingSnapshot}
                      loading={briefingLoading}
                      speaking={briefingSpeaking}
                      aiSummary={briefingAiSummary}
                      aiRefining={briefingAiRefining}
                      assistantMode={assistantMode}
                      canRefineWithAi={assistantMode === "cloud-ai" && Boolean(aiConfig.apiKey.trim())}
                      onAccept={handleAcceptBriefing}
                      onDecline={handleClose}
                      onRefresh={() => void loadMorningBriefing(false)}
                      onToggleSpeak={handleToggleBriefingSpeak}
                      onRefineWithAi={() => void handleRefineBriefingWithAi()}
                      onOpenHubTab={(tab) => handleQuickTab(tab)}
                      onOpenWhatsAppView={() => handleSwitchView("whatsapp")}
                      onOpenEmailView={() => handleSwitchView("email")}
                      onOpenChatView={() => handleSwitchView("chat")}
                    />
                  </Suspense>
                ) : (
                  <motion.div
                    key="view-chat"
                    data-testid="island-chat-view"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16 }}
                    className="flex min-h-0 flex-col gap-2.5"
                  >
                    {/* Area central soft sem bordas com superfície cinza mais visível + iluminação ambiente */}
                    <div
                      data-testid="island-chat-surface"
                      className="flex items-start gap-3.5 rounded-2xl bg-[#212129] px-4 py-3.5 transition-[background-image] duration-300"
                      style={{
                        backgroundImage: `radial-gradient(ellipse 85% 120% at 15% 48%, rgba(${ambientGlow.rgb}, ${
                          mascotState === "focus" ? 0.12 : 0.22
                        }) 0%, rgba(${ambientGlow.rgb}, 0.06) 50%, transparent 78%)`,
                      }}
                    >
                      <div className="pt-0.5">
                        <MascotRenderer
                          state={mascotState}
                          size={68}
                          interactive
                          trackPointer
                          musicVibing={isSpotifyPlayingCompact}
                          accentOverride={ambientGlow}
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold tracking-[-0.02em] text-white">
                              Sexta-Feira
                            </span>
                            {showStatusBadge && (
                              <span
                                data-testid="island-expanded-status-badge"
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium"
                                style={{
                                  backgroundColor: `rgba(${ambientGlow.rgb}, 0.2)`,
                                  color: ambientGlow.rimHex,
                                }}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: ambientGlow.hex }}
                                />
                                {expandedStatusLabel}
                              </span>
                            )}
                          </div>
                          <span
                            className="tabular-nums text-[10.5px] text-white/40"
                            title={`Chamar Sexta-Feira à frente: ${shortcutLabel}`}
                          >
                            {shortcutLabel}
                          </span>
                        </div>

                        {/* Caixa de entrada de comando soft sem borda dura */}
                        <form
                          onSubmit={handleSubmit}
                          className="flex items-center gap-1.5 rounded-xl bg-[#0A0A0F]/80 px-3 py-1.5 transition-colors focus-within:bg-[#08080C]"
                        >
                          <input
                            ref={inputRef}
                            type="text"
                            value={commandText}
                            onChange={(e) => handleInputChange(e.target.value)}
                            placeholder="Pergunte as horas, o clima ou peça algo..."
                            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white placeholder-white/45 outline-none"
                          />

                          <button
                            type="button"
                            onClick={handleMicToggle}
                            title="Comando de voz"
                            aria-label="Comando de voz"
                            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 ${
                              mascotState === "listening"
                                ? "bg-pink-500/25 text-pink-200"
                                : "text-white/60 hover:bg-white/[0.1] hover:text-white"
                            }`}
                          >
                            <SolidMicIcon className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="submit"
                            title="Enviar comando"
                            aria-label="Enviar comando"
                            disabled={!commandText.trim()}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#08080D] transition-opacity duration-150 hover:opacity-90 active:scale-95 disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.4} />
                          </button>
                        </form>

                        {/* Seletor de IA posicionado embaixo da caixa de chat */}
                        <IslandChatAiSelector
                          assistantMode={assistantMode}
                          aiConfig={aiConfig}
                          pickerOpen={aiPickerOpen}
                          statusHint={
                            lastReply && statusMessage === lastReply.text
                              ? meta.hint
                              : statusMessage || meta.hint
                          }
                          onToggleMode={handleToggleMode}
                          onTogglePicker={() => {
                            setAiPickerOpen((prev) => !prev);
                            soundEngine.play("tick", muted);
                          }}
                          onSelectProvider={handleSelectAiProvider}
                          onCycleThinkingLevel={handleCycleThinkingLevel}
                        />
                      </div>
                    </div>

                    {/* Cartao de resposta expandida soft sem bordas com iluminação ambiente */}
                    {lastReply && (
                      <div
                        data-testid="island-reply-card"
                        className={`flex min-h-0 flex-col gap-2 rounded-2xl px-4 py-3 text-[12px] leading-relaxed ${
                          lastReply.isError
                            ? "bg-amber-500/18 text-amber-100"
                            : "bg-[#212129] text-white/95"
                        }`}
                        style={{
                          backgroundImage: lastReply.isError
                            ? "radial-gradient(ellipse 80% 110% at 12% 30%, rgba(245, 158, 11, 0.2) 0%, transparent 72%)"
                            : `radial-gradient(ellipse 80% 110% at 12% 30%, rgba(${ambientGlow.rgb}, 0.14) 0%, transparent 72%)`,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            data-testid="island-reply-scroll"
                            className="island-scroll max-h-[168px] min-w-0 flex-1 overflow-y-auto pr-1"
                          >
                            <p className="whitespace-pre-line break-words">{lastReply.text}</p>
                            {/Chave de API|Configure sua chave/i.test(lastReply.text) && (
                              <button
                                type="button"
                                onClick={() => handleQuickTab("configuracoes")}
                                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-violet-500/25 px-3 py-1 text-[11px] font-semibold text-violet-100 transition-colors hover:bg-violet-500/38"
                              >
                                <span>Conectar IA (1 clique)</span>
                              </button>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => voiceEngine.speak(lastReply.text, muted)}
                              aria-label="Ouvir resposta"
                              title="Ouvir resposta"
                              className="flex h-6 w-6 items-center justify-center rounded-full text-white/60 hover:bg-white/[0.1] hover:text-white"
                            >
                              <SolidVolumeIcon className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLastReply(null);
                                clearTransientAlert();
                              }}
                              aria-label="Fechar resposta"
                              className="flex h-6 w-6 items-center justify-center rounded-full text-white/55 hover:bg-white/[0.1] hover:text-white"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        {lastReply.tools.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {lastReply.tools.map((tool, idx) => (
                              <span
                                key={`${tool}_${idx}`}
                                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/16 px-2.5 py-0.5 text-[10px] font-medium text-emerald-200"
                              >
                                <Wrench className="h-2.5 w-2.5" />
                                {tool}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        )}
        </motion.div>

        {/* Curva côncava direita integrando o notch à borda superior da tela */}
        <motion.svg
          layout={!isIntroPlaying && !isHubOpen ? "position" : false}
          transition={ISLAND_SPRING}
          data-testid="island-notch-ear-right"
          aria-hidden="true"
          viewBox="0 0 15 15"
          className="pointer-events-none relative z-20 -ml-[1px] h-[15px] w-[15px] shrink-0"
        >
          <path
            d="M 0 0 L 15 0 L 15 0.5 A 14.5 14.5 0 0 0 0.5 15 L 0 15 Z"
            style={{
              fill: "var(--notch-bg)",
              transition: "fill 200ms var(--ease-out)",
            }}
          />
          <path
            d="M 0.5 15 A 14.5 14.5 0 0 1 15 0.5"
            fill="none"
            strokeWidth={1}
            style={{
              stroke: "var(--notch-border)",
              transition: "stroke 200ms var(--ease-out)",
            }}
          />
        </motion.svg>
      </div>
    </div>
  );
}
