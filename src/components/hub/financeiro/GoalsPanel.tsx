import { useState } from "react";
import {
  Car,
  ChevronDown,
  ChevronUp,
  GraduationCap,
  History,
  Home,
  Plane,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  addGoalContribution,
  deleteFinanceGoal,
  saveFinanceGoal,
} from "@/lib/financeDb";
import {
  GOAL_CATEGORY_META,
  GOAL_CATEGORY_ORDER,
  calculateGoalProgress,
  formatBRL,
  formatShortBrDate,
  type FinanceGoal,
  type FinanceGoalContribution,
  type GoalCategory,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface GoalsPanelProps {
  goals: FinanceGoal[];
  contributions: FinanceGoalContribution[];
  compact?: boolean;
  onChanged: () => Promise<void>;
}

export function GoalCategoryIcon({
  category,
  className = "h-4 w-4",
}: {
  category?: GoalCategory;
  className?: string;
}) {
  switch (category) {
    case "casa":
      return <Home className={className} />;
    case "carro":
      return <Car className={className} />;
    case "viagem":
      return <Plane className={className} />;
    case "reserva":
      return <ShieldCheck className={className} />;
    case "estudos":
      return <GraduationCap className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function GoalsPanel({
  goals,
  contributions,
  compact = false,
  onChanged,
}: GoalsPanelProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [showCreateForm, setShowCreateForm] = useState(!compact);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalCategory, setGoalCategory] = useState<GoalCategory>("reserva");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("0");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalDepositMap, setGoalDepositMap] = useState<Record<string, string>>({});
  const [goalNoteMap, setGoalNoteMap] = useState<Record<string, string>>({});
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const targetNum = Number.parseFloat(goalTarget.replace(",", "."));
      const currentNum = Number.parseFloat(goalCurrent.replace(",", ".")) || 0;
      const saved = await saveFinanceGoal({
        title: goalTitle,
        targetAmount: targetNum,
        currentAmount: currentNum,
        deadline: goalDeadline || null,
        category: goalCategory,
        accentColor: GOAL_CATEGORY_META[goalCategory].color,
      });
      setGoalTitle("");
      setGoalTarget("");
      setGoalCurrent("0");
      setGoalDeadline("");
      if (compact) setShowCreateForm(false);
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({ kind: "ok", text: `Meta "${saved.title}" criada com sucesso.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao criar meta.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDepositGoal = async (goal: FinanceGoal) => {
    setBusy(true);
    setFeedback(null);
    try {
      const val = Number.parseFloat((goalDepositMap[goal.id] ?? "").replace(",", "."));
      const note = goalNoteMap[goal.id] ?? "";
      await addGoalContribution(goal, val, note);
      setGoalDepositMap((prev) => ({ ...prev, [goal.id]: "" }));
      setGoalNoteMap((prev) => ({ ...prev, [goal.id]: "" }));
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Aporte de ${formatBRL(val)} somado à meta "${goal.title}".`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao aportar na meta.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteGoal = async (id: string) => {
    setBusy(true);
    try {
      await deleteFinanceGoal(id);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao excluir meta.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            <span>{compact ? "Metas" : `Metas Pessoais & Patrimoniais (${goals.length})`}</span>
          </h3>
          {!compact && (
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Casa, carro, viagem, reserva de emergência e estudos com cálculo automático mensal e
              histórico de aportes
            </p>
          )}
        </div>

        {compact && (
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              soundEngine.play("tick", muted);
            }}
            aria-label="Adicionar nova meta"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#222230] text-[#D8D8E8] transition-colors hover:bg-violet-500/24 hover:text-white"
          >
            {showCreateForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-3.5 py-2 text-[12px] ${
            feedback.kind === "ok"
              ? "bg-violet-500/14 text-violet-200"
              : "bg-rose-500/14 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {showCreateForm && (
        <form
          onSubmit={(e) => void handleAddGoal(e)}
          className={`flex flex-col gap-2.5 ${compact ? "rounded-2xl bg-[#1C1C26] p-3.5" : ""}`}
        >
          <div className="flex flex-wrap gap-1.5">
            {GOAL_CATEGORY_ORDER.map((cat) => {
              const meta = GOAL_CATEGORY_META[cat];
              const active = goalCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setGoalCategory(cat);
                    soundEngine.play("tick", muted);
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? meta.bgClass
                      : "bg-[#1E1E29] text-[#8E8EA6] hover:bg-[#262635] hover:text-[#E4E4F0]"
                  }`}
                >
                  <GoalCategoryIcon category={cat} className="h-3 w-3" />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className={
              compact
                ? "grid grid-cols-1 gap-2 sm:grid-cols-2"
                : "grid grid-cols-1 gap-2.5 sm:grid-cols-12"
            }
          >
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="Nome da meta (ex.: Reserva de Emergência)"
              className={`rounded-2xl bg-[#1E1E29] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/40 ${
                compact ? "sm:col-span-2" : "sm:col-span-4"
              }`}
            />
            <input
              type="number"
              step="0.01"
              min="0.01"
              aria-label="Valor alvo da meta"
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="Meta R$"
              className={`tabular-nums rounded-2xl bg-[#1E1E29] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 ${
                compact ? "" : "sm:col-span-2"
              }`}
            />
            <input
              type="number"
              step="0.01"
              min="0"
              aria-label="Valor atual da meta"
              value={goalCurrent}
              onChange={(e) => setGoalCurrent(e.target.value)}
              placeholder="Atual R$"
              className={`tabular-nums rounded-2xl bg-[#1E1E29] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 ${
                compact ? "" : "sm:col-span-2"
              }`}
            />
            <input
              type="date"
              aria-label="Prazo da meta"
              value={goalDeadline}
              onChange={(e) => setGoalDeadline(e.target.value)}
              className={`tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 ${
                compact ? "" : "sm:col-span-2"
              }`}
            />
            <LiquidGlassButton
              type="submit"
              variant="accent"
              disabled={busy}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold ${
                compact ? "" : "sm:col-span-2"
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>Criar meta</span>
            </LiquidGlassButton>
          </div>
        </form>
      )}

      {goals.length === 0 ? (
        <p className="rounded-2xl bg-[#1A1A24] px-4 py-4 text-[12px] text-[#84849C]">
          Crie uma meta: reserva de emergência, viagem, casa, carro, estudos...
        </p>
      ) : (
        <div
          className={
            compact ? "flex flex-col gap-3" : "grid grid-cols-1 gap-3.5 md:grid-cols-2"
          }
        >
          {goals.map((g) => {
            const { pct, remaining, monthsRemaining, recommendedMonthlyAmount } =
              calculateGoalProgress(g);
            const cat = g.category ?? "personalizada";
            const meta = GOAL_CATEGORY_META[cat];
            const accent = g.accentColor || meta.color;
            const goalHistory = contributions.filter((c) => c.goalId === g.id);
            const historyOpen = expandedHistoryId === g.id;

            return (
              <div key={g.id} className="flex flex-col gap-2.5 rounded-2xl bg-[#1C1C26] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${meta.bgClass}`}
                    >
                      <GoalCategoryIcon category={cat} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#F4F4F8]">
                        {g.title}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[11px] text-[#8E8EA6]">
                        {formatBRL(g.currentAmount)} de {formatBRL(g.targetAmount)}
                        {g.deadline ? ` · Prazo ${g.deadline}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="tabular-nums rounded-full bg-violet-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                      {pct.toFixed(0)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteGoal(g.id)}
                      aria-label={`Excluir meta ${g.title}`}
                      className="cursor-pointer rounded-full p-1 text-[#787890] hover:bg-rose-500/16 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Barra de progresso */}
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${pct}%`,
                      background: `linear-gradient(90deg, ${accent}, #A78BFA)`,
                    }}
                  />
                </div>

                {/* Sugestão mensal automática + aporte rápido */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <div className="tabular-nums text-[11px] text-[#9292AA]">
                    {remaining <= 0 ? (
                      <span className="font-semibold text-emerald-300">Meta atingida!</span>
                    ) : recommendedMonthlyAmount !== null && monthsRemaining !== null ? (
                      <span>
                        Guardar{" "}
                        <strong className="text-[#ECECF6]">
                          {formatBRL(recommendedMonthlyAmount)}/mês
                        </strong>{" "}
                        {monthsRemaining > 0
                          ? `(${monthsRemaining} ${monthsRemaining === 1 ? "mês" : "meses"})`
                          : "(prazo vencido)"}
                      </span>
                    ) : (
                      <span>Faltam {formatBRL(remaining)}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      aria-label={`Valor para aportar em ${g.title}`}
                      value={goalDepositMap[g.id] ?? ""}
                      onChange={(e) =>
                        setGoalDepositMap((prev) => ({ ...prev, [g.id]: e.target.value }))
                      }
                      placeholder="+ R$"
                      className="tabular-nums w-22 rounded-full bg-[#242432] px-2.5 py-1 text-[11px] text-[#F4F4F8] outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDepositGoal(g)}
                      className="cursor-pointer rounded-full bg-violet-500/20 px-2.5 py-1 text-[11px] font-medium text-violet-200 transition-colors hover:bg-violet-500/32 disabled:opacity-50"
                    >
                      Aportar
                    </button>
                  </div>
                </div>

                {/* Histórico de aportes */}
                {goalHistory.length > 0 && (
                  <div className="border-t border-white/[0.05] pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId((cur) => (cur === g.id ? null : g.id))
                      }
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-[#9292AA] hover:text-[#ECECF6]"
                    >
                      <History className="h-3 w-3" />
                      <span>
                        Histórico ({goalHistory.length}{" "}
                        {goalHistory.length === 1 ? "aporte" : "aportes"})
                      </span>
                      {historyOpen ? (
                        <ChevronUp className="h-3 w-3" />
                      ) : (
                        <ChevronDown className="h-3 w-3" />
                      )}
                    </button>

                    {historyOpen && (
                      <div className="mt-2 flex flex-col gap-1">
                        {goalHistory.slice(0, 6).map((c) => (
                          <div
                            key={c.id}
                            className="flex items-center justify-between rounded-xl bg-[#15151E] px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="truncate text-[#A4A4BC]">
                              {formatShortBrDate(c.contributedAt.slice(0, 10))}
                              {c.note ? ` · ${c.note}` : ""}
                            </span>
                            <span className="tabular-nums font-semibold text-emerald-300">
                              + {formatBRL(c.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
