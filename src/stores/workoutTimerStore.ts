import { create } from "zustand";
import { broadcastWorkoutTimer } from "@/lib/tauriBridge";
import type { WorkoutTimerSnapshot } from "@/lib/workoutUtils";

const TIMER_STORAGE_KEY = "sexta_feira_workout_timer_v1";

export const INITIAL_WORKOUT_TIMER: WorkoutTimerSnapshot = {
  mode: "rest",
  status: "idle",
  label: "",
  durationSec: 60,
  startedAtMs: null,
  accumulatedMs: 0,
  updatedAtMs: 0,
};

function readStoredTimer(): WorkoutTimerSnapshot {
  if (typeof window === "undefined") return INITIAL_WORKOUT_TIMER;
  try {
    const raw = window.localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return INITIAL_WORKOUT_TIMER;
    const parsed = JSON.parse(raw) as Partial<WorkoutTimerSnapshot>;
    if (!parsed.mode || !parsed.status) return INITIAL_WORKOUT_TIMER;
    return {
      mode: parsed.mode,
      status: parsed.status,
      label: typeof parsed.label === "string" ? parsed.label : "",
      durationSec: Number.isFinite(parsed.durationSec) ? Number(parsed.durationSec) : 60,
      startedAtMs: typeof parsed.startedAtMs === "number" ? parsed.startedAtMs : null,
      accumulatedMs: Number.isFinite(parsed.accumulatedMs) ? Number(parsed.accumulatedMs) : 0,
      updatedAtMs: Number.isFinite(parsed.updatedAtMs) ? Number(parsed.updatedAtMs) : 0,
    };
  } catch {
    return INITIAL_WORKOUT_TIMER;
  }
}

function saveLocalTimer(snapshot: WorkoutTimerSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage indisponivel
  }
}

function publishSnapshot(snapshot: WorkoutTimerSnapshot): void {
  saveLocalTimer(snapshot);
  void broadcastWorkoutTimer(snapshot);
}

interface WorkoutTimerStore {
  timer: WorkoutTimerSnapshot;
  startRestTimer: (seconds: number, label: string) => void;
  startStopwatch: (label: string) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  addRestSeconds: (deltaSec: number) => void;
  markFinished: () => void;
  resetTimer: () => void;
  hydrateFromRemote: (snapshot: WorkoutTimerSnapshot) => void;
}

export const useWorkoutTimerStore = create<WorkoutTimerStore>((set, get) => ({
  timer: readStoredTimer(),

  startRestTimer: (seconds, label) => {
    const safeSec = Math.max(5, Math.round(seconds));
    const now = Date.now();
    const next: WorkoutTimerSnapshot = {
      mode: "rest",
      status: "running",
      label: label.trim() || "Descanso",
      durationSec: safeSec,
      startedAtMs: now,
      accumulatedMs: 0,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  startStopwatch: (label) => {
    const now = Date.now();
    const next: WorkoutTimerSnapshot = {
      mode: "stopwatch",
      status: "running",
      label: label.trim() || "Sessão de Treino",
      durationSec: 0,
      startedAtMs: now,
      accumulatedMs: 0,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  pauseTimer: () => {
    const curr = get().timer;
    if (curr.status !== "running") return;
    const now = Date.now();
    const delta = curr.startedAtMs !== null ? Math.max(0, now - curr.startedAtMs) : 0;
    const next: WorkoutTimerSnapshot = {
      ...curr,
      status: "paused",
      startedAtMs: null,
      accumulatedMs: curr.accumulatedMs + delta,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  resumeTimer: () => {
    const curr = get().timer;
    if (curr.status !== "paused") return;
    const now = Date.now();
    const next: WorkoutTimerSnapshot = {
      ...curr,
      status: "running",
      startedAtMs: now,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  addRestSeconds: (deltaSec) => {
    const curr = get().timer;
    if (curr.mode !== "rest" || curr.status === "idle") return;
    const now = Date.now();
    const nextDuration = Math.max(5, curr.durationSec + deltaSec);
    const next: WorkoutTimerSnapshot = {
      ...curr,
      status: curr.status === "finished" ? "running" : curr.status,
      startedAtMs: curr.status === "finished" ? now : curr.startedAtMs,
      durationSec: nextDuration,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  markFinished: () => {
    const curr = get().timer;
    if (curr.status === "finished" || curr.status === "idle") return;
    const now = Date.now();
    const next: WorkoutTimerSnapshot = {
      ...curr,
      status: "finished",
      startedAtMs: null,
      accumulatedMs: curr.durationSec * 1000,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  resetTimer: () => {
    const now = Date.now();
    const next: WorkoutTimerSnapshot = {
      ...INITIAL_WORKOUT_TIMER,
      updatedAtMs: now,
    };
    set({ timer: next });
    publishSnapshot(next);
  },

  hydrateFromRemote: (snapshot) => {
    const curr = get().timer;
    if (snapshot.updatedAtMs < curr.updatedAtMs) return;
    saveLocalTimer(snapshot);
    set({ timer: snapshot });
  },
}));
