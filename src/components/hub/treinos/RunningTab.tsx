import { useState } from "react";
import {
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Footprints,
  Gauge,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  deleteWorkoutPlan,
  logRunningSession,
  saveWorkoutPlan,
} from "@/lib/workoutsDb";
import {
  calculatePaceSecPerKm,
  calculateSpeedKmh,
  formatDurationClock,
  formatPace,
  formatShortDate,
  RUN_SUBTYPE_META,
  RUN_SUBTYPE_ORDER,
  RUNNING_PLAN_TEMPLATES,
  type RunSubtype,
  type WorkoutLogEntry,
  type WorkoutPlanWithExercises,
} from "@/lib/workoutUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";

interface RunningTabProps {
  runningPlans: WorkoutPlanWithExercises[];
  runningLogs: WorkoutLogEntry[];
  activeStopwatchSeconds: number;
  onChanged: () => Promise<void>;
}

export function RunningTab({
  runningPlans,
  runningLogs,
  activeStopwatchSeconds,
  onChanged,
}: RunningTabProps) {
  const muted = useAssistantStore((s) => s.muted);
  const startStopwatch = useWorkoutTimerStore((s) => s.startStopwatch);

  const [subtype, setSubtype] = useState<RunSubtype>("rodagem");
  const [title, setTitle] = useState("Rodagem 5 km");
  const [distanceKm, setDistanceKm] = useState("5");
  const [minutes, setMinutes] = useState("27");
  const [seconds, setSeconds] = useState("30");
  const [dateValue, setDateValue] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const parsedDist = Number.parseFloat(distanceKm.replace(",", "."));
  const parsedMin = Math.max(0, Number.parseInt(minutes, 10) || 0);
  const parsedSec = Math.min(59, Math.max(0, Number.parseInt(seconds, 10) || 0));
  const totalDurationSec = parsedMin * 60 + parsedSec;

  const livePaceSec = calculatePaceSecPerKm(parsedDist, totalDurationSec);
  const liveSpeedKmh = calculateSpeedKmh(parsedDist, totalDurationSec);
  const projected5kSec = livePaceSec ? livePaceSec * 5 : null;
  const projected10kSec = livePaceSec ? livePaceSec * 10 : null;

  const subtypeMeta = RUN_SUBTYPE_META[subtype];

  const handleUseStopwatchTime = () => {
    if (activeStopwatchSeconds <= 0) return;
    const mins = Math.floor(activeStopwatchSeconds / 60);
    const secs = activeStopwatchSeconds % 60;
    setMinutes(String(mins));
    setSeconds(String(secs));
    soundEngine.play("tick", muted);
  };

  const handleLaunchStopwatch = () => {
    const label = title.trim() || `Corrida · ${subtypeMeta.label}`;
    startStopwatch(label);
    soundEngine.play("open", muted);
    setFeedback({
      kind: "ok",
      text: `Cronômetro "${label}" iniciado ao vivo na Ilha Dinâmica.`,
    });
  };

  const handleSaveRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const performedAt = dateValue
        ? new Date(`${dateValue}T12:00:00`).toISOString()
        : new Date().toISOString();

      const saved = await logRunningSession({
        planId: selectedPlanId,
        title: title.trim() || `${subtypeMeta.label} ${parsedDist} km`,
        runSubtype: subtype,
        distanceKm: parsedDist,
        durationSeconds: totalDurationSec,
        notes,
        performedAt,
      });
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Corrida "${saved.title}" registrada com pace de ${formatPace(saved.paceSecPerKm)}!`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao registrar corrida.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAsPlan = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const metaLine = `[${subtype}] ${parsedDist || 5} km · meta ${parsedMin}m${parsedSec > 0 ? `${parsedSec}s` : ""}`;
      const fullNotes = notes.trim() ? `${metaLine}\n${notes.trim()}` : metaLine;
      const saved = await saveWorkoutPlan({
        name: title.trim() || `${subtypeMeta.label} ${parsedDist || 5} km`,
        type: "running",
        notes: fullNotes,
        exercises: [],
      });
      setSelectedPlanId(saved.id);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({ kind: "ok", text: `Modelo de corrida "${saved.name}" salvo nas fichas.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar modelo de corrida.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyTemplate = (tpl: (typeof RUNNING_PLAN_TEMPLATES)[number]) => {
    setSubtype(tpl.subtype);
    setTitle(tpl.name);
    setDistanceKm(String(tpl.distanceKm));
    setMinutes(String(tpl.targetMinutes));
    setSeconds("0");
    setNotes(tpl.notes);
    setSelectedPlanId(null);
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleApplySavedPlan = (plan: WorkoutPlanWithExercises) => {
    setSelectedPlanId(plan.id);
    setTitle(plan.name);
    const subtypeMatch = plan.notes.match(/^\[(rodagem|tiros|longao|prova)\]/);
    if (subtypeMatch) {
      setSubtype(subtypeMatch[1] as RunSubtype);
    }
    const distMatch = plan.notes.match(/(\d+(?:[.,]\d+)?)\s*km/i);
    if (distMatch) {
      setDistanceKm(distMatch[1].replace(",", "."));
    }
    const cleanNotes = plan.notes.replace(/^\[[^\]]+\][^\n]*\n?/, "").trim();
    setNotes(cleanNotes);
    soundEngine.play("tick", muted);
  };

  const handleDeleteSavedPlan = async (planId: string) => {
    setBusy(true);
    try {
      await deleteWorkoutPlan(planId);
      if (selectedPlanId === planId) setSelectedPlanId(null);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao excluir ficha de corrida.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Formulario de corrida + calculadora de pace ao vivo */}
      <form
        onSubmit={(e) => void handleSaveRun(e)}
        className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#111119] p-5 lg:col-span-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3.5">
          <div>
            <h3 className="text-[15px] font-semibold text-[#F4F4F8]">
              Editor & Registro de Corrida
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8A8AA2]">{subtypeMeta.hint}</p>
          </div>

          <button
            type="button"
            onClick={handleLaunchStopwatch}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/14 px-3 py-1.5 text-[12px] font-medium text-violet-200 transition-colors hover:bg-violet-500/22 active:scale-95"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Cronômetro na Ilha</span>
          </button>
        </div>

        {/* Tipo de treino de corrida */}
        <div className="flex flex-wrap gap-2">
          {RUN_SUBTYPE_ORDER.map((key) => {
            const item = RUN_SUBTYPE_META[key];
            const active = subtype === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSubtype(key);
                  soundEngine.play("tick", muted);
                }}
                className={`rounded-xl border px-3 py-1.5 text-[12px] font-medium transition-colors duration-150 ${
                  active
                    ? item.badgeClass
                    : "border-white/[0.07] bg-[#0B0B12] text-[#9898AD] hover:bg-white/[0.05] hover:text-[#E4E4F0]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Campos principais */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Título do treino</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Rodagem 5 km no parque"
              className="rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3.5 py-2 text-[13.5px] text-[#F4F4F8] placeholder-[#606076] outline-none focus:border-sky-400/50"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Distância (km)</span>
            <input
              type="number"
              step="0.1"
              min="0.1"
              aria-label="Distância em km"
              value={distanceKm}
              onChange={(e) => setDistanceKm(e.target.value)}
              className="tabular-nums rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3.5 py-2 text-[14px] font-medium text-[#F4F4F8] outline-none focus:border-sky-400/50"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Data da corrida</span>
            <input
              type="date"
              value={dateValue}
              onChange={(e) => setDateValue(e.target.value)}
              className="tabular-nums rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3.5 py-2 text-[13.5px] text-[#F4F4F8] outline-none focus:border-sky-400/50"
            />
          </label>

          <div className="flex flex-col gap-1 sm:col-span-2">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-medium text-[#9898AD]">Tempo total</span>
              {activeStopwatchSeconds > 0 && (
                <button
                  type="button"
                  onClick={handleUseStopwatchTime}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-300 hover:underline"
                >
                  <Clock className="h-3 w-3" />
                  <span>Importar cronômetro ({formatDurationClock(activeStopwatchSeconds)})</span>
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3 py-2">
                <input
                  type="number"
                  min={0}
                  max={600}
                  aria-label="Minutos da corrida"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  className="tabular-nums w-full bg-transparent text-[14px] font-medium text-[#F4F4F8] outline-none"
                />
                <span className="text-[12px] text-[#7D7D95]">min</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3 py-2">
                <input
                  type="number"
                  min={0}
                  max={59}
                  aria-label="Segundos da corrida"
                  value={seconds}
                  onChange={(e) => setSeconds(e.target.value)}
                  className="tabular-nums w-full bg-transparent text-[14px] font-medium text-[#F4F4F8] outline-none"
                />
                <span className="text-[12px] text-[#7D7D95]">seg</span>
              </div>
            </div>
          </div>
        </div>

        {/* Cartao de calculo automatico de pace em tempo real */}
        <div className="grid grid-cols-3 gap-3 rounded-2xl border border-sky-500/25 bg-[#0C141D] p-4">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.05em] text-sky-300/80">
              <Gauge className="h-3.5 w-3.5" />
              <span>Pace médio</span>
            </p>
            <p
              data-testid="live-pace-value"
              className="tabular-nums mt-1 text-xl font-semibold tracking-[-0.02em] text-[#F4F4F8]"
            >
              {formatPace(livePaceSec)}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#8EA6BE]">
              Velocidade
            </p>
            <p className="tabular-nums mt-1 text-lg font-semibold text-[#D8E8F8]">
              {liveSpeedKmh ? `${liveSpeedKmh.toLocaleString("pt-BR")} km/h` : "—"}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.05em] text-[#8EA6BE]">
              Projeção 5K / 10K
            </p>
            <p className="tabular-nums mt-1 text-[13px] font-medium text-[#B8D0E8]">
              {projected5kSec ? formatDurationClock(projected5kSec) : "—"} ·{" "}
              {projected10kSec ? formatDurationClock(projected10kSec) : "—"}
            </p>
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-[#9898AD]">
            Observações / parciais / tiros
          </span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex.: 8x400m @ 4:15/km com 1 min trote leve, sensação excelente..."
            className="resize-none rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3.5 py-2 text-[12.5px] text-[#E4E4F0] placeholder-[#5F5F75] outline-none focus:border-sky-400/50"
          />
        </label>

        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2 text-[12.5px] ${
              feedback.kind === "ok"
                ? "border-sky-500/35 bg-sky-500/10 text-sky-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveAsPlan()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-[12.5px] font-medium text-[#E0E0EC] transition-colors hover:bg-white/[0.09] active:scale-95 disabled:opacity-50"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            <span>Salvar como ficha</span>
          </button>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-[12.5px] font-semibold text-[#06131C] transition-opacity hover:opacity-90 active:scale-95 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Registrar corrida</span>
          </button>
        </div>
      </form>

      {/* Coluna direita: fichas de corrida + ultimos registros */}
      <div className="flex flex-col gap-4 lg:col-span-5">
        <section className="rounded-2xl border border-white/[0.07] bg-[#111119] p-4">
          <h4 className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#9898AD]">
            Modelos & Fichas de Corrida
          </h4>

          <div className="mt-3 flex flex-col gap-2">
            {runningPlans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0B0B12] px-3 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => handleApplySavedPlan(plan)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[13px] font-medium text-[#F4F4F8]">{plan.name}</p>
                  <p className="truncate text-[11px] text-[#7F7F97]">{plan.notes}</p>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteSavedPlan(plan.id)}
                  aria-label={`Excluir ficha ${plan.name}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-rose-500/12 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}

            {RUNNING_PLAN_TEMPLATES.map((tpl) => {
              const meta = RUN_SUBTYPE_META[tpl.subtype];
              return (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-left transition-colors hover:border-sky-400/35 hover:bg-sky-500/8"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-[#E4E4F0]">{tpl.name}</p>
                    <p className="truncate text-[11px] text-[#7D7D95]">
                      {meta.short} · {tpl.distanceKm} km · ~{tpl.targetMinutes} min
                    </p>
                  </div>
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-[#111119] p-4">
          <div className="flex items-center justify-between">
            <h4 className="text-[12.5px] font-semibold uppercase tracking-[0.06em] text-[#9898AD]">
              Últimas corridas
            </h4>
            <span className="tabular-nums text-[11.5px] text-[#7A7A92]">
              {runningLogs.length} registradas
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-2">
            {runningLogs.slice(0, 4).map((run) => {
              const meta = RUN_SUBTYPE_META[run.runSubtype ?? "rodagem"];
              return (
                <div
                  key={run.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#0B0B12] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                      >
                        {meta.short}
                      </span>
                      <span className="truncate text-[12.5px] font-medium text-[#F4F4F8]">
                        {run.title}
                      </span>
                    </div>
                    <p className="tabular-nums mt-0.5 text-[11px] text-[#808098]">
                      {formatShortDate(run.performedAt)} ·{" "}
                      {run.durationSeconds
                        ? formatDurationClock(run.durationSeconds)
                        : `${run.durationMinutes ?? 0} min`}
                    </p>
                  </div>
                  <div className="tabular-nums text-right">
                    <p className="text-[13px] font-semibold text-sky-300">
                      {run.distanceKm?.toLocaleString("pt-BR")} km
                    </p>
                    <p className="text-[11px] text-[#9A9AB2]">{formatPace(run.paceSecPerKm)}</p>
                  </div>
                </div>
              );
            })}

            {runningLogs.length === 0 && (
              <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-white/[0.08] py-5 text-center text-[12px] text-[#7D7D95]">
                <Footprints className="h-4 w-4 text-sky-400/70" />
                <span>Nenhuma corrida registrada ainda.</span>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
