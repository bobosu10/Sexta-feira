import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Dumbbell,
  Play,
  Plus,
  Save,
  Sparkles,
  Timer,
  Trash2,
} from "lucide-react";
import {
  deleteWorkoutPlan,
  logGymSession,
  saveWorkoutPlan,
} from "@/lib/workoutsDb";
import {
  calculatePlanVolume,
  createLocalId,
  formatWeightKg,
  GYM_PLAN_TEMPLATES,
  type GymTemplate,
  type WorkoutPlanWithExercises,
} from "@/lib/workoutUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";

interface EditableExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  weightKg: string;
  restSeconds: number;
}

interface GymTabProps {
  plans: WorkoutPlanWithExercises[];
  activeStopwatchSeconds: number;
  onChanged: () => Promise<void>;
}

export function GymTab({ plans, activeStopwatchSeconds, onChanged }: GymTabProps) {
  const muted = useAssistantStore((s) => s.muted);
  const startRestTimer = useWorkoutTimerStore((s) => s.startRestTimer);
  const startStopwatch = useWorkoutTimerStore((s) => s.startStopwatch);

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(plans[0]?.id ?? null);
  const [isCreatingNew, setIsCreatingNew] = useState(plans.length === 0);

  const [planName, setPlanName] = useState("");
  const [planNotes, setPlanNotes] = useState("");
  const [exercises, setExercises] = useState<EditableExercise[]>([]);

  // Formulario de novo exercicio
  const [newExName, setNewExName] = useState("");
  const [newExSets, setNewExSets] = useState("4");
  const [newExReps, setNewExReps] = useState("10-12");
  const [newExWeight, setNewExWeight] = useState("20");
  const [newExRest, setNewExRest] = useState("60");

  // Painel de conclusao de sessao
  const [showLogPanel, setShowLogPanel] = useState(false);
  const [sessionDurationMin, setSessionDurationMin] = useState("45");
  const [sessionNotes, setSessionNotes] = useState("");
  const [syncWeights, setSyncWeights] = useState(true);
  const [sessionWeights, setSessionWeights] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const selectedPlan = plans.find((p) => p.id === selectedPlanId) ?? null;

  useEffect(() => {
    if (isCreatingNew) return;
    if (!selectedPlan && plans.length > 0) {
      setSelectedPlanId(plans[0].id);
      return;
    }
    if (selectedPlan) {
      setPlanName(selectedPlan.name);
      setPlanNotes(selectedPlan.notes);
      setExercises(
        selectedPlan.exercises.map((ex) => ({
          id: ex.id,
          name: ex.name,
          sets: ex.sets,
          reps: ex.reps,
          weightKg: ex.weightKg != null ? String(ex.weightKg) : "",
          restSeconds: ex.restSeconds,
        }))
      );
    }
  }, [selectedPlan, plans, isCreatingNew]);

  const handleSelectPlan = (plan: WorkoutPlanWithExercises) => {
    setIsCreatingNew(false);
    setSelectedPlanId(plan.id);
    setShowLogPanel(false);
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleStartNewPlan = () => {
    setIsCreatingNew(true);
    setSelectedPlanId(null);
    setShowLogPanel(false);
    setPlanName("");
    setPlanNotes("");
    setExercises([]);
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleCreateFromTemplate = async (template: GymTemplate) => {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await saveWorkoutPlan({
        name: template.name,
        type: "gym",
        notes: template.notes,
        exercises: template.exercises,
      });
      setIsCreatingNew(false);
      setSelectedPlanId(saved.id);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({ kind: "ok", text: `Ficha "${saved.name}" criada com sucesso.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao criar ficha.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddExercise = () => {
    const trimmed = newExName.trim();
    if (!trimmed) {
      setFeedback({ kind: "error", text: "Informe o nome do exercício para adicionar." });
      return;
    }
    const setsNum = Math.max(1, Number.parseInt(newExSets, 10) || 3);
    const restNum = Math.max(10, Number.parseInt(newExRest, 10) || 60);

    setExercises((prev) => [
      ...prev,
      {
        id: createLocalId("ex"),
        name: trimmed,
        sets: setsNum,
        reps: newExReps.trim() || "10-12",
        weightKg: newExWeight.trim(),
        restSeconds: restNum,
      },
    ]);
    setNewExName("");
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleUpdateExercise = (
    id: string,
    field: keyof EditableExercise,
    value: string | number
  ) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex))
    );
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= exercises.length) return;
    setExercises((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleRemoveExercise = (id: string) => {
    setExercises((prev) => prev.filter((ex) => ex.id !== id));
  };

  const handleSavePlan = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await saveWorkoutPlan({
        id: isCreatingNew ? undefined : selectedPlan?.id,
        name: planName,
        type: "gym",
        notes: planNotes,
        exercises: exercises.map((ex) => {
          const parsedWeight = Number.parseFloat(ex.weightKg.replace(",", "."));
          return {
            id: ex.id,
            name: ex.name,
            sets: Math.max(1, Number(ex.sets) || 3),
            reps: ex.reps || "10",
            weightKg: Number.isFinite(parsedWeight) && parsedWeight >= 0 ? parsedWeight : null,
            restSeconds: Math.max(10, Number(ex.restSeconds) || 60),
          };
        }),
      });
      setIsCreatingNew(false);
      setSelectedPlanId(saved.id);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({ kind: "ok", text: `Ficha "${saved.name}" salva no banco local.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível salvar a ficha.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!selectedPlan) return;
    setBusy(true);
    setFeedback(null);
    try {
      await deleteWorkoutPlan(selectedPlan.id);
      const remaining = plans.filter((p) => p.id !== selectedPlan.id);
      if (remaining.length > 0) {
        setSelectedPlanId(remaining[0].id);
        setIsCreatingNew(false);
      } else {
        handleStartNewPlan();
      }
      await onChanged();
      soundEngine.play("close", muted);
      setFeedback({ kind: "ok", text: `Ficha "${selectedPlan.name}" removida.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover ficha.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenLogPanel = () => {
    const suggestedMin =
      activeStopwatchSeconds >= 60 ? Math.max(1, Math.round(activeStopwatchSeconds / 60)) : 45;
    setSessionDurationMin(String(suggestedMin));
    const initialWeights: Record<string, string> = {};
    for (const ex of exercises) {
      initialWeights[ex.id] = ex.weightKg || "0";
    }
    setSessionWeights(initialWeights);
    setSessionNotes("");
    setShowLogPanel((prev) => !prev);
  };

  const handleConfirmSessionLog = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const durationMin = Math.max(1, Number.parseInt(sessionDurationMin, 10) || 45);
      await logGymSession({
        planId: selectedPlan?.id ?? null,
        title: planName.trim() || "Treino de Musculação",
        durationMinutes: durationMin,
        notes: sessionNotes,
        syncWeightsToPlan: syncWeights && Boolean(selectedPlan),
        exercises: exercises.map((ex) => {
          const rawW = (sessionWeights[ex.id] ?? ex.weightKg ?? "0").replace(",", ".");
          const weightKg = Number.parseFloat(rawW);
          return {
            exerciseId: ex.id,
            exerciseName: ex.name,
            sets: ex.sets,
            reps: ex.reps,
            weightKg: Number.isFinite(weightKg) && weightKg >= 0 ? weightKg : 0,
          };
        }),
      });
      setShowLogPanel(false);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: "Sessão concluída registrada no histórico e gráficos de evolução!",
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao registrar sessão.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLaunchRest = (ex: EditableExercise) => {
    startRestTimer(ex.restSeconds, `Descanso · ${ex.name}`);
    soundEngine.play("open", muted);
    setFeedback({
      kind: "ok",
      text: `Timer de ${ex.restSeconds}s para "${ex.name}" enviado para a Ilha Dinâmica.`,
    });
  };

  const handleLaunchStopwatch = () => {
    const label = planName.trim() || "Treino de Musculação";
    startStopwatch(label);
    soundEngine.play("open", muted);
    setFeedback({
      kind: "ok",
      text: `Cronômetro "${label}" iniciado ao vivo na Ilha Dinâmica.`,
    });
  };

  const estimatedVolume = calculatePlanVolume(
    exercises.map((ex) => {
      const w = Number.parseFloat(ex.weightKg.replace(",", "."));
      return {
        sets: ex.sets,
        reps: ex.reps,
        weightKg: Number.isFinite(w) ? w : null,
      };
    })
  );

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Coluna esquerda: lista de fichas */}
      <aside className="flex flex-col gap-3 lg:col-span-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold uppercase tracking-[0.06em] text-[#9898AD]">
            Minhas Fichas ({plans.length})
          </h3>
          <button
            type="button"
            onClick={handleStartNewPlan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-1.5 text-[12px] font-medium text-emerald-300 transition-colors duration-150 hover:bg-emerald-500/20 active:scale-95"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nova ficha</span>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {plans.map((plan) => {
            const active = !isCreatingNew && selectedPlanId === plan.id;
            const vol = calculatePlanVolume(plan.exercises);
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className={`flex flex-col gap-1 rounded-2xl border p-3.5 text-left transition-colors duration-150 ${
                  active
                    ? "border-emerald-400/45 bg-emerald-500/10"
                    : "border-white/[0.07] bg-[#111119] hover:border-white/15 hover:bg-[#151520]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[13.5px] font-semibold text-[#F4F4F8]">
                    {plan.name}
                  </span>
                  <Dumbbell
                    className={`h-3.5 w-3.5 shrink-0 ${
                      active ? "text-emerald-300" : "text-[#6E6E85]"
                    }`}
                  />
                </div>
                <div className="tabular-nums flex items-center gap-2 text-[11.5px] text-[#8E8EA6]">
                  <span>
                    {plan.exercises.length}{" "}
                    {plan.exercises.length === 1 ? "exercício" : "exercícios"}
                  </span>
                  {vol > 0 && (
                    <>
                      <span>·</span>
                      <span>{formatWeightKg(vol)} est.</span>
                    </>
                  )}
                </div>
              </button>
            );
          })}

          {plans.length === 0 && (
            <div className="rounded-2xl border border-dashed border-white/10 bg-[#101018] p-4">
              <p className="text-[12.5px] font-medium text-[#D6D6E4]">
                Comece com um modelo pronto ou crie do zero:
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {GYM_PLAN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.name}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCreateFromTemplate(tpl)}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-left text-[12px] text-[#DCDCE8] transition-colors duration-150 hover:border-emerald-400/40 hover:bg-emerald-500/10 disabled:opacity-50"
                  >
                    <span className="truncate">{tpl.name}</span>
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Coluna direita: editor da ficha selecionada */}
      <section className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-[#111119] p-5 lg:col-span-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
          <div className="min-w-0 flex-1">
            <label htmlFor="gym-plan-name" className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#7D7D95]">
              {isCreatingNew ? "Nova ficha de musculação" : "Editando ficha"}
            </label>
            <input
              id="gym-plan-name"
              type="text"
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="Ex.: Treino A — Peito & Tríceps"
              className="mt-1 w-full rounded-xl border border-white/[0.08] bg-[#0A0A10] px-3.5 py-2 text-[14.5px] font-semibold text-[#F4F4F8] placeholder-[#5F5F75] outline-none focus:border-emerald-400/50"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-5">
            <button
              type="button"
              onClick={handleLaunchStopwatch}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/14 px-3 py-2 text-[12px] font-medium text-violet-200 transition-colors duration-150 hover:bg-violet-500/22 active:scale-95"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Cronômetro na Ilha</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSavePlan()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-[12px] font-semibold text-[#06130E] transition-opacity duration-150 hover:opacity-90 active:scale-95 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar ficha</span>
            </button>

            {!isCreatingNew && selectedPlan && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeletePlan()}
                aria-label="Excluir ficha"
                title="Excluir ficha"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-[#9A9AB0] transition-colors duration-150 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 active:scale-95 disabled:opacity-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Observacoes da ficha + resumo */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={planNotes}
            onChange={(e) => setPlanNotes(e.target.value)}
            placeholder="Observações da ficha (ex.: aquecimento, cadência, técnicas)..."
            className="flex-1 rounded-xl border border-white/[0.07] bg-[#0B0B12] px-3 py-2 text-[12.5px] text-[#D8D8E6] placeholder-[#64647B] outline-none focus:border-white/20"
          />
          <div className="flex items-center gap-2">
            <span className="tabular-nums rounded-xl border border-white/[0.07] bg-[#0B0B12] px-3 py-2 text-[12px] text-[#A2A2B8]">
              Volume: <strong className="text-[#F4F4F8]">{formatWeightKg(estimatedVolume)}</strong>
            </span>
            <button
              type="button"
              disabled={exercises.length === 0 || busy}
              onClick={handleOpenLogPanel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-[12px] font-medium text-emerald-200 transition-colors duration-150 hover:bg-emerald-500/20 active:scale-95 disabled:opacity-40"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Registrar sessão</span>
            </button>
          </div>
        </div>

        {/* Feedback visual sem falhas silenciosas */}
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-3.5 py-2 text-[12.5px] ${
              feedback.kind === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/35 bg-rose-500/10 text-rose-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Painel expansivel para registrar sessao concluida */}
        {showLogPanel && (
          <div className="rounded-2xl border border-emerald-500/30 bg-[#0C1513] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-[13.5px] font-semibold text-emerald-200">
                Concluir e registrar sessão no histórico
              </h4>
              <label className="inline-flex items-center gap-2 text-[12px] text-[#B8D8CE]">
                <span>Duração (min):</span>
                <input
                  type="number"
                  min={1}
                  max={360}
                  value={sessionDurationMin}
                  onChange={(e) => setSessionDurationMin(e.target.value)}
                  className="tabular-nums w-20 rounded-lg border border-white/15 bg-[#090E0D] px-2.5 py-1 text-[12.5px] text-[#F4F4F8] outline-none"
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-black/25 px-3 py-2"
                >
                  <span className="truncate text-[12px] text-[#E4E4F0]">{ex.name}</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      aria-label={`Carga final ${ex.name}`}
                      value={sessionWeights[ex.id] ?? ex.weightKg}
                      onChange={(e) =>
                        setSessionWeights((prev) => ({ ...prev, [ex.id]: e.target.value }))
                      }
                      className="tabular-nums w-18 rounded-lg border border-white/15 bg-[#0A0A10] px-2 py-1 text-right text-[12px] text-[#F4F4F8] outline-none"
                    />
                    <span className="text-[11px] text-[#8E8EA6]">kg</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12px] text-[#B8D8CE]">
                <input
                  type="checkbox"
                  checked={syncWeights}
                  onChange={(e) => setSyncWeights(e.target.checked)}
                  className="accent-emerald-400"
                />
                <span>Atualizar cargas padrão na ficha</span>
              </label>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Nota da sessão (opcional)"
                  className="w-48 rounded-lg border border-white/10 bg-[#0A0A10] px-2.5 py-1.5 text-[12px] text-[#E4E4F0] placeholder-[#68687F] outline-none"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirmSessionLog()}
                  className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-[12px] font-semibold text-[#06130E] transition-opacity hover:opacity-90 active:scale-95 disabled:opacity-50"
                >
                  Confirmar registro
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lista de exercicios */}
        <div className="flex flex-col gap-2">
          <div className="hidden grid-cols-12 gap-2 px-3 text-[11px] font-medium uppercase tracking-[0.05em] text-[#72728A] md:grid">
            <span className="col-span-4">Exercício</span>
            <span className="col-span-1 text-center">Séries</span>
            <span className="col-span-2 text-center">Reps</span>
            <span className="col-span-2 text-center">Carga (kg)</span>
            <span className="col-span-1 text-center">Desc.</span>
            <span className="col-span-2 text-right">Ações</span>
          </div>

          {exercises.map((ex, index) => (
            <div
              key={ex.id}
              className="grid grid-cols-1 items-center gap-2 rounded-xl border border-white/[0.06] bg-[#0C0C14] px-3 py-2.5 md:grid-cols-12"
            >
              <input
                type="text"
                aria-label="Nome do exercício"
                value={ex.name}
                onChange={(e) => handleUpdateExercise(ex.id, "name", e.target.value)}
                className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-[13px] font-medium text-[#F4F4F8] outline-none focus:border-white/15 focus:bg-[#12121D] md:col-span-4"
              />

              <input
                type="number"
                min={1}
                max={20}
                aria-label={`Séries ${ex.name}`}
                value={ex.sets}
                onChange={(e) =>
                  handleUpdateExercise(ex.id, "sets", Number.parseInt(e.target.value, 10) || 1)
                }
                className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2 py-1 text-center text-[12.5px] text-[#E4E4F0] outline-none md:col-span-1"
              />

              <input
                type="text"
                aria-label={`Repetições ${ex.name}`}
                value={ex.reps}
                onChange={(e) => handleUpdateExercise(ex.id, "reps", e.target.value)}
                className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2 py-1 text-center text-[12.5px] text-[#E4E4F0] outline-none md:col-span-2"
              />

              <input
                type="number"
                step="0.5"
                min={0}
                aria-label={`Carga ${ex.name}`}
                value={ex.weightKg}
                onChange={(e) => handleUpdateExercise(ex.id, "weightKg", e.target.value)}
                placeholder="0"
                className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2 py-1 text-center text-[12.5px] text-[#E4E4F0] outline-none md:col-span-2"
              />

              <input
                type="number"
                min={10}
                max={600}
                step={5}
                aria-label={`Descanso ${ex.name}`}
                value={ex.restSeconds}
                onChange={(e) =>
                  handleUpdateExercise(
                    ex.id,
                    "restSeconds",
                    Number.parseInt(e.target.value, 10) || 60
                  )
                }
                className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-1.5 py-1 text-center text-[12.5px] text-[#E4E4F0] outline-none md:col-span-1"
              />

              <div className="flex items-center justify-end gap-1 md:col-span-2">
                <button
                  type="button"
                  onClick={() => handleLaunchRest(ex)}
                  title={`Iniciar descanso de ${ex.restSeconds}s na Ilha`}
                  aria-label={`Iniciar descanso de ${ex.restSeconds}s para ${ex.name}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-2 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/22 active:scale-95"
                >
                  <Timer className="h-3 w-3" />
                  <span className="tabular-nums">{ex.restSeconds}s</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleMoveExercise(index, -1)}
                  disabled={index === 0}
                  aria-label={`Mover ${ex.name} para cima`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-white/[0.07] hover:text-[#F4F4F8] disabled:opacity-25"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMoveExercise(index, 1)}
                  disabled={index === exercises.length - 1}
                  aria-label={`Mover ${ex.name} para baixo`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-white/[0.07] hover:text-[#F4F4F8] disabled:opacity-25"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleRemoveExercise(ex.id)}
                  aria-label={`Remover ${ex.name}`}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#7E7E96] hover:bg-rose-500/12 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {exercises.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/[0.08] py-6 text-center text-[12.5px] text-[#7D7D95]">
              Nenhum exercício adicionado ainda. Use o formulário abaixo para montar sua ficha.
            </div>
          )}
        </div>

        {/* Formulario inline: adicionar novo exercicio */}
        <div className="rounded-xl border border-white/[0.07] bg-[#0B0B12] p-3.5">
          <p className="mb-2.5 text-[11.5px] font-medium uppercase tracking-[0.05em] text-[#8A8AA2]">
            Adicionar exercício
          </p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-12">
            <input
              type="text"
              value={newExName}
              onChange={(e) => setNewExName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddExercise();
                }
              }}
              placeholder="Nome (ex.: Supino Reto)"
              className="col-span-2 rounded-lg border border-white/[0.08] bg-[#12121B] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#65657C] outline-none focus:border-emerald-400/50 md:col-span-4"
            />
            <input
              type="number"
              min={1}
              value={newExSets}
              onChange={(e) => setNewExSets(e.target.value)}
              placeholder="Séries"
              aria-label="Séries do novo exercício"
              className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2.5 py-2 text-center text-[12.5px] text-[#F4F4F8] outline-none md:col-span-2"
            />
            <input
              type="text"
              value={newExReps}
              onChange={(e) => setNewExReps(e.target.value)}
              placeholder="Reps"
              aria-label="Repetições do novo exercício"
              className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2.5 py-2 text-center text-[12.5px] text-[#F4F4F8] outline-none md:col-span-2"
            />
            <input
              type="number"
              step="0.5"
              min={0}
              value={newExWeight}
              onChange={(e) => setNewExWeight(e.target.value)}
              placeholder="Carga kg"
              aria-label="Carga do novo exercício"
              className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2.5 py-2 text-center text-[12.5px] text-[#F4F4F8] outline-none md:col-span-1"
            />
            <input
              type="number"
              min={10}
              step={5}
              value={newExRest}
              onChange={(e) => setNewExRest(e.target.value)}
              placeholder="Desc. s"
              aria-label="Descanso do novo exercício"
              className="tabular-nums rounded-lg border border-white/[0.08] bg-[#12121B] px-2 py-2 text-center text-[12.5px] text-[#F4F4F8] outline-none md:col-span-1"
            />
            <button
              type="button"
              onClick={handleAddExercise}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/14 px-3 py-2 text-[12px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/24 active:scale-95 md:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
