export type WorkoutType = "gym" | "running";

export type RunSubtype = "rodagem" | "tiros" | "longao" | "prova";

export type WorkoutTimerMode = "rest" | "stopwatch";
export type WorkoutTimerStatus = "idle" | "running" | "paused" | "finished";

export interface WorkoutTimerSnapshot {
  mode: WorkoutTimerMode;
  status: WorkoutTimerStatus;
  label: string;
  durationSec: number;
  startedAtMs: number | null;
  accumulatedMs: number;
  updatedAtMs: number;
}

export interface WorkoutExercise {
  id: string;
  planId: string;
  name: string;
  sets: number;
  reps: string;
  weightKg: number | null;
  restSeconds: number;
  sortOrder: number;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  type: WorkoutType;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutPlanWithExercises extends WorkoutPlan {
  exercises: WorkoutExercise[];
}

export interface WorkoutLogEntry {
  id: string;
  planId: string | null;
  type: WorkoutType;
  title: string;
  runSubtype: RunSubtype | null;
  durationMinutes: number | null;
  durationSeconds: number | null;
  distanceKm: number | null;
  paceSecPerKm: number | null;
  totalVolumeKg: number | null;
  notes: string;
  performedAt: string;
}

export interface WorkoutExerciseLog {
  id: string;
  logId: string;
  exerciseName: string;
  sets: number;
  reps: string;
  weightKg: number;
  performedAt: string;
}

export const RUN_SUBTYPE_META: Record<
  RunSubtype,
  { label: string; short: string; accent: string; badgeClass: string; hint: string }
> = {
  rodagem: {
    label: "Rodagem",
    short: "Rodagem",
    accent: "#38BDF8",
    badgeClass: "border-sky-500/35 bg-sky-500/12 text-sky-300",
    hint: "Ritmo constante e confortável para base aeróbica",
  },
  tiros: {
    label: "Tiros / Intervalados",
    short: "Tiros",
    accent: "#F59E0B",
    badgeClass: "border-amber-500/35 bg-amber-500/12 text-amber-300",
    hint: "Blocos fortes alternados com recuperação",
  },
  longao: {
    label: "Longão",
    short: "Longão",
    accent: "#8B5CF6",
    badgeClass: "border-violet-500/35 bg-violet-500/12 text-violet-300",
    hint: "Maior volume semanal para resistência",
  },
  prova: {
    label: "Tempo / Prova",
    short: "Prova",
    accent: "#10B981",
    badgeClass: "border-emerald-500/35 bg-emerald-500/12 text-emerald-300",
    hint: "Ritmo forte sustentado ou dia de prova",
  },
};

export const RUN_SUBTYPE_ORDER: RunSubtype[] = ["rodagem", "tiros", "longao", "prova"];

export function createLocalId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function calculatePaceSecPerKm(
  distanceKm: number,
  durationSeconds: number
): number | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(durationSeconds)) return null;
  if (distanceKm <= 0 || durationSeconds <= 0) return null;
  return Math.round(durationSeconds / distanceKm);
}

export function calculateSpeedKmh(
  distanceKm: number,
  durationSeconds: number
): number | null {
  if (!Number.isFinite(distanceKm) || !Number.isFinite(durationSeconds)) return null;
  if (distanceKm <= 0 || durationSeconds <= 0) return null;
  return Number(((distanceKm / durationSeconds) * 3600).toFixed(1));
}

