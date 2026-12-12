import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUp,
  BellRing,
  Calendar,
  Dumbbell,
  Home,
  Maximize2,
  MessageSquare,
  Mic,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  TrendingUp,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { MiniMascotSquad } from "@/components/mascot/MiniMascotSquad";
import { IslandChatAiSelector } from "@/components/island/IslandChatAiSelector";
import { IslandIntroStage } from "@/components/island/IslandIntroStage";
import { IslandSpotifyMiniPlayer } from "@/components/island/IslandSpotifyMiniPlayer";
import { SpotifyIcon } from "@/components/spotify/SpotifyIcon";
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
import { getSetting, setSetting } from "@/lib/database";
import { soundEngine } from "@/lib/soundEngine";
import {
  broadcastSettings,
  getActiveShortcut,
  onIslandBlur,
  onIslandHubReturned,
  onIslandShortcutToggle,
  onIslandSummon,
  onSettingsUpdated,
  openHubWindow,
  sendDesktopNotification,
  setIslandLayer,
  syncIslandHitbox,
  type HubTabId,
} from "@/lib/tauriBridge";
import { isSpeechInputSupported, voiceEngine } from "@/lib/voiceEngine";
import { formatDurationClock, type WorkoutTimerSnapshot } from "@/lib/workoutUtils";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import {
  MASCOT_STATE_META,
  type MascotState,
  useAssistantStore,
} from "@/stores/assistantStore";
import { useSpotifyStore } from "@/stores/spotifyStore";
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

  const meta = MASCOT_STATE_META[mascotState];
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const responseTimeoutRef = useRef<number | null>(null);
  const hubReturnTimeoutRef = useRef<number | null>(null);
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
  const [expandedView, setExpandedView] = useState<"home" | "chat" | "music">("chat");
  const [showLyrics, setShowLyrics] = useState(false);
  const [aiPickerOpen, setAiPickerOpen] = useState(false);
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
  const spotifyAuth = useSpotifyStore((s) => s.auth);
  const spotifyPlayback = useSpotifyStore((s) => s.playback);
  const spotifyAudioPeak = useSpotifyStore((s) => s.audioPeak);
  const spotifyBusy = useSpotifyStore((s) => s.actionBusy);
  const runSpotifyControl = useSpotifyStore((s) => s.runControl);
  const seekSpotify = useSpotifyStore((s) => s.seekTo);
  const setSpotifyVolume = useSpotifyStore((s) => s.setVolume);
  const toggleSpotifyMute = useSpotifyStore((s) => s.toggleMute);
  const toggleSpotifyLike = useSpotifyStore((s) => s.toggleLikeCurrent);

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
      void Promise.all([
        getSetting("muted", "false"),
        loadAiConfig(),
        getActiveShortcut(),
      ]).then(([savedMuted, loadedAi, activeShortcut]) => {
        setMuted(savedMuted === "true");
        setAssistantMode(loadedAi.assistantMode);
        setAiConfig(loadedAi);
        if (activeShortcut) setShortcutLabel(activeShortcut);
      });
    };

    hydrate();

    let unlisten: (() => void) | null = null;
    void onSettingsUpdated((payload) => {
      if (typeof payload.muted === "boolean") setMuted(payload.muted);
      if (payload.assistantMode) {
        setAssistantMode(payload.assistantMode);
        setAiConfig((prev) => ({ ...prev, assistantMode: payload.assistantMode! }));
      }
      if (payload.aiConfigUpdated) {
        void loadAiConfig().then((loadedAi) => {
          setAiConfig(loadedAi);
          setAssistantMode(loadedAi.assistantMode);
        });
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, [setAssistantMode, setMuted]);

  // Callback executado ao fim da coreografia contínua de abertura (IslandIntroStage)
  const handleIntroComplete = useCallback(() => {
    skipNextCompactEnterRef.current = true;
    setIsIntroPlaying(false);
    if (useAssistantStore.getState().mascotState === "waving") {
      setMascotState("idle", null);
    }
  }, [setMascotState]);

  // Cancela a intro imediatamente caso a ilha seja expandida e registra instante da abertura
  useEffect(() => {
    if (isExpanded) {
      expandedAtRef.current = Date.now();
      if (isIntroPlaying) setIsIntroPlaying(false);
      if (isHubReturning) setIsHubReturning(false);
    } else {
      setShowLyrics(false);
      setAiPickerOpen(false);
      setExpandedView("chat");
    }
  }, [isExpanded, isIntroPlaying, isHubReturning]);

  // Sempre não intrusiva: fica atrás das janelas por padrão e sobe apenas quando chamada pelo atalho, em intro/retorno, expandida ou em alerta
  useEffect(() => {
    const shouldBeOnTop =
      isIntroPlaying || isHubReturning || isSummoned || isExpanded || hasActiveAlert;
    const shouldFocus = isExpanded || isSummoned;
    void setIslandLayer(shouldBeOnTop, shouldFocus);
  }, [isIntroPlaying, isHubReturning, isSummoned, isExpanded, hasActiveAlert]);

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
    showLyrics,
    aiPickerOpen,
    hasActiveTimer,
    hasActiveAlert,
    hasActiveSpotify,
    isSpotifyPlayingCompact,
    lastReply,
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
    setExpanded(false);
    setExpandedView("chat");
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
      // Não fecha quando a captura de voz estiver ativa ouvindo
      if (state.mascotState === "listening") return;
      const lastActivatedAt = Math.max(expandedAtRef.current, summonedAtRef.current);
      if (Date.now() - lastActivatedAt < 350) return;
      handleClose();
    };

    const handleMouseDownOutside = (e: MouseEvent) => {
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

  // Animação fluida de retorno quando o Hub em Tela Cheia é fechado
  useEffect(() => {
    let unlistenReturn: (() => void) | null = null;
    void onIslandHubReturned(() => {
      setIsIntroPlaying(false);
      setIsSummoned(false);
      isSummonedRef.current = false;
      setExpanded(false);
      setIsHubReturning(true);
      if (hubReturnTimeoutRef.current) window.clearTimeout(hubReturnTimeoutRef.current);
      hubReturnTimeoutRef.current = window.setTimeout(() => {
        setIsHubReturning(false);
      }, 420);
    }).then((fn) => {
      unlistenReturn = fn;
    });

    return () => {
      if (unlistenReturn) unlistenReturn();
      if (hubReturnTimeoutRef.current) window.clearTimeout(hubReturnTimeoutRef.current);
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
      voiceEngine.stopListening(true);
      voiceEngine.stopSpeaking();
    };
  }, []);

  const handleOpen = () => {
    if (isExpanded) return;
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
    try {
      await openHubWindow(tabId);
      setExpanded(false);
      setIsSummoned(false);
      isSummonedRef.current = false;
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

  const handleSwitchView = (nextView: "home" | "chat" | "music") => {
    if (nextView === "music" && !hasActiveSpotify) {
      handleQuickTab("spotify");
      return;
    }
    setExpandedView(nextView);
    if (nextView !== "music") setShowLyrics(false);
    if (nextView !== "chat") setAiPickerOpen(false);
    soundEngine.play("tick", muted);
  };

  const handleToggleMode = () => {
    const nextMode = assistantMode === "no-ai" ? "cloud-ai" : "no-ai";
    setAssistantMode(nextMode);
    setAiConfig((prev) => ({ ...prev, assistantMode: nextMode }));
    if (nextMode === "no-ai") setAiPickerOpen(false);
    void setSetting("assistantMode", nextMode);
    void broadcastSettings({ assistantMode: nextMode });
    soundEngine.play("tick", muted);
  };

  const handleSelectAiProvider = (provider: AiProviderId, model?: string) => {
    const nextModel = model ?? AI_PROVIDER_PRESETS[provider].defaultModel;
    setAiConfig((prev) => ({ ...prev, provider, model: nextModel, assistantMode: "cloud-ai" }));
    if (assistantMode !== "cloud-ai") {
      setAssistantMode("cloud-ai");
      void setSetting("assistantMode", "cloud-ai");
      void broadcastSettings({ assistantMode: "cloud-ai", aiConfigUpdated: true });
    } else {
      void broadcastSettings({ aiConfigUpdated: true });
    }
    void saveAiConfig({ provider, model: nextModel, assistantMode: "cloud-ai" });
    soundEngine.play("tick", muted);
  };

  const handleCycleThinkingLevel = () => {
    const idx = THINKING_LEVEL_ORDER.indexOf(aiConfig.thinkingLevel);
    const nextLevel = THINKING_LEVEL_ORDER[(idx + 1) % THINKING_LEVEL_ORDER.length];
    setAiConfig((prev) => ({ ...prev, thinkingLevel: nextLevel }));
    void saveAiConfig({ thinkingLevel: nextLevel });
    void broadcastSettings({ aiConfigUpdated: true });
    soundEngine.play("tick", muted);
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

  const notchBgHex =
    isIntroPlaying || isMusicExpandedMode
      ? "#040406"
      : showSurfaceHighlight
        ? "#0A0A0F"
        : "#040406";
  const notchBorderColor = isIntroPlaying
    ? "rgba(139, 92, 246, 0.24)"
    : isMusicExpandedMode
      ? "rgba(255, 255, 255, 0.14)"
      : showSurfaceHighlight
        ? `rgba(${meta.rgb}, ${isExpanded ? 0.34 : 0.30})`
        : "rgba(255, 255, 255, 0.08)";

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
          layout={!isIntroPlaying ? "position" : false}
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
          layout={!isIntroPlaying}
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
            isExpanded ? (isMusicExpandedMode ? "music" : expandedView === "home" ? "home" : "chat") : "compact"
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
          className={`relative overflow-hidden border border-t-0 text-[#F4F4F8] transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
            isIntroPlaying || isMusicExpandedMode
              ? "bg-[#040406]"
              : showSurfaceHighlight
                ? "bg-[#0A0A0F]"
                : "bg-[#040406]"
          } ${
            isExpanded
              ? isMusicExpandedMode
                ? showLyrics
                  ? "flex max-h-[556px] w-[576px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-4"
                  : "flex max-h-[556px] w-[520px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-4"
                : "flex max-h-[556px] w-[544px] flex-col rounded-t-none rounded-b-[26px] px-4 pt-3 pb-3.5"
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
            borderColor: notchBorderColor,
            boxShadow: isIntroPlaying
              ? "0 10px 26px -8px rgba(0, 0, 0, 0.65), 0 4px 16px -6px rgba(139, 92, 246, 0.22)"
              : isMusicExpandedMode
                ? "0 14px 32px -10px rgba(0, 0, 0, 0.82)"
                : showSurfaceHighlight
                  ? `0 8px 22px -6px rgba(0, 0, 0, 0.5), 0 4px 14px -4px rgba(${meta.rgb}, ${
                      mascotState === "focus" ? 0.12 : 0.24
                    }), inset 0 -1px 0 rgba(255, 255, 255, 0.06)`
                  : "0 8px 20px -6px rgba(0, 0, 0, 0.55)",
          }}
        >
          {/* Luz inferior sutil acompanhando a borda do notch — oculta no repouso preto puro, na intro e no modo música P&B */}
          <div
            className="pointer-events-none absolute inset-x-10 bottom-0 h-[1.5px]"
            style={{
              opacity: showSurfaceHighlight && !isIntroPlaying && !isMusicExpandedMode ? 0.85 : 0,
              background: `linear-gradient(90deg, transparent, ${meta.hex}, transparent)`,
              transition: "opacity 200ms var(--ease-out), background 220ms var(--ease-out)",
            }}
          />

        {/* Halo interno difuso sobre o fundo — oculto na intro e no modo música preto puro */}
        <div
          className="pointer-events-none absolute -top-10 left-6 h-24 w-36 rounded-full blur-2xl"
          style={{
            opacity: showSurfaceHighlight && !isIntroPlaying && !isMusicExpandedMode ? 1 : 0,
            background: `rgba(${meta.rgb}, ${mascotState === "focus" ? 0.14 : 0.24})`,
            transition: "opacity 220ms var(--ease-out), background 240ms var(--ease-out)",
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
                <MascotRenderer state="idle" size={38} />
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
                        size={32}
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
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/80 transition-colors hover:bg-white/[0.12] hover:text-white active:scale-95"
                  >
                    <Home className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSwitchView("chat")}
                    title="Voltar para o chat da Sexta-Feira"
                    aria-label="Voltar para o chat da Sexta-Feira"
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/[0.12] hover:text-white active:scale-95"
                  >
                    <MessageSquare className="h-3 w-3" />
                    <span>Chat</span>
                  </button>
                </div>
              </div>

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
              {/* Barra superior reestruturada: Visões Internas (Casinha + Chat) | Módulos Rápidos | Hub + Som */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {/* Navegação interna da Ilha: Casinha (Central de IA) e Chat */}
                  <div className="flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.03] p-0.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchView("home")}
                      aria-pressed={expandedView === "home"}
                      title="Central de IA (Início)"
                      aria-label="Central de IA (Início)"
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                        expandedView === "home"
                          ? "bg-white/[0.15] text-white shadow-sm"
                          : "text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                      }`}
                    >
                      <Home className="h-3.5 w-3.5" strokeWidth={1.9} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSwitchView("chat")}
                      aria-pressed={expandedView === "chat"}
                      title="Chat da Sexta-Feira"
                      aria-label="Chat da Sexta-Feira"
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                        expandedView === "chat"
                          ? "bg-white/[0.15] text-white shadow-sm"
                          : "text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" strokeWidth={1.9} />
                    </button>
                  </div>

                  <span className="h-4 w-px bg-white/10" aria-hidden="true" />

                  {/* Atalhos rápidos dos módulos */}
                  <div className="flex items-center gap-0.5">
                    {[
                      { id: "treinos" as HubTabId, icon: Dumbbell, label: "Treinos" },
                      { id: "agenda" as HubTabId, icon: Calendar, label: "Agenda" },
                      { id: "financeiro" as HubTabId, icon: TrendingUp, label: "Financeiro" },
                      { id: "spotify" as HubTabId, icon: SpotifyIcon, label: "Spotify" },
                    ].map(({ id, icon: Icon, label }) => {
                      const isSpotifyLive = id === "spotify" && isSpotifyPlayingCompact;
                      const opensMusicView = id === "spotify" && hasActiveSpotify;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            if (opensMusicView) {
                              handleSwitchView("music");
                            } else {
                              handleQuickTab(id);
                            }
                          }}
                          title={opensMusicView ? "Abrir player do Spotify na Ilha" : `Abrir ${label} no Hub`}
                          aria-label={
                            opensMusicView ? "Abrir player do Spotify na Ilha" : `Abrir ${label} no Hub`
                          }
                          className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-colors duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/70 ${
                            isSpotifyLive
                              ? "bg-white/[0.12] text-white hover:bg-white/[0.18]"
                              : "text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                          }`}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.8} />
                          {isSpotifyLive && (
                            <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-white" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {/* Retorno do botão dedicado para a página inicial do Hub em Tela Cheia */}
                  <button
                    type="button"
                    onClick={handleOpenHub}
                    title="Abrir página inicial do Hub"
                    aria-label="Abrir página inicial do Hub"
                    className="inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium text-[#F4F4F8] transition-colors duration-150 hover:brightness-110 active:scale-95"
                    style={{
                      borderColor: `rgba(${meta.rgb}, 0.42)`,
                      backgroundColor: `rgba(${meta.rgb}, 0.16)`,
                    }}
                  >
                    <Maximize2 className="h-3 w-3" />
                    <span>Hub</span>
                  </button>

                  {/* Botao de som / mudo */}
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    title={muted ? "Ativar efeitos sonoros" : "Silenciar efeitos sonoros"}
                    aria-label={muted ? "Ativar efeitos sonoros" : "Silenciar efeitos sonoros"}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[#9898AD] transition-colors duration-150 hover:bg-white/[0.07] hover:text-[#F4F4F8] active:scale-95"
                  >
                    {muted ? (
                      <VolumeX className="h-4 w-4 text-zinc-500" strokeWidth={1.8} />
                    ) : (
                      <Volume2 className="h-4 w-4" strokeWidth={1.8} />
                    )}
                  </button>
                </div>
              </div>

              {/* Banner animado de alerta da Agenda (luz Ambar) */}
              {activeAlert && (
                <motion.div
                  data-testid="island-agenda-alert"
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-amber-400/45 bg-amber-500/14 px-3.5 py-2.5"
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
                      className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-[#140F04] transition-opacity hover:opacity-90 active:scale-95"
                    >
                      Ver Agenda
                    </button>
                    <button
                      type="button"
                      onClick={handleDismissAlert}
                      aria-label="Dispensar lembrete"
                      className="rounded-lg border border-amber-300/25 bg-black/20 px-2 py-1 text-[11px] font-medium text-amber-100 hover:bg-black/35 active:scale-95"
                    >
                      Dispensar
                    </button>
                  </div>
                </motion.div>
              )}

              {/* Barra de Timer de Descanso / Cronometro de Treino ao vivo */}
              {hasActiveTimer && (
                <div
                  data-testid="island-expanded-timer"
                  className={`flex flex-col gap-2 rounded-2xl border px-3.5 py-2.5 ${
                    workoutTimer.status === "finished"
                      ? "border-amber-400/45 bg-amber-500/12"
                      : workoutTimer.mode === "rest"
                        ? "border-emerald-400/35 bg-emerald-500/10"
                        : "border-violet-400/35 bg-violet-500/10"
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
                {expandedView === "home" ? (
                  <motion.div
                    key="view-home"
                    data-testid="island-home-view"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16 }}
                    className="grid grid-cols-[1.25fr_1fr] gap-2.5"
                  >
                    {/* Painel esquerdo: Sexta-Feira + IA ativa no momento */}
                    <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#12121A]/90 px-3.5 py-3">
                      <MascotRenderer
                        state={mascotState}
                        size={54}
                        interactive
                        trackPointer
                        musicVibing={isSpotifyPlayingCompact}
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span className="truncate text-[12.5px] font-semibold text-[#F4F4F8]">
                            Sexta-Feira
                          </span>
                          <span className="truncate text-[10.5px] text-[#8E8EA6]">
                            {assistantMode === "cloud-ai"
                              ? AI_PROVIDER_PRESETS[aiConfig.provider].shortLabel
                              : "Sem IA"}
                          </span>
                        </div>
                        <p className="truncate text-[11px] text-[#B8B8CC]">
                          {statusMessage || meta.hint}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSwitchView("chat")}
                            className="inline-flex h-6 items-center gap-1 rounded-full border border-white/12 bg-white/[0.06] px-2.5 text-[10.5px] font-medium text-white hover:bg-white/[0.12] active:scale-95"
                          >
                            <MessageSquare className="h-3 w-3" />
                            <span>Abrir Chat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleQuickTab("configuracoes")}
                            aria-label="Configurar IA no Hub"
                            title="Configurar IA no Hub"
                            className="flex h-6 w-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#9898AD] hover:bg-white/[0.1] hover:text-white active:scale-95"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Painel direito: Prévia das 4 fontes de poder (expansão completa na Etapa 12) */}
                    <div className="flex flex-col justify-between gap-2 rounded-2xl border border-white/[0.08] bg-[#101017]/90 px-3 py-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-[#E4E4F0]">
                          Fontes de Poder
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-px text-[9.5px] text-[#9898AD]">
                          4 IAs
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <MiniMascotSquad state={mascotState} variant="compact" />
                        <span className="text-right text-[10.5px] leading-snug text-[#8E8EA6]">
                          Motor atual:{" "}
                          <strong className="font-medium text-[#E4E4F0]">
                            {assistantMode === "cloud-ai"
                              ? AI_PROVIDER_PRESETS[aiConfig.provider].shortLabel
                              : "Local"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </motion.div>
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
                    {/* Area central: Mascote + Comando Rapido + Seletor de IA embaixo do chat */}
                    <div className="flex items-start gap-3.5 rounded-2xl border border-white/[0.07] bg-[#12121A]/90 px-3.5 py-3">
                      <div className="pt-1">
                        <MascotRenderer
                          state={mascotState}
                          size={60}
                          interactive
                          trackPointer
                          musicVibing={isSpotifyPlayingCompact}
                        />
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                              Sexta-Feira
                            </span>
                            {showStatusBadge && (
                              <span
                                data-testid="island-expanded-status-badge"
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium"
                                style={{
                                  backgroundColor: `rgba(${meta.rgb}, 0.16)`,
                                  color: meta.rimHex,
                                }}
                              >
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: meta.hex }}
                                />
                                {expandedStatusLabel}
                              </span>
                            )}
                          </div>
                          <span
                            className="tabular-nums text-[10.5px] text-[#78788F]"
                            title={`Chamar Sexta-Feira à frente: ${shortcutLabel}`}
                          >
                            {shortcutLabel}
                          </span>
                        </div>

                        {/* Caixa de entrada de comando */}
                        <form
                          onSubmit={handleSubmit}
                          className="flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#0A0A0F]/90 px-2.5 py-1.5 focus-within:border-white/20"
                        >
                          <input
                            ref={inputRef}
                            type="text"
                            value={commandText}
                            onChange={(e) => handleInputChange(e.target.value)}
                            placeholder="Pergunte as horas, o clima ou peça algo..."
                            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[#F4F4F8] placeholder-[#6F6F85] outline-none"
                          />

                          <button
                            type="button"
                            onClick={handleMicToggle}
                            title="Comando de voz"
                            aria-label="Comando de voz"
                            className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors duration-150 active:scale-95 ${
                              mascotState === "listening"
                                ? "bg-pink-500/20 text-pink-300"
                                : "text-[#8F8FA5] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
                            }`}
                          >
                            <Mic className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="submit"
                            title="Enviar comando"
                            aria-label="Enviar comando"
                            disabled={!commandText.trim()}
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F4F4F8] text-[#0A0A0F] transition-opacity duration-150 hover:opacity-90 active:scale-95 disabled:opacity-35"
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

                    {/* Cartao de resposta expandida com ferramentas executadas e leitura por voz */}
                    {lastReply && (
                      <div
                        data-testid="island-reply-card"
                        className={`flex min-h-0 flex-col gap-2 rounded-2xl border px-3.5 py-2.5 text-[12px] leading-relaxed ${
                          lastReply.isError
                            ? "border-amber-400/40 bg-amber-500/12 text-amber-100"
                            : "border-white/[0.08] bg-[#14141F]/95 text-[#E8E8F4]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            data-testid="island-reply-scroll"
                            className="island-scroll max-h-[168px] min-w-0 flex-1 overflow-y-auto pr-1"
                          >
                            <p className="whitespace-pre-line break-words">{lastReply.text}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => voiceEngine.speak(lastReply.text, muted)}
                              aria-label="Ouvir resposta"
                              title="Ouvir resposta"
                              className="flex h-6 w-6 items-center justify-center rounded-md text-[#9898AD] hover:bg-white/[0.08] hover:text-[#F4F4F8]"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLastReply(null);
                                clearTransientAlert();
                              }}
                              aria-label="Fechar resposta"
                              className="flex h-6 w-6 items-center justify-center rounded-md text-[#9898AD] hover:bg-white/[0.08] hover:text-[#F4F4F8]"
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
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-200"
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
          layout={!isIntroPlaying ? "position" : false}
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
