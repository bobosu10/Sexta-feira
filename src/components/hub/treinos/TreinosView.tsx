import { useCallback, useEffect, useState } from "react";
import {
  BarChart3,
  Dumbbell,
  Footprints,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
} from "lucide-react";
import { useWorkoutTimerTick } from "@/hooks/useWorkoutTimerTick";
import {
  listExerciseLogs,
  listWorkoutLogs,
  listWorkoutPlans,
} from "@/lib/workoutsDb";
import {
  formatDurationClock,
  type WorkoutExerciseLog,
  type WorkoutLogEntry,
  type WorkoutPlanWithExercises,
} from "@/lib/workoutUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";
import { GymTab } from "./GymTab";
import { RunningTab } from "./RunningTab";
import { WorkoutAnalyticsTab } from "./WorkoutAnalyticsTab";

type TreinosSubTab = "gym" | "running" | "analytics";

interface TreinosViewProps {
  onDataChanged?: () => Promise<void> | void;
}

export function TreinosView({ onDataChanged }: TreinosViewProps) {
  const muted = useAssistantStore((s) => s.muted);
  const pauseTimer = useWorkoutTimerStore((s) => s.pauseTimer);
  const resumeTimer = useWorkoutTimerStore((s) => s.resumeTimer);
  const addRestSeconds = useWorkoutTimerStore((s) => s.addRestSeconds);
  const resetTimer = useWorkoutTimerStore((s) => s.resetTimer);

  const { timer, displaySeconds, progressRatio } = useWorkoutTimerTick();

  const [subTab, setSubTab] = useState<TreinosSubTab>("gym");
  const [plans, setPlans] = useState<WorkoutPlanWithExercises[]>([]);
  const [logs, setLogs] = useState<WorkoutLogEntry[]>([]);
  const [exerciseLogs, setExerciseLogs] = useState<WorkoutExerciseLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [allPlans, allLogs, allExLogs] = await Promise.all([
        listWorkoutPlans(),
        listWorkoutLogs(),
        listExerciseLogs(),
      ]);
      setPlans(allPlans);
      setLogs(allLogs);
      setExerciseLogs(allExLogs);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Erro ao carregar treinos do banco local."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleDataChanged = useCallback(async () => {
    await loadAll();
    if (onDataChanged) await onDataChanged();
  }, [loadAll, onDataChanged]);

  const gymPlans = plans.filter((p) => p.type === "gym");
  const runningPlans = plans.filter((p) => p.type === "running");
  const runningLogs = logs.filter((l) => l.type === "running");

  const activeStopwatchSeconds =
    timer.mode === "stopwatch" && timer.status !== "idle" ? displaySeconds : 0;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Cabecalho */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Treinos — Academia & Corrida
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Fichas customizadas, cálculo automático de pace, histórico e timer ao vivo na Ilha
            Dinâmica.
          </p>
        </div>

        <span className="tabular-nums rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[12px] font-medium text-emerald-300">
          {plans.length} {plans.length === 1 ? "ficha" : "fichas"} · {logs.length}{" "}
          {logs.length === 1 ? "sessão" : "sessões"}
        </span>
      </div>

      {/* Banner do Timer/Cronometro sincronizado com a Ilha Dinamica */}
      {timer.status !== "idle" && (
        <section
          aria-label="Cronômetro de treino ativo"
          className={`relative overflow-hidden rounded-2xl border p-4 ${
            timer.status === "finished"
              ? "border-amber-400/45 bg-amber-500/10"
              : timer.mode === "rest"
                ? "border-emerald-400/40 bg-[#0E1816]"
                : "border-violet-400/40 bg-[#141122]"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  timer.status === "finished"
                    ? "bg-amber-500/20 text-amber-300"
                    : timer.mode === "rest"
                      ? "bg-emerald-500/18 text-emerald-300"
                      : "bg-violet-500/20 text-violet-300"
                }`}
              >
                <Timer className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#A2A2BC]">
                  {timer.mode === "rest"
                    ? timer.status === "finished"
                      ? "Descanso concluído · Sincronizado na Ilha"
                      : "Timer de Descanso · Ao vivo na Ilha"
                    : "Cronômetro de Treino · Ao vivo na Ilha"}
                </p>
                <p className="text-[14px] font-semibold text-[#F4F4F8]">{timer.label}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="tabular-nums text-2xl font-bold tracking-[-0.02em] text-[#F4F4F8]">
                {formatDurationClock(displaySeconds)}
              </span>

              {timer.status === "running" ? (
                <button
                  type="button"
                  onClick={() => {
                    pauseTimer();
                    soundEngine.play("tick", muted);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[12px] font-medium text-[#F4F4F8] hover:bg-white/[0.12] active:scale-95"
                >
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pausar</span>
                </button>
              ) : timer.status === "paused" ? (
                <button
                  type="button"
                  onClick={() => {
                    resumeTimer();
                    soundEngine.play("tick", muted);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-[12px] font-semibold text-[#06130E] hover:opacity-90 active:scale-95"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Retomar</span>
                </button>
              ) : null}

              {timer.mode === "rest" && (
                <button
                  type="button"
                  onClick={() => {
                    addRestSeconds(15);
                    soundEngine.play("tick", muted);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.05] px-2.5 py-1.5 text-[12px] font-medium text-[#E0E0EC] hover:bg-white/[0.1] active:scale-95"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>15s</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  resetTimer();
                  soundEngine.play("close", muted);
                }}
                aria-label="Encerrar cronômetro"
                className="inline-flex items-center gap-1 rounded-xl border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-[12px] text-[#C8C8DA] hover:border-rose-400/35 hover:bg-rose-500/12 hover:text-rose-200 active:scale-95"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Encerrar</span>
              </button>
            </div>
          </div>

          {timer.mode === "rest" && (
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-emerald-400 transition-[width] duration-200"
                style={{ width: `${Math.round(progressRatio * 100)}%` }}
              />
            </div>
          )}
        </section>
      )}

      {/* Navegacao interna do modulo Treinos */}
      <div
        role="tablist"
        aria-label="Seções do módulo de treinos"
        className="flex flex-wrap items-center gap-2"
      >
        {(
          [
            { id: "gym" as TreinosSubTab, label: "Musculação", icon: Dumbbell },
            { id: "running" as TreinosSubTab, label: "Corrida", icon: Footprints },
            { id: "analytics" as TreinosSubTab, label: "Histórico & Evolução", icon: BarChart3 },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = subTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSubTab(id);
                soundEngine.play("tick", muted);
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[13px] font-medium transition-colors duration-150 ${
                active
                  ? "border-violet-400/45 bg-violet-500/15 text-[#F4F4F8]"
                  : "border-white/[0.07] bg-[#111119] text-[#9898AD] hover:bg-white/[0.05] hover:text-[#E4E4F0]"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-200"
        >
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111119]" />
          <div className="h-64 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111119]" />
        </div>
      ) : (
        <>
          {subTab === "gym" && (
            <GymTab
              plans={gymPlans}
              activeStopwatchSeconds={activeStopwatchSeconds}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "running" && (
            <RunningTab
              runningPlans={runningPlans}
              runningLogs={runningLogs}
              activeStopwatchSeconds={activeStopwatchSeconds}
              onChanged={handleDataChanged}
            />
          )}
          {subTab === "analytics" && (
            <WorkoutAnalyticsTab
              logs={logs}
              exerciseLogs={exerciseLogs}
              onChanged={handleDataChanged}
            />
          )}
        </>
      )}
    </div>
  );
}