export function formatPace(paceSecPerKm: number | null | undefined): string {
  if (paceSecPerKm == null || !Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) {
    return "—";
  }
  const rounded = Math.round(paceSecPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")} /km`;
}

export function formatPaceTick(paceSecPerKm: number): string {
  if (!Number.isFinite(paceSecPerKm) || paceSecPerKm <= 0) return "—";
  const rounded = Math.round(paceSecPerKm);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatShortDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
}

export function estimateRepsNumber(reps: string): number {
  const match = reps.match(/\d+/);
  if (!match) return 0;
  const parsed = Number.parseInt(match[0], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function calculateExerciseVolume(
  sets: number,
  reps: string,
  weightKg: number | null
): number {
  if (!weightKg || weightKg <= 0 || sets <= 0) return 0;
  const repsCount = estimateRepsNumber(reps);
  if (repsCount <= 0) return 0;
  return Math.round(sets * repsCount * weightKg);
}

export function calculatePlanVolume(
  exercises: Array<{ sets: number; reps: string; weightKg: number | null }>
): number {
  return exercises.reduce(
    (sum, ex) => sum + calculateExerciseVolume(ex.sets, ex.reps, ex.weightKg),
    0
  );
}

export function formatWeightKg(value: number): string {
  if (!Number.isFinite(value)) return "0 kg";
  if (value >= 1000) {
    return `${(value / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} t`;
  }
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`;
}

export function getTimerDisplaySeconds(timer: WorkoutTimerSnapshot, nowMs: number): number {
  if (timer.status === "idle") {
    return timer.mode === "rest" ? timer.durationSec : 0;
  }

  const runningElapsedMs =
    timer.status === "running" && timer.startedAtMs !== null
      ? Math.max(0, nowMs - timer.startedAtMs)
      : 0;
  const totalElapsedSec = Math.floor((timer.accumulatedMs + runningElapsedMs) / 1000);

  if (timer.mode === "rest") {
    if (timer.status === "finished") return 0;
    return Math.max(0, timer.durationSec - totalElapsedSec);
  }
  return totalElapsedSec;
}

export interface GymTemplate {
  name: string;
  notes: string;
  exercises: Array<{
    name: string;
    sets: number;
    reps: string;
    weightKg: number;
    restSeconds: number;
  }>;
}

export const GYM_PLAN_TEMPLATES: GymTemplate[] = [
  {
    name: "Treino A — Peito & Tríceps",
    notes: "Foco em progressão de carga nos compostos e controle excêntrico.",
    exercises: [
      { name: "Supino Reto com Barra", sets: 4, reps: "8-10", weightKg: 60, restSeconds: 90 },
      { name: "Supino Inclinado com Halteres", sets: 3, reps: "10-12", weightKg: 24, restSeconds: 75 },
      { name: "Crucifixo na Polia", sets: 3, reps: "12-15", weightKg: 15, restSeconds: 60 },
      { name: "Tríceps Corda na Polia", sets: 3, reps: "12", weightKg: 25, restSeconds: 60 },
    ],
  },
  {
    name: "Treino B — Costas & Bíceps",
    notes: "Ênfase em amplitude completa nas puxadas e remadas.",
    exercises: [
      { name: "Puxada Frontal Aberta", sets: 4, reps: "10", weightKg: 55, restSeconds: 90 },
      { name: "Remada Curvada com Barra", sets: 4, reps: "8-10", weightKg: 50, restSeconds: 90 },
      { name: "Remada Baixa Triângulo", sets: 3, reps: "12", weightKg: 45, restSeconds: 75 },
      { name: "Rosca Direta com Barra W", sets: 3, reps: "10-12", weightKg: 24, restSeconds: 60 },
    ],
  },
  {
    name: "Treino C — Pernas & Ombros",
    notes: "Aquecer bem quadril e joelhos antes do agachamento.",
    exercises: [
      { name: "Agachamento Livre", sets: 4, reps: "8", weightKg: 80, restSeconds: 120 },
      { name: "Leg Press 45°", sets: 3, reps: "12", weightKg: 160, restSeconds: 90 },
      { name: "Mesa Flexora", sets: 3, reps: "12", weightKg: 40, restSeconds: 60 },
      { name: "Desenvolvimento com Halteres", sets: 3, reps: "10", weightKg: 18, restSeconds: 75 },
    ],
  },
];

export const RUNNING_PLAN_TEMPLATES: Array<{
  name: string;
  subtype: RunSubtype;
  distanceKm: number;
  targetMinutes: number;
  notes: string;
}> = [
  {
    name: "Rodagem Leve 5 km",
    subtype: "rodagem",
    distanceKm: 5,
    targetMinutes: 28,
    notes: "Zona 2 confortável, respiração controlada.",
  },
  {
    name: "Tiros 8x400m",
    subtype: "tiros",
    distanceKm: 6,
    targetMinutes: 30,
    notes: "1.5 km aquecimento + 8x400m forte com 1 min trote + 1.3 km desaquecimento.",
  },
  {
    name: "Longão 12 km",
    subtype: "longao",
    distanceKm: 12,
    targetMinutes: 70,
    notes: "Hidratação a cada 4 km, ritmo progressivo nos últimos 2 km.",
  },
];
