import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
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
import { useMascotCustomizationStore } from "@/stores/mascotCustomizationStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";
import { GymTab } from "./GymTab";
import { RunningTab } from "./RunningTab";
import { WorkoutAnalyticsTab } from "./WorkoutAnalyticsTab";

type TreinosSubTab = "gym" | "running" | "analytics";

interface TreinosViewProps {
  onDataChanged?: () => Promise<void> | void;
}

const TREINOS_MASCOT_ACCENT = {
  hex: "#10B981",
  rimHex: "#6EE7B7",
  rgb: "16, 185, 129",
};

export function TreinosView({ onDataChanged }: TreinosViewProps) {
  const muted = useAssistantStore((s) => s.muted);
  const mascotAppearance = useMascotCustomizationStore((s) => s.appearance);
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

  // Preserva óculos, cachecol e fantasia do usuário, liberando a testa para a bandana esportiva
  const workoutMascotAppearance = useMemo(
    () => ({ ...mascotAppearance, head: "none" as const }),
    [mascotAppearance]
  );

  const timerActive = timer.status !== "idle";

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6">
      {/* Banner Hero com a Sexta-Feira usando bandana de exercício */}
      <section className="relative overflow-hidden rounded-3xl bg-[#16161F] p-6">
        <div
          className="pointer-events-none absolute -top-20 right-10 h-48 w-80 rounded-full blur-3xl"
          style={{
            background: timerActive
              ? "rgba(16, 185, 129, 0.28)"
              : "rgba(16, 185, 129, 0.18)",
          }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-12 h-40 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(56, 189, 248, 0.1)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-5">
            <div data-testid="treinos-mascot-stage" className="shrink-0">
              <MascotRenderer
                state={timer.status === "running" ? "waving" : "idle"}
                size={70}
                interactive
                trackPointer
                workoutHeadband
                handsOverride={false}
                appearanceOverride={workoutMascotAppearance}
                accentOverride={TREINOS_MASCOT_ACCENT}
                glowIntensity={timerActive ? "intense" : "normal"}
              />
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-emerald-300/90">
                Academia & Performance · Sexta-Feira
              </p>
              <h2 className="mt-1 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                Treinos — Academia & Corrida
              </h2>
              <p className="mt-1 text-[13px] text-[#9494AA]">
                Fichas customizadas, cálculo automático de pace, histórico e timer ao vivo na Ilha
                Dinâmica.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="tabular-nums inline-flex items-center gap-2 rounded-full bg-emerald-500/14 px-4 py-2 text-[12.5px] font-medium text-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              {plans.length} {plans.length === 1 ? "ficha" : "fichas"} · {logs.length}{" "}
              {logs.length === 1 ? "sessão" : "sessões"}
            </span>
          </div>
        </div>
      </section>

      {/* Banner do Timer/Cronômetro sincronizado com a Ilha Dinâmica */}
      <AnimatePresence initial={false}>
        {timerActive && (
          <motion.section
            key="workout-timer-banner"
            initial={{ opacity: 0, y: -8, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            aria-label="Cronômetro de treino ativo"
            className={`relative overflow-hidden rounded-3xl p-5 ${
              timer.status === "finished"
                ? "bg-[#231B11]"
                : timer.mode === "rest"
                  ? "bg-[#111E1A]"
                  : "bg-[#191628]"
            }`}
          >
            <div
              className="pointer-events-none absolute -top-12 left-8 h-32 w-56 rounded-full blur-3xl"
              style={{
                background:
                  timer.status === "finished"
                    ? "rgba(245, 158, 11, 0.24)"
                    : timer.mode === "rest"
                      ? "rgba(16, 185, 129, 0.22)"
                      : "rgba(139, 92, 246, 0.24)",
              }}
            />

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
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
                  <p className="text-[11px] font-semibold uppercase tracking-[0.07em] text-[#A2A2BC]">
                    {timer.mode === "rest"
                      ? timer.status === "finished"
                        ? "Descanso concluído · Sincronizado na Ilha"
                        : "Timer de Descanso · Ao vivo na Ilha"
                      : "Cronômetro de Treino · Ao vivo na Ilha"}
                  </p>
                  <p className="mt-0.5 text-[15px] font-semibold text-[#F4F4F8]">{timer.label}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <span className="tabular-nums mr-1 text-3xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                  {formatDurationClock(displaySeconds)}
                </span>

                {timer.status === "running" ? (
                  <LiquidGlassButton
                    variant="clear"
                    onClick={() => {
                      pauseTimer();
                      soundEngine.play("tick", muted);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>Pausar</span>
                  </LiquidGlassButton>
                ) : timer.status === "paused" ? (
                  <LiquidGlassButton
                    variant="emerald"
                    onClick={() => {
                      resumeTimer();
                      soundEngine.play("tick", muted);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Retomar</span>
                  </LiquidGlassButton>
                ) : null}

                {timer.mode === "rest" && (
                  <LiquidGlassButton
                    variant="clear"
                    onClick={() => {
                      addRestSeconds(15);
                      soundEngine.play("tick", muted);
                    }}
                    className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-medium"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>15s</span>
                  </LiquidGlassButton>
                )}

                <LiquidGlassButton
                  variant="danger"
                  onClick={() => {
                    resetTimer();
                    soundEngine.play("close", muted);
                  }}
                  aria-label="Encerrar cronômetro"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Encerrar</span>
                </LiquidGlassButton>
              </div>
            </div>

            {timer.mode === "rest" && (
              <div className="relative z-10 mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-[width] duration-200"
                  style={{ width: `${Math.round(progressRatio * 100)}%` }}
                />
              </div>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Navegação interna em pílulas soft */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Seções do módulo de treinos"
          className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#15151E] p-1"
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
                className={`inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-all duration-150 ${
                  active
                    ? "bg-white/[0.12] text-[#F4F4F8] shadow-sm"
                    : "text-[#9292A8] hover:bg-white/[0.04] hover:text-[#E4E4F0]"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-emerald-300" : ""}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <div
          role="alert"
          className="rounded-2xl bg-rose-500/12 px-4 py-3 text-[13px] text-rose-200"
        >
          {loadError}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-3xl bg-[#15151E]" />
          <div className="h-64 animate-pulse rounded-3xl bg-[#15151E]" />
        </div>
      ) : (
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
        >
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
        </motion.div>
      )}
    </div>
  );
}
