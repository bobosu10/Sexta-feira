import { useMemo, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronLeft,
  ChevronRight,
  Plus,
  ShieldAlert,
  Trash2,
  Wallet,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  deleteFinanceBudget,
  deleteFinanceTransaction,
  saveFinanceBudget,
  saveFinanceTransaction,
} from "@/lib/financeDb";
import {
  calculateCashflowSummary,
  EXPENSE_CATEGORIES,
  formatBRL,
  formatMonthTitle,
  formatPercent,
  INCOME_CATEGORIES,
  shiftMonthKey,
  type FinanceBudget,
  type FinanceTransaction,
  type TransactionKind,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface CashflowTabProps {
  monthKey: string;
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  onChangeMonth: (nextMonth: string) => void;
  onChanged: () => Promise<void>;
}

export function CashflowTab({
  monthKey,
  transactions,
  budgets,
  onChangeMonth,
  onChanged,
}: CashflowTabProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [kind, setKind] = useState<TransactionKind>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [budgetCat, setBudgetCat] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [budgetLimit, setBudgetLimit] = useState("");

  const [listFilter, setListFilter] = useState<"all" | TransactionKind>("all");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const summary = useMemo(
    () => calculateCashflowSummary(transactions, monthKey),
    [transactions, monthKey]
  );

  const filteredTx = useMemo(() => {
    if (listFilter === "all") return summary.monthlyTransactions;
    return summary.monthlyTransactions.filter((t) => t.kind === listFilter);
  }, [summary.monthlyTransactions, listFilter]);

  const availableCategories = kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    setCategory(nextKind === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    soundEngine.play("tick", muted);
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const numeric = Number.parseFloat(amount.replace(",", "."));
      const saved = await saveFinanceTransaction({
        kind,
        category,
        description,
        amount: numeric,
        date,
      });
      setDescription("");
      setAmount("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `${saved.kind === "income" ? "Receita" : "Despesa"} "${saved.description}" (${formatBRL(saved.amount)}) registrada.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao registrar lançamento.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteFinanceTransaction(id);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover lançamento.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const limitNum = Number.parseFloat(budgetLimit.replace(",", "."));
      await saveFinanceBudget(budgetCat, limitNum);
      setBudgetLimit("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Orçamento mensal de "${budgetCat}" definido em ${formatBRL(limitNum)}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar orçamento.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBudget = async (cat: string) => {
    setBusy(true);
    try {
      await deleteFinanceBudget(cat);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover orçamento.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Seletor de mês + taxa de poupança */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-full bg-[#15151E] p-1">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(monthKey, -1))}
            aria-label="Mês anterior"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[148px] px-3 text-center text-[13.5px] font-semibold capitalize text-[#F4F4F8]">
            {formatMonthTitle(monthKey)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonthKey(monthKey, 1))}
            aria-label="Próximo mês"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <span className="tabular-nums rounded-full bg-[#15151E] px-4 py-2 text-[12px] text-[#9292AA]">
          Taxa de poupança:{" "}
          <strong className={summary.savingsRatePct >= 0 ? "text-emerald-300" : "text-rose-300"}>
            {formatPercent(summary.savingsRatePct)}
          </strong>
        </span>
      </div>

      {/* KPIs do mês */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Receitas no mês</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <ArrowUpCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-emerald-300">
            {formatBRL(summary.income)}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Despesas no mês</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/15 text-rose-300">
              <ArrowDownCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-rose-300">
            {formatBRL(summary.expense)}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Saldo do mês</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] ${
              summary.balance >= 0 ? "text-[#F4F4F8]" : "text-rose-300"
            }`}
          >
            {formatBRL(summary.balance)}
          </p>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-[12.5px] ${
            feedback.kind === "ok"
              ? "bg-sky-500/12 text-sky-200"
              : "bg-rose-500/12 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Coluna esquerda: Novo lançamento + Orçamento mensal */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          <form
            onSubmit={(e) => void handleAddTransaction(e)}
            className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6"
          >
            <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              Novo Lançamento
            </h3>

            <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#1E1E29] p-1">
              <button
                type="button"
                onClick={() => handleKindChange("expense")}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  kind === "expense"
                    ? "bg-rose-500/22 text-rose-200"
                    : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                }`}
              >
                Despesa
              </button>
              <button
                type="button"
                onClick={() => handleKindChange("income")}
                className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  kind === "income"
                    ? "bg-emerald-500/22 text-emerald-200"
                    : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                }`}
              >
                Receita
              </button>
            </div>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descrição (ex.: Supermercado, Salário...)"
              className="rounded-2xl bg-[#1E1E29] px-4 py-2.5 text-[13px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/40"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                step="0.01"
                min="0.01"
                aria-label="Valor em reais"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Valor (R$)"
                className="tabular-nums rounded-2xl bg-[#1E1E29] px-4 py-2.5 text-[13px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/40"
              />
              <input
                type="date"
                aria-label="Data do lançamento"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-sky-400/40"
              />
            </div>

            <select
              aria-label="Categoria do lançamento"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-2xl bg-[#1E1E29] px-4 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-sky-400/40"
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <LiquidGlassButton
              type="submit"
              variant="accent"
              accentRgb="56, 189, 248"
              disabled={busy}
              className="mt-1 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Registrar lançamento</span>
            </LiquidGlassButton>
          </form>

          {/* Orçamento mensal por categoria */}
          <section className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6">
            <div>
              <h3 className="text-[15px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Orçamento Mensal
              </h3>
              <p className="mt-0.5 text-[12px] text-[#8888A0]">
                Defina tetos de gasto por categoria para o mês
              </p>
            </div>

            <form onSubmit={(e) => void handleSaveBudget(e)} className="flex gap-2">
              <select
                aria-label="Categoria do orçamento"
                value={budgetCat}
                onChange={(e) => setBudgetCat(e.target.value)}
                className="min-w-0 flex-1 rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-sky-400/40"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                aria-label="Limite mensal em reais"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(e.target.value)}
                placeholder="Limite R$"
                className="tabular-nums w-28 rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/40"
              />
              <button
                type="submit"
                disabled={busy}
                className="cursor-pointer rounded-2xl bg-sky-500/18 px-3.5 py-2 text-[12px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/28 active:scale-95 disabled:opacity-50"
              >
                Definir
              </button>
            </form>

            <div className="flex flex-col gap-2.5">
              {budgets.map((b) => {
                const spent = summary.expensesByCategory[b.category] ?? 0;
                const pct = b.monthlyLimit > 0 ? (spent / b.monthlyLimit) * 100 : 0;
                const clamped = Math.min(100, pct);
                const over = pct > 100;
                const warn = pct >= 80 && !over;

                return (
                  <div
                    key={b.category}
                    className="rounded-2xl bg-[#1C1C26] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="flex items-center gap-1.5 font-medium text-[#ECECF6]">
                        {over && <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />}
                        {b.category}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-[11.5px] text-[#9A9AB2]">
                          {formatBRL(spent)} / {formatBRL(b.monthlyLimit)}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteBudget(b.category)}
                          aria-label={`Remover orçamento ${b.category}`}
                          className="cursor-pointer text-[#787890] hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          over
                            ? "bg-rose-400"
                            : warn
                              ? "bg-amber-400"
                              : "bg-emerald-400"
                        }`}
                        style={{ width: `${clamped}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {budgets.length === 0 && (
                <p className="rounded-2xl bg-[#1A1A24] py-5 text-center text-[12px] text-[#808098]">
                  Nenhum limite de orçamento configurado ainda.
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Coluna direita: Lista de lançamentos do mês */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Lançamentos do Mês ({filteredTx.length})
              </h3>
              <p className="mt-0.5 text-[12px] text-[#8888A0]">
                Movimentações salvas localmente no SQLite
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#1E1E29] p-0.5">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "income", label: "Receitas" },
                  { id: "expense", label: "Despesas" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setListFilter(opt.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                    listFilter === opt.id
                      ? "bg-white/[0.12] text-[#F4F4F8]"
                      : "text-[#8888A0] hover:text-[#E4E4F0]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {filteredTx.map((tx) => {
              const isIncome = tx.kind === "income";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#1B1B25] px-4 py-3 transition-colors hover:bg-[#21212E]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowUpCircle className="h-4 w-4" />
                      ) : (
                        <ArrowDownCircle className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-medium text-[#F4F4F8]">
                        {tx.description}
                      </p>
                      <p className="tabular-nums text-[11.5px] text-[#84849C]">
                        {tx.category} · {tx.date}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <span
                      className={`tabular-nums text-[13.5px] font-semibold ${
                        isIncome ? "text-emerald-300" : "text-rose-300"
                      }`}
                    >
                      {isIncome ? "+" : "-"} {formatBRL(tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTransaction(tx.id)}
                      aria-label={`Excluir lançamento ${tx.description}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#787890] transition-colors hover:bg-rose-500/16 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredTx.length === 0 && (
              <div className="rounded-2xl bg-[#1A1A24] py-12 text-center text-[12.5px] text-[#84849C]">
                Nenhum lançamento registrado neste mês ainda.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
