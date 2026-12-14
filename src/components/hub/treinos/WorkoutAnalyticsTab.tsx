import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Dumbbell, Flame, Footprints, Gauge, Trash2, Trophy } from "lucide-react";
import { deleteWorkoutLog } from "@/lib/workoutsDb";
import {
  formatDurationClock,
  formatPace,
  formatPaceTick,
  formatShortDate,
  formatWeightKg,
  RUN_SUBTYPE_META,
  type WorkoutExerciseLog,
  type WorkoutLogEntry,
  type WorkoutType,
} from "@/lib/workoutUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface WorkoutAnalyticsTabProps {
  logs: WorkoutLogEntry[];
  exerciseLogs: WorkoutExerciseLog[];
  onChanged: () => Promise<void>;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number; name?: string; color?: string }>;
  label?: string;
  valueFormatter: (value: number) => string;
}

function DarkChartTooltip({ active, payload, label, valueFormatter }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl bg-[#1B1B27]/95 px-3.5 py-2.5 text-[12px] shadow-2xl backdrop-blur-xl">
      <p className="mb-1 text-[11px] font-medium text-[#9292AA]">{label}</p>
      {payload.map((entry, idx) => (
        <div key={idx} className="tabular-nums flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#D8D8E6]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color ?? "var(--chart-emerald)" }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-[#F4F4F8]">
            {typeof entry.value === "number" ? valueFormatter(entry.value) : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

export function WorkoutAnalyticsTab({
  logs,
  exerciseLogs,
  onChanged,
}: WorkoutAnalyticsTabProps) {
  const muted = useAssistantStore((s) => s.muted);
  const gymGradId = useId();
  const runGradId = useId();

  const [selectedExercise, setSelectedExercise] = useState<string>("__volume__");
  const [runChartMetric, setRunChartMetric] = useState<"distance" | "pace">("distance");
  const [historyFilter, setHistoryFilter] = useState<"all" | WorkoutType>("all");
  const [errorText, setErrorText] = useState<string | null>(null);

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const gymLogs = useMemo(() => logs.filter((l) => l.type === "gym"), [logs]);
  const runningLogs = useMemo(() => logs.filter((l) => l.type === "running"), [logs]);

  const distinctExercises = useMemo(() => {
    const names = new Set<string>();
    for (const item of exerciseLogs) {
      if (item.exerciseName.trim()) names.add(item.exerciseName.trim());
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [exerciseLogs]);

  // Dados do gráfico de musculação (carga por exercício OU volume por sessão)
  const gymChartData = useMemo(() => {
    if (selectedExercise === "__volume__") {
      return [...gymLogs]
        .reverse()
        .slice(-18)
        .map((log) => ({
          date: formatShortDate(log.performedAt),
          value: Math.round(log.totalVolumeKg ?? 0),
          title: log.title,
        }));
    }

    return exerciseLogs
      .filter((el) => el.exerciseName === selectedExercise)
      .slice(-18)
      .map((el) => ({
        date: formatShortDate(el.performedAt),
        value: el.weightKg,
        title: `${el.sets}x${el.reps}`,
      }));
  }, [gymLogs, exerciseLogs, selectedExercise]);

  // Dados do gráfico de corrida
  const runChartData = useMemo(() => {
    return [...runningLogs]
      .reverse()
      .slice(-18)
      .map((run) => ({
        date: formatShortDate(run.performedAt),
        distance: run.distanceKm ?? 0,
        pace: run.paceSecPerKm ?? 0,
        title: run.title,
      }));
  }, [runningLogs]);

  // KPIs consolidados
  const totalVolumeKg = useMemo(
    () => gymLogs.reduce((sum, l) => sum + (l.totalVolumeKg ?? 0), 0),
    [gymLogs]
  );
  const totalDistanceKm = useMemo(
    () => runningLogs.reduce((sum, l) => sum + (l.distanceKm ?? 0), 0),
    [runningLogs]
  );
  const bestPaceSec = useMemo(() => {
    const valid = runningLogs
      .map((r) => r.paceSecPerKm)
      .filter((p): p is number => typeof p === "number" && p > 0);
    return valid.length > 0 ? Math.min(...valid) : null;
  }, [runningLogs]);

  const filteredLogs = useMemo(() => {
    if (historyFilter === "all") return logs;
    return logs.filter((l) => l.type === historyFilter);
  }, [logs, historyFilter]);

  const handleDeleteLog = async (logId: string) => {
    setErrorText(null);
    try {
      await deleteWorkoutLog(logId);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Erro ao remover registro.");
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Faixa de KPIs soft */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12px] font-medium">Sessões concluídas</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <Flame className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
            {logs.length}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">
            {gymLogs.length} musculação · {runningLogs.length} corridas
          </p>
        </div>

        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12px] font-medium">Volume acumulado</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Dumbbell className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
            {formatWeightKg(totalVolumeKg)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">Soma de séries × reps × carga</p>
        </div>

        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12px] font-medium">Distância total</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <Footprints className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
            {totalDistanceKm.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">Volume somado nas corridas</p>
        </div>

        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12px] font-medium">Melhor pace</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
              <Trophy className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
            {formatPace(bestPaceSec)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">Recorde pessoal registrado</p>
        </div>
      </section>

      {/* Gráficos Recharts limpos */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Gráfico 1: Evolução de Cargas (Musculação) */}
        <div className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Evolução de Cargas
              </h3>
              <p className="mt-0.5 text-[12px] text-[#8888A0]">
                Progressão por exercício ou volume total por sessão
              </p>
            </div>

            <select
              aria-label="Selecionar métrica de musculação"
              value={selectedExercise}
              onChange={(e) => setSelectedExercise(e.target.value)}
              className="rounded-full bg-[#20202C] px-3.5 py-1.5 text-[12px] text-[#E4E4F0] outline-none focus:ring-2 focus:ring-emerald-400/40"
            >
              <option value="__volume__">Volume total (kg)</option>
              {distinctExercises.map((name) => (
                <option key={name} value={name}>
                  {name} (kg)
                </option>
              ))}
            </select>
          </div>

          {gymChartData.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-[#1B1B25] px-4 text-center text-[12.5px] text-[#84849C]">
              <Dumbbell className="h-5 w-5 text-emerald-400/60" />
              <span>Registre sua primeira sessão de musculação para visualizar a curva de carga.</span>
            </div>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <AreaChart
                  data={gymChartData}
                  accessibilityLayer
                  margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={gymGradId} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--chart-emerald)" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="var(--chart-emerald)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 4" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="date"
                    axisLine={false}
                    tickLine={false}
                    tickMargin={10}
                    tick={{ fill: "#8E8EA6", fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={52}
                    tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}t` : `${v}kg`)}
                    tick={{ fill: "#8E8EA6", fontSize: 11 }}
                  />
                  <Tooltip
                    content={
                      <DarkChartTooltip
                        valueFormatter={(v) =>
                          selectedExercise === "__volume__" ? formatWeightKg(v) : `${v} kg`
                        }
                      />
                    }
                    cursor={{ stroke: "rgba(255,255,255,0.14)", strokeDasharray: "3 3" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name={selectedExercise === "__volume__" ? "Volume" : selectedExercise}
                    stroke="var(--chart-emerald)"
                    strokeWidth={2.5}
                    fill={`url(#${gymGradId})`}
                    isAnimationActive={!prefersReducedMotion}
                    activeDot={{ r: 5, strokeWidth: 2, stroke: "#15151E", fill: "var(--chart-emerald)" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Gráfico 2: Evolução de Corrida (Distância e Pace) */}
        <div className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Evolução de Corrida
              </h3>
              <p className="mt-0.5 text-[12px] text-[#8888A0]">
                {runChartMetric === "distance"
                  ? "Distância percorrida por sessão (km)"
                  : "Ritmo médio em min/km (mais alto = mais rápido)"}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#1E1E29] p-0.5">
              <button
                type="button"
                onClick={() => setRunChartMetric("distance")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  runChartMetric === "distance"
                    ? "bg-sky-500/22 text-sky-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Distância
              </button>
              <button
                type="button"
                onClick={() => setRunChartMetric("pace")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  runChartMetric === "pace"
                    ? "bg-violet-500/24 text-violet-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Pace
              </button>
            </div>
          </div>

          {runChartData.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-[#1B1B25] px-4 text-center text-[12.5px] text-[#84849C]">
              <Gauge className="h-5 w-5 text-sky-400/60" />
              <span>Registre sua primeira corrida para acompanhar distância e evolução de pace.</span>
            </div>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                {runChartMetric === "distance" ? (
                  <BarChart
                    data={runChartData}
                    accessibilityLayer
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 4"
                      stroke="rgba(255,255,255,0.06)"
                    />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={44}
                      tickFormatter={(v) => `${v}km`}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <Tooltip
                      content={
                        <DarkChartTooltip
                          valueFormatter={(v) => `${v.toLocaleString("pt-BR")} km`}
                        />
                      }
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    />
                    <Bar
                      dataKey="distance"
                      name="Distância"
                      fill="var(--chart-sky)"
                      radius={[8, 8, 2, 2]}
                      maxBarSize={34}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                ) : (
                  <AreaChart
                    data={runChartData}
                    accessibilityLayer
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={runGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-violet)" stopOpacity={0.34} />
                        <stop offset="100%" stopColor="var(--chart-violet)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 4"
                      stroke="rgba(255,255,255,0.06)"
                    />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <YAxis
                      reversed
                      axisLine={false}
                      tickLine={false}
                      width={46}
                      domain={["dataMin - 15", "dataMax + 15"]}
                      tickFormatter={(v) => formatPaceTick(v)}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <Tooltip
                      content={<DarkChartTooltip valueFormatter={(v) => formatPace(v)} />}
                      cursor={{ stroke: "rgba(255,255,255,0.14)", strokeDasharray: "3 3" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="pace"
                      name="Pace"
                      stroke="var(--chart-violet)"
                      strokeWidth={2.5}
                      fill={`url(#${runGradId})`}
                      isAnimationActive={!prefersReducedMotion}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#15151E", fill: "var(--chart-violet)" }}
                    />
                  </AreaChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Histórico completo */}
      <section className="rounded-3xl bg-[#15151E] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              Histórico de Treinos
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Todas as sessões salvas localmente no SQLite
            </p>
          </div>

          <div className="inline-flex rounded-full bg-[#1E1E29] p-0.5">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "gym", label: "Musculação" },
                { id: "running", label: "Corrida" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHistoryFilter(opt.id)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors ${
                  historyFilter === opt.id
                    ? "bg-white/[0.12] text-[#F4F4F8]"
                    : "text-[#8888A0] hover:text-[#E4E4F0]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {errorText && (
          <div
            role="status"
            className="mt-3 rounded-2xl bg-rose-500/12 px-4 py-2.5 text-[12.5px] text-rose-200"
          >
            {errorText}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          {filteredLogs.map((log) => {
            const isRun = log.type === "running";
            const runMeta = isRun ? RUN_SUBTYPE_META[log.runSubtype ?? "rodagem"] : null;
            return (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1B1B25] px-4 py-3 transition-colors hover:bg-[#20202D]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isRun
                        ? "bg-sky-500/15 text-sky-300"
                        : "bg-emerald-500/15 text-emerald-300"
                    }`}
                  >
                    {isRun ? <Footprints className="h-4 w-4" /> : <Dumbbell className="h-4 w-4" />}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[13.5px] font-medium text-[#F4F4F8]">
                        {log.title}
                      </span>
                      {runMeta ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${runMeta.badgeClass}`}
                        >
                          {runMeta.short}
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-500/14 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                          Musculação
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums mt-0.5 text-[11.5px] text-[#84849C]">
                      {formatShortDate(log.performedAt)}
                      {log.notes ? ` · ${log.notes}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="tabular-nums text-right text-[12.5px]">
                    {isRun ? (
                      <>
                        <p className="font-semibold text-sky-300">
                          {log.distanceKm?.toLocaleString("pt-BR")} km ·{" "}
                          {formatPace(log.paceSecPerKm)}
                        </p>
                        <p className="text-[11px] text-[#8888A0]">
                          {log.durationSeconds
                            ? formatDurationClock(log.durationSeconds)
                            : `${log.durationMinutes ?? 0} min`}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold text-emerald-300">
                          {log.totalVolumeKg ? formatWeightKg(log.totalVolumeKg) : "Concluído"}
                        </p>
                        <p className="text-[11px] text-[#8888A0]">
                          {log.durationMinutes ?? 0} min
                        </p>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleDeleteLog(log.id)}
                    aria-label={`Excluir registro ${log.title}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#787890] transition-colors hover:bg-rose-500/16 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          {filteredLogs.length === 0 && (
            <div className="rounded-2xl bg-[#1A1A24] py-9 text-center text-[12.5px] text-[#84849C]">
              Nenhum registro encontrado para este filtro.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
