import { useEffect, useState } from "react";
import {
  broadcastWorkoutTimer,
  onWorkoutTimerSyncRequest,
  onWorkoutTimerUpdate,
  requestWorkoutTimerSync,
} from "@/lib/tauriBridge";
import { getTimerDisplaySeconds, type WorkoutTimerSnapshot } from "@/lib/workoutUtils";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";

interface UseWorkoutTimerTickOptions {
  /** Se true, responde pedidos de sincronizacao de outras janelas (ex: Ilha Dinamica) */
  respondToSync?: boolean;
  /** Callback disparado uma vez quando o timer de descanso chega a 0 */
  onRestFinished?: (timer: WorkoutTimerSnapshot) => void;
}

export function useWorkoutTimerTick(options: UseWorkoutTimerTickOptions = {}) {
  const { respondToSync = false, onRestFinished } = options;
  const timer = useWorkoutTimerStore((s) => s.timer);
  const hydrateFromRemote = useWorkoutTimerStore((s) => s.hydrateFromRemote);
  const markFinished = useWorkoutTimerStore((s) => s.markFinished);

  const [nowMs, setNowMs] = useState(() => Date.now());

  // Sincroniza via eventos Tauri + evento storage (fallback preview web)
  useEffect(() => {
    let unlistenUpdate: (() => void) | null = null;
    let unlistenSyncReq: (() => void) | null = null;

    void onWorkoutTimerUpdate((snapshot) => {
      hydrateFromRemote(snapshot);
      setNowMs(Date.now());
    }).then((fn) => {
      unlistenUpdate = fn;
    });

    if (respondToSync) {
      void onWorkoutTimerSyncRequest(() => {
        const current = useWorkoutTimerStore.getState().timer;
        if (current.status !== "idle") {
          void broadcastWorkoutTimer(current);
        }
      }).then((fn) => {
        unlistenSyncReq = fn;
      });
    } else {
      void requestWorkoutTimerSync();
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key !== "sexta_feira_workout_timer_v1" || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as WorkoutTimerSnapshot;
        hydrateFromRemote(parsed);
        setNowMs(Date.now());
      } catch {
        // Ignora payload invalido
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      if (unlistenUpdate) unlistenUpdate();
      if (unlistenSyncReq) unlistenSyncReq();
      window.removeEventListener("storage", handleStorage);
    };
  }, [hydrateFromRemote, respondToSync]);

  // So cria intervalo enquanto estiver rodando (zero uso de CPU em idle)
  useEffect(() => {
    if (timer.status !== "running") return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      const current = useWorkoutTimerStore.getState().timer;
      if (current.status === "running" && current.mode === "rest") {
        const remaining = getTimerDisplaySeconds(current, now);
        if (remaining <= 0) {
          markFinished();
          if (onRestFinished) {
            onRestFinished(current);
          }
        }
      }
    }, 250);

    return () => window.clearInterval(id);
  }, [timer.status, timer.mode, markFinished, onRestFinished]);

  const displaySeconds = getTimerDisplaySeconds(timer, nowMs);
  const progressRatio =
    timer.mode === "rest" && timer.durationSec > 0
      ? Math.min(1, Math.max(0, displaySeconds / timer.durationSec))
      : 0;

  return {
    timer,
    displaySeconds,
    progressRatio,
  };
}
