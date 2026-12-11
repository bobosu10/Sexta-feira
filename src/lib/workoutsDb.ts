import { getDb } from "./database";
import {
  calculateExerciseVolume,
  calculatePaceSecPerKm,
  createLocalId,
  type RunSubtype,
  type WorkoutExercise,
  type WorkoutExerciseLog,
  type WorkoutLogEntry,
  type WorkoutPlanWithExercises,
  type WorkoutType,
} from "./workoutUtils";

const LOCAL_STORAGE_KEY = "sexta_feira_workouts_v1";

interface LocalWorkoutStore {
  plans: WorkoutPlanWithExercises[];
  logs: WorkoutLogEntry[];
  exerciseLogs: WorkoutExerciseLog[];
}

function readLocalStore(): LocalWorkoutStore {
  if (typeof window === "undefined") {
    return { plans: [], logs: [], exerciseLogs: [] };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return { plans: [], logs: [], exerciseLogs: [] };
    const parsed = JSON.parse(raw) as Partial<LocalWorkoutStore>;
    return {
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
      exerciseLogs: Array.isArray(parsed.exerciseLogs) ? parsed.exerciseLogs : [],
    };
  } catch {
    return { plans: [], logs: [], exerciseLogs: [] };
  }
}

function writeLocalStore(store: LocalWorkoutStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
}

export interface SaveWorkoutPlanInput {
  id?: string;
  name: string;
  type: WorkoutType;
  notes?: string;
  exercises?: Array<{
    id?: string;
    name: string;
    sets: number;
    reps: string;
    weightKg: number | null;
    restSeconds: number;
  }>;
}

export interface LogGymSessionInput {
  planId?: string | null;
  title: string;
  durationMinutes: number;
  notes?: string;
  performedAt?: string;
  exercises: Array<{
    exerciseId?: string;
    exerciseName: string;
    sets: number;
    reps: string;
    weightKg: number;
  }>;
  syncWeightsToPlan?: boolean;
}

export interface LogRunningSessionInput {
  planId?: string | null;
  title: string;
  runSubtype: RunSubtype;
  distanceKm: number;
  durationSeconds: number;
  notes?: string;
  performedAt?: string;
}

interface PlanRow {
  id: string;
  name: string;
  type: WorkoutType;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface ExerciseRow {
  id: string;
  plan_id: string;
  name: string;
  sets: number;
  reps: string;
  weight_kg: number | null;
  rest_seconds: number;
  sort_order: number;
}

interface LogRow {
  id: string;
  plan_id: string | null;
  type: WorkoutType;
  title: string;
  run_subtype: RunSubtype | null;
  duration_minutes: number | null;
  duration_seconds: number | null;
  distance_km: number | null;
  pace_sec_per_km: number | null;
  total_volume_kg: number | null;
  notes: string | null;
  performed_at: string;
}

interface ExerciseLogRow {
  id: string;
  log_id: string;
  exercise_name: string;
  sets: number;
  reps: string;
  weight_kg: number;
  performed_at: string;
}

function mapLogRow(row: LogRow): WorkoutLogEntry {
  return {
    id: row.id,
    planId: row.plan_id,
    type: row.type,
    title: row.title,
    runSubtype: row.run_subtype ?? null,
    durationMinutes: row.duration_minutes != null ? Number(row.duration_minutes) : null,
    durationSeconds: row.duration_seconds != null ? Number(row.duration_seconds) : null,
    distanceKm: row.distance_km != null ? Number(row.distance_km) : null,
    paceSecPerKm: row.pace_sec_per_km != null ? Number(row.pace_sec_per_km) : null,
    totalVolumeKg: row.total_volume_kg != null ? Number(row.total_volume_kg) : null,
    notes: row.notes ?? "",
    performedAt: row.performed_at,
  };
}

export async function listWorkoutPlans(type?: WorkoutType): Promise<WorkoutPlanWithExercises[]> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    return store.plans
      .filter((p) => !type || p.type === type)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  const plans = type
    ? await db.select<PlanRow[]>(
        "SELECT id, name, type, notes, created_at, updated_at FROM workout_plans WHERE type = $1 ORDER BY updated_at DESC",
        [type]
      )
    : await db.select<PlanRow[]>(
        "SELECT id, name, type, notes, created_at, updated_at FROM workout_plans ORDER BY updated_at DESC"
      );

  if (plans.length === 0) return [];

  const exercises = await db.select<ExerciseRow[]>(
    "SELECT id, plan_id, name, sets, reps, weight_kg, rest_seconds, sort_order FROM workout_exercises ORDER BY sort_order ASC"
  );

  const byPlan = new Map<string, WorkoutExercise[]>();
  for (const row of exercises) {
    const list = byPlan.get(row.plan_id) ?? [];
    list.push({
      id: row.id,
      planId: row.plan_id,
      name: row.name,
      sets: Number(row.sets),
      reps: row.reps,
      weightKg: row.weight_kg != null ? Number(row.weight_kg) : null,
      restSeconds: Number(row.rest_seconds),
      sortOrder: Number(row.sort_order),
    });
    byPlan.set(row.plan_id, list);
  }

  return plans.map((p) => ({
    id: p.id,
    name: p.name,
    type: p.type,
    notes: p.notes ?? "",
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    exercises: byPlan.get(p.id) ?? [],
  }));
}

export async function saveWorkoutPlan(
  input: SaveWorkoutPlanInput
): Promise<WorkoutPlanWithExercises> {
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error("Informe o nome da ficha de treino.");
  }

  const now = new Date().toISOString();
  const planId = input.id ?? createLocalId("plan");
  const normalizedExercises: WorkoutExercise[] = (input.exercises ?? [])
    .filter((ex) => ex.name.trim().length > 0)
    .map((ex, index) => ({
      id: ex.id ?? createLocalId("ex"),
      planId,
      name: ex.name.trim(),
      sets: Math.max(1, Math.round(ex.sets || 3)),
      reps: ex.reps.trim() || "10",
      weightKg: ex.weightKg != null && Number.isFinite(ex.weightKg) && ex.weightKg >= 0 ? ex.weightKg : null,
      restSeconds: Math.max(10, Math.round(ex.restSeconds || 60)),
      sortOrder: index,
    }));

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const existing = store.plans.find((p) => p.id === planId);
    const saved: WorkoutPlanWithExercises = {
      id: planId,
      name: trimmedName,
      type: input.type,
      notes: (input.notes ?? "").trim(),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      exercises: normalizedExercises,
    };
    const nextPlans = existing
      ? store.plans.map((p) => (p.id === planId ? saved : p))
      : [saved, ...store.plans];
    writeLocalStore({ ...store, plans: nextPlans });
    return saved;
  }

  const existingRows = await db.select<Array<{ created_at: string }>>(
    "SELECT created_at FROM workout_plans WHERE id = $1 LIMIT 1",
    [planId]
  );

  const createdAt = existingRows[0]?.created_at ?? now;

  if (existingRows.length > 0) {
    await db.execute(
      "UPDATE workout_plans SET name = $1, type = $2, notes = $3, updated_at = $4 WHERE id = $5",
      [trimmedName, input.type, (input.notes ?? "").trim(), now, planId]
    );
  } else {
    await db.execute(
      `INSERT INTO workout_plans (id, name, type, notes, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [planId, trimmedName, input.type, (input.notes ?? "").trim(), createdAt, now]
    );
  }

  await db.execute("DELETE FROM workout_exercises WHERE plan_id = $1", [planId]);
  for (const ex of normalizedExercises) {
    await db.execute(
      `INSERT INTO workout_exercises (id, plan_id, name, sets, reps, weight_kg, rest_seconds, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        ex.id,
        planId,
        ex.name,
        ex.sets,
        ex.reps,
        ex.weightKg,
        ex.restSeconds,
        ex.sortOrder,
      ]
    );
  }

  return {
    id: planId,
    name: trimmedName,
    type: input.type,
    notes: (input.notes ?? "").trim(),
    createdAt,
    updatedAt: now,
    exercises: normalizedExercises,
  };
}

export async function deleteWorkoutPlan(planId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      plans: store.plans.filter((p) => p.id !== planId),
    });
    return;
  }

  await db.execute("DELETE FROM workout_exercises WHERE plan_id = $1", [planId]);
  await db.execute("DELETE FROM workout_plans WHERE id = $1", [planId]);
}

export async function listWorkoutLogs(type?: WorkoutType): Promise<WorkoutLogEntry[]> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    return store.logs
      .filter((l) => !type || l.type === type)
      .sort((a, b) => b.performedAt.localeCompare(a.performedAt));
  }

  const rows = type
    ? await db.select<LogRow[]>(
        `SELECT id, plan_id, type, title, run_subtype, duration_minutes, duration_seconds,
                distance_km, pace_sec_per_km, total_volume_kg, notes, performed_at
         FROM workout_logs WHERE type = $1 ORDER BY performed_at DESC`,
        [type]
      )
    : await db.select<LogRow[]>(
        `SELECT id, plan_id, type, title, run_subtype, duration_minutes, duration_seconds,
                distance_km, pace_sec_per_km, total_volume_kg, notes, performed_at
         FROM workout_logs ORDER BY performed_at DESC`
      );

  return rows.map(mapLogRow);
}

export async function logGymSession(input: LogGymSessionInput): Promise<WorkoutLogEntry> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Informe o título da sessão de musculação.");
  }

  const performedAt = input.performedAt ?? new Date().toISOString();
  const durationMinutes = Math.max(1, Math.round(input.durationMinutes || 45));
  const durationSeconds = durationMinutes * 60;
  const logId = createLocalId("log");

  const validExercises = input.exercises.filter((ex) => ex.exerciseName.trim().length > 0);
  const totalVolumeKg = validExercises.reduce(
    (sum, ex) => sum + calculateExerciseVolume(ex.sets, ex.reps, ex.weightKg),
    0
  );

  const entry: WorkoutLogEntry = {
    id: logId,
    planId: input.planId ?? null,
    type: "gym",
    title,
    runSubtype: null,
    durationMinutes,
    durationSeconds,
    distanceKm: null,
    paceSecPerKm: null,
    totalVolumeKg,
    notes: (input.notes ?? "").trim(),
    performedAt,
  };

  const exerciseLogs: WorkoutExerciseLog[] = validExercises.map((ex) => ({
    id: createLocalId("exlog"),
    logId,
    exerciseName: ex.exerciseName.trim(),
    sets: Math.max(1, Math.round(ex.sets || 3)),
    reps: ex.reps.trim() || "10",
    weightKg: Number.isFinite(ex.weightKg) && ex.weightKg >= 0 ? ex.weightKg : 0,
    performedAt,
  }));

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const nextPlans =
      input.syncWeightsToPlan && input.planId
        ? store.plans.map((p) => {
            if (p.id !== input.planId) return p;
            return {
              ...p,
              updatedAt: performedAt,
              exercises: p.exercises.map((ex) => {
                const logged = validExercises.find(
                  (le) => le.exerciseId === ex.id || le.exerciseName === ex.name
                );
                return logged ? { ...ex, weightKg: logged.weightKg } : ex;
              }),
            };
          })
        : store.plans;

    writeLocalStore({
      plans: nextPlans,
      logs: [entry, ...store.logs],
      exerciseLogs: [...exerciseLogs, ...store.exerciseLogs],
    });
    return entry;
  }

  await db.execute(
    `INSERT INTO workout_logs (
       id, plan_id, type, title, run_subtype, duration_minutes, duration_seconds,
       distance_km, pace_sec_per_km, total_volume_kg, notes, performed_at
     ) VALUES ($1, $2, 'gym', $3, NULL, $4, $5, NULL, NULL, $6, $7, $8)`,
    [
      entry.id,
      entry.planId,
      entry.title,
      entry.durationMinutes,
      entry.durationSeconds,
      entry.totalVolumeKg,
      entry.notes,
      entry.performedAt,
    ]
  );

  for (const exLog of exerciseLogs) {
    await db.execute(
      `INSERT INTO workout_exercise_logs (id, log_id, exercise_name, sets, reps, weight_kg, performed_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        exLog.id,
        exLog.logId,
        exLog.exerciseName,
        exLog.sets,
        exLog.reps,
        exLog.weightKg,
        exLog.performedAt,
      ]
    );
  }

  if (input.syncWeightsToPlan && input.planId) {
    for (const ex of validExercises) {
      if (ex.exerciseId) {
        await db.execute(
          "UPDATE workout_exercises SET weight_kg = $1 WHERE id = $2",
          [ex.weightKg, ex.exerciseId]
        );
      }
    }
    await db.execute("UPDATE workout_plans SET updated_at = $1 WHERE id = $2", [
      performedAt,
      input.planId,
    ]);
  }

  return entry;
}

export async function logRunningSession(input: LogRunningSessionInput): Promise<WorkoutLogEntry> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Informe o título da corrida.");
  }
  if (!Number.isFinite(input.distanceKm) || input.distanceKm <= 0) {
    throw new Error("Informe uma distância maior que zero (km).");
  }
  if (!Number.isFinite(input.durationSeconds) || input.durationSeconds <= 0) {
    throw new Error("Informe o tempo total da corrida.");
  }

  const performedAt = input.performedAt ?? new Date().toISOString();
  const paceSecPerKm = calculatePaceSecPerKm(input.distanceKm, input.durationSeconds);
  const durationMinutes = Math.max(1, Math.round(input.durationSeconds / 60));

  const entry: WorkoutLogEntry = {
    id: createLocalId("run"),
    planId: input.planId ?? null,
    type: "running",
    title,
    runSubtype: input.runSubtype,
    durationMinutes,
    durationSeconds: Math.round(input.durationSeconds),
    distanceKm: Number(input.distanceKm.toFixed(2)),
    paceSecPerKm,
    totalVolumeKg: null,
    notes: (input.notes ?? "").trim(),
    performedAt,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      logs: [entry, ...store.logs],
    });
    return entry;
  }

  await db.execute(
    `INSERT INTO workout_logs (
       id, plan_id, type, title, run_subtype, duration_minutes, duration_seconds,
       distance_km, pace_sec_per_km, total_volume_kg, notes, performed_at
     ) VALUES ($1, $2, 'running', $3, $4, $5, $6, $7, $8, NULL, $9, $10)`,
    [
      entry.id,
      entry.planId,
      entry.title,
      entry.runSubtype,
      entry.durationMinutes,
      entry.durationSeconds,
      entry.distanceKm,
      entry.paceSecPerKm,
      entry.notes,
      entry.performedAt,
    ]
  );

  return entry;
}

export async function deleteWorkoutLog(logId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      logs: store.logs.filter((l) => l.id !== logId),
      exerciseLogs: store.exerciseLogs.filter((el) => el.logId !== logId),
    });
    return;
  }

  await db.execute("DELETE FROM workout_exercise_logs WHERE log_id = $1", [logId]);
  await db.execute("DELETE FROM workout_logs WHERE id = $1", [logId]);
}

export async function listExerciseLogs(exerciseName?: string): Promise<WorkoutExerciseLog[]> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    return store.exerciseLogs
      .filter((el) => !exerciseName || el.exerciseName === exerciseName)
      .sort((a, b) => a.performedAt.localeCompare(b.performedAt));
  }

  const rows = exerciseName
    ? await db.select<ExerciseLogRow[]>(
        `SELECT id, log_id, exercise_name, sets, reps, weight_kg, performed_at
         FROM workout_exercise_logs
         WHERE exercise_name = $1
         ORDER BY performed_at ASC`,
        [exerciseName]
      )
    : await db.select<ExerciseLogRow[]>(
        `SELECT id, log_id, exercise_name, sets, reps, weight_kg, performed_at
         FROM workout_exercise_logs
         ORDER BY performed_at ASC`
      );

  return rows.map((row) => ({
    id: row.id,
    logId: row.log_id,
    exerciseName: row.exercise_name,
    sets: Number(row.sets),
    reps: row.reps,
    weightKg: Number(row.weight_kg),
    performedAt: row.performed_at,
  }));
}
