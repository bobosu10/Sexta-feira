import { useMemo, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Car,
  CreditCard,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  Plus,
  Repeat,
  ShieldAlert,
  Tag,
  Trash2,
  Utensils,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  deleteFinanceBudget,
  deleteFinanceTransaction,
  saveFinanceBudget,
  saveFinanceTransaction,
  toggleFinanceTransactionStatus,
} from "@/lib/financeDb";
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  calculateCashflowSummary,
  calculateDailyCashflowSeries,
  computeInvoiceMonthForDate,
  formatBRL,
  formatBRLCompact,
  formatMonthTitle,
  formatShortBrDate,
  type FinanceBudget,
  type FinanceCard,
  type FinanceGoal,
  type FinanceGoalContribution,
  type FinanceTransaction,
  type TransactionKind,
  type TransactionStatus,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";
import { CardsSection } from "./CardsSection";
import { GoalsPanel } from "./GoalsPanel";

interface CashflowTabProps {
  monthKey: string;
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  cards: FinanceCard[];
  goals: FinanceGoal[];
  goalContributions: FinanceGoalContribution[];
  onChangeMonth: (nextMonth: string) => void;
  onChanged: () => Promise<void>;
}

function CategoryIcon({ category, className = "h-3.5 w-3.5" }: { category: string; className?: string }) {
  switch (category) {
    case "Assinaturas":
      return <Repeat className={className} />;
    case "Alimentação":
      return <Utensils className={className} />;
    case "Moradia":
      return <Home className={className} />;
    case "Transporte":
      return <Car className={className} />;
    case "Saúde":
      return <HeartPulse className={className} />;
    case "Educação":
      return <GraduationCap className={className} />;
    case "Lazer":
      return <Film className={className} />;
    default:
      return <Tag className={className} />;
  }
}

export function CashflowTab({
  monthKey,
  transactions,
  budgets,
  cards,
  goals,
  goalContributions,
  onChangeMonth,
  onChanged,
}: CashflowTabProps) {
  const muted = useAssistantStore((s) => s.muted);

  // Formulário rápido de lançamento (aberto por "+ Nova saída" ou "+ Nova entrada")
  const [composerOpen, setComposerOpen] = useState(false);
  const [kind, setKind] = useState<TransactionKind>("expense");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<TransactionStatus>("paid");
  const [selectedCardId, setSelectedCardId] = useState<string>("");

  // Orçamento inline
  const [budgetEditorOpen, setBudgetEditorOpen] = useState(false);
  const [budgetCat, setBudgetCat] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [budgetLimit, setBudgetLimit] = useState("");

  const [listFilter, setListFilter] = useState<"all" | TransactionKind>("all");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const summary = useMemo(
    () => calculateCashflowSummary(transactions, monthKey),
    [transactions, monthKey]
  );

  const dailySeries = useMemo(
    () => calculateDailyCashflowSeries(transactions, monthKey),
    [transactions, monthKey]
  );

  const cardNameMap = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);

  const filteredTx = useMemo(() => {
    if (listFilter === "all") return summary.monthlyTransactions;
    return summary.monthlyTransactions.filter((t) => t.kind === listFilter);
  }, [summary.monthlyTransactions, listFilter]);

  // Lista unificada para "Gastos por categoria" (orçamentos configurados + categorias com gasto)
  const categoryRows = useMemo(() => {
    const budgetMap = new Map(budgets.map((b) => [b.category, b]));
    const keys = new Set<string>([
      ...budgets.map((b) => b.category),
      ...Object.keys(summary.expensesByCategory),
    ]);
    return Array.from(keys)
      .map((cat) => {
        const spent = summary.expensesByCategory[cat] ?? 0;
        const limit = budgetMap.get(cat)?.monthlyLimit ?? null;
        return { category: cat, spent, limit, hasBudget: limit !== null };
      })
      .sort((a, b) => b.spent - a.spent || a.category.localeCompare(b.category, "pt-BR"));
  }, [budgets, summary.expensesByCategory]);

  const availableCategories = kind === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  const openComposerFor = (nextKind: TransactionKind) => {
    setKind(nextKind);
    setCategory(nextKind === "income" ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]);
    if (nextKind === "income") {
      setSelectedCardId("");
      setStatus("paid");
    }
    setComposerOpen(true);
    soundEngine.play("tick", muted);
  };

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const numeric = Number.parseFloat(amount.replace(",", "."));
      const card = selectedCardId ? cardNameMap.get(selectedCardId) : undefined;
      const invoiceMonth =
        kind === "expense" && card ? computeInvoiceMonthForDate(date, card.closingDay) : null;

      const saved = await saveFinanceTransaction({
        kind,
        category,
        description,
        amount: numeric,
        date,
        status: kind === "income" ? "paid" : status,
        cardId: kind === "expense" && selectedCardId ? selectedCardId : null,
        invoiceMonth,
      });

      setDescription("");
      setAmount("");
      setComposerOpen(false);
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

  const handleToggleStatus = async (tx: FinanceTransaction) => {
    setBusy(true);
    try {
      await toggleFinanceTransactionStatus(tx);
      await onChanged();
      soundEngine.play("tick", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao atualizar status do lançamento.",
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

      {/* Grid editorial 2 colunas inspirado em ref-12-hub-financeiro-inspiracao.jpg */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* COLUNA ESQUERDA (7 cols): Saldo + Gráfico Diário + Cartões & Faturas */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Card 1: Saldo do Mês + Gráfico Diário Entradas/Saídas */}
          <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#8E8EA6]">
                  Saldo do mês
                </p>
                <p
                  className={`tabular-nums mt-1 text-[34px] font-semibold leading-tight tracking-[-0.035em] ${
                    summary.balance >= 0 ? "text-[#F4F4F8]" : "text-rose-400"
                  }`}
                >
                  {formatBRL(summary.balance)}
                </p>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#787890]">
                  {formatMonthTitle(monthKey)}
                </p>
              </div>

              {/* 3 indicadores inline com bolinhas coloridas (Entradas / Saídas / A pagar) */}
              <div className="flex flex-wrap items-center gap-5 pt-1">
                <div>
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#8E8EA6]">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <span>Entradas</span>
                  </p>
                  <p className="tabular-nums mt-0.5 text-[13.5px] font-semibold text-[#F4F4F8]">
                    {formatBRL(summary.income)}
                  </p>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#8E8EA6]">
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    <span>Saídas</span>
                  </p>
                  <p className="tabular-nums mt-0.5 text-[13.5px] font-semibold text-[#F4F4F8]">
                    {formatBRL(summary.expense)}
                  </p>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-[#8E8EA6]">
                    <span className="h-2 w-2 rounded-full bg-violet-400" />
                    <span>A pagar</span>
                  </p>
                  <p className="tabular-nums mt-0.5 text-[13.5px] font-semibold text-[#F4F4F8]">
                    {formatBRL(summary.pendingExpense)}
                  </p>
                </div>
              </div>
            </div>

            {/* Legenda direita discreta */}
            <div className="flex items-center justify-end gap-4 text-[11px] text-[#9292AA]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-rose-400" />
                Saídas
              </span>
            </div>

            {/* Gráfico mensal diário de Entradas x Saídas */}
            <div className="h-[225px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailySeries} barGap={2} margin={{ top: 6, right: 6, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="day"
                    stroke="#7E7E96"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    interval={4}
                  />
                  <YAxis
                    stroke="#7E7E96"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    tickFormatter={(v) => formatBRLCompact(Number(v))}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(139, 92, 246, 0.08)" }}
                    contentStyle={{
                      backgroundColor: "#181824",
                      border: "none",
                      borderRadius: "14px",
                      boxShadow: "0 12px 30px rgba(0,0,0,0.45)",
                      color: "#F4F4F8",
                      fontSize: "12px",
                    }}
                    labelFormatter={(day) => `Dia ${day}`}
                    formatter={(value, name) => [
                      formatBRL(Number(value)),
                      name === "income" ? "Entradas" : "Saídas",
                    ]}
                  />
                  <Bar
                    dataKey="income"
                    name="income"
                    fill="#10B981"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={12}
                  />
                  <Bar
                    dataKey="expense"
                    name="expense"
                    fill="#F43F5E"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={12}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Card 2: Cartões visuais + Próximas Faturas */}
          <CardsSection
            monthKey={monthKey}
            cards={cards}
            transactions={transactions}
            onChangeMonth={onChangeMonth}
            onChanged={onChanged}
          />
        </div>

        {/* COLUNA DIREITA (5 cols): Lançamentos + Gastos por categoria + Metas */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Card 1: Lançamentos */}
          <section className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[18px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                Lançamentos
              </h3>
              <span className="tabular-nums text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#84849C]">
                {filteredTx.length} {filteredTx.length === 1 ? "item" : "itens"}
              </span>
            </div>

            {/* Pílulas de filtro Todos / Entradas / Saídas */}
            <div className="inline-flex w-fit items-center gap-1 rounded-full bg-[#1E1E29] p-1">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "income", label: "Entradas" },
                  { id: "expense", label: "Saídas" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setListFilter(opt.id)}
                  className={`cursor-pointer rounded-full px-3.5 py-1 text-[11.5px] font-medium transition-colors ${
                    listFilter === opt.id
                      ? "bg-violet-500/26 text-violet-100"
                      : "text-[#8E8EA6] hover:text-[#ECECF6]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Dois botões pontilhados rápidos estilo ref-12: "+ Nova saída" e "+ Nova entrada" */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => openComposerFor("expense")}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed px-3 py-2.5 text-[12px] font-medium transition-all ${
                  composerOpen && kind === "expense"
                    ? "border-rose-400/60 bg-rose-500/14 text-rose-200"
                    : "border-white/15 bg-[#1B1B26]/60 text-[#C4C4DA] hover:border-rose-400/45 hover:bg-rose-500/10 hover:text-rose-200"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nova saída</span>
              </button>

              <button
                type="button"
                onClick={() => openComposerFor("income")}
                className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border border-dashed px-3 py-2.5 text-[12px] font-medium transition-all ${
                  composerOpen && kind === "income"
                    ? "border-emerald-400/60 bg-emerald-500/14 text-emerald-200"
                    : "border-white/15 bg-[#1B1B26]/60 text-[#C4C4DA] hover:border-emerald-400/45 hover:bg-emerald-500/10 hover:text-emerald-200"
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nova entrada</span>
              </button>
            </div>

            {/* Formulário inline rápido */}
            {composerOpen && (
              <form
                onSubmit={(e) => void handleAddTransaction(e)}
                className="flex flex-col gap-2.5 rounded-2xl bg-[#1B1B26] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-[#ECECF6]">
                    {kind === "income" ? "Nova Entrada (Receita)" : "Nova Saída (Despesa)"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="cursor-pointer text-[11px] text-[#84849C] hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>

                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrição (ex.: Netflix, Supermercado, Salário...)"
                  className="rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    aria-label="Valor em reais"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Valor (R$)"
                    className="tabular-nums rounded-xl bg-[#242432] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#6E6E86] outline-none focus:ring-2 focus:ring-violet-400/40"
                  />
                  <input
                    type="date"
                    aria-label="Data do lançamento"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="tabular-nums rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Categoria do lançamento"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none"
                  >
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>

                  {kind === "expense" && (
                    <select
                      aria-label="Status do pagamento"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as TransactionStatus)}
                      className="rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none"
                    >
                      <option value="paid">Pago</option>
                      <option value="pending">A pagar</option>
                    </select>
                  )}
                </div>

                {kind === "expense" && cards.length > 0 && (
                  <select
                    aria-label="Cartão de crédito do lançamento"
                    value={selectedCardId}
                    onChange={(e) => setSelectedCardId(e.target.value)}
                    className="rounded-xl bg-[#242432] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none"
                  >
                    <option value="">Débito / Pix / Dinheiro (sem cartão)</option>
                    {cards.map((c) => (
                      <option key={c.id} value={c.id}>
                        Cartão: {c.name} (•••• {c.last4})
                      </option>
                    ))}
                  </select>
                )}

                <LiquidGlassButton
                  type="submit"
                  variant="accent"
                  accentRgb={kind === "income" ? "16, 185, 129" : "139, 92, 246"}
                  disabled={busy}
                  className="mt-1 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Registrar lançamento</span>
                </LiquidGlassButton>
              </form>
            )}

            {/* Lista de lançamentos */}
            <div className="flex max-h-[280px] flex-col gap-2 overflow-y-auto pr-0.5">
              {filteredTx.map((tx) => {
                const isIncome = tx.kind === "income";
                const isPending = !isIncome && tx.status === "pending";
                const linkedCard = tx.cardId ? cardNameMap.get(tx.cardId) : null;

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#1B1B26] px-3.5 py-2.5 transition-colors hover:bg-[#222230]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          isIncome
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {isIncome ? (
                          <ArrowUpCircle className="h-4 w-4" />
                        ) : (
                          <CategoryIcon category={tx.category} className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold text-[#F4F4F8]">
                          {tx.description}
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-[11px] text-[#84849C]">
                          <span>
                            {tx.category} · {formatShortBrDate(tx.date)}
                          </span>
                          {linkedCard && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-violet-500/18 px-1.5 py-0.2 text-[9.5px] font-medium text-violet-200">
                              <CreditCard className="h-2.5 w-2.5" />
                              {linkedCard.name}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="flex flex-col items-end">
                        <span
                          className={`tabular-nums text-[12.5px] font-semibold ${
                            isIncome ? "text-emerald-300" : "text-[#F4F4F8]"
                          }`}
                        >
                          {isIncome ? "+" : "-"} {formatBRL(tx.amount)}
                        </span>
                        {!isIncome && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleStatus(tx)}
                            title="Clique para alternar entre A pagar e Pago"
                            className={`mt-0.5 cursor-pointer rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.05em] transition-colors ${
                              isPending
                                ? "bg-violet-500/22 text-violet-200 hover:bg-violet-500/34"
                                : "bg-emerald-500/14 text-emerald-300 hover:bg-emerald-500/24"
                            }`}
                          >
                            {isPending ? "A pagar" : "Pago"}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleDeleteTransaction(tx.id)}
                        aria-label={`Excluir lançamento ${tx.description}`}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#787890] transition-colors hover:bg-rose-500/16 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredTx.length === 0 && (
                <div className="rounded-2xl bg-[#1A1A24] py-8 text-center text-[12px] text-[#84849C]">
                  Nenhum lançamento registrado neste mês ainda.
                </div>
              )}
            </div>
          </section>

          {/* Card 2: Gastos por categoria + Orçamento (estilo ref-12) */}
          <section className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                <ArrowDownCircle className="h-4 w-4 text-sky-300" />
                <span>Gastos por categoria</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setBudgetEditorOpen((v) => !v);
                  soundEngine.play("tick", muted);
                }}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  budgetEditorOpen
                    ? "bg-sky-500/22 text-sky-200"
                    : "text-[#9A9AB2] hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                Orçamento
              </button>
            </div>

            {budgetEditorOpen && (
              <form
                onSubmit={(e) => void handleSaveBudget(e)}
                className="flex gap-2 rounded-2xl bg-[#1B1B26] p-3"
              >
                <select
                  aria-label="Categoria do orçamento"
                  value={budgetCat}
                  onChange={(e) => setBudgetCat(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl bg-[#242432] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none"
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
                  className="tabular-nums w-24 rounded-xl bg-[#242432] px-2.5 py-2 text-[12px] text-[#F4F4F8] placeholder-[#68687F] outline-none"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="cursor-pointer rounded-xl bg-sky-500/20 px-3 py-2 text-[12px] font-semibold text-sky-200 hover:bg-sky-500/30 disabled:opacity-50"
                >
                  Definir
                </button>
              </form>
            )}

            <div className="flex flex-col gap-3">
              {categoryRows.map((row) => {
                const limit = row.limit;
                const pct =
                  limit && limit > 0
                    ? (row.spent / limit) * 100
                    : summary.expense > 0
                      ? (row.spent / summary.expense) * 100
                      : 0;
                const clamped = Math.min(100, pct);
                const over = limit !== null && pct > 100;
                const warn = limit !== null && pct >= 80 && !over;

                return (
                  <div key={row.category} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="flex items-center gap-2 font-medium text-[#ECECF6]">
                        <span className="text-[#8E8EA6]">
                          <CategoryIcon category={row.category} className="h-3.5 w-3.5" />
                        </span>
                        {over && <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />}
                        <span>{row.category}</span>
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-[11.5px] text-[#9A9AB2]">
                          <strong className="text-[#F4F4F8]">{formatBRL(row.spent)}</strong>
                          {limit !== null ? ` de ${formatBRL(limit)}` : ""}
                        </span>
                        {row.hasBudget && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteBudget(row.category)}
                            aria-label={`Remover orçamento ${row.category}`}
                            className="cursor-pointer text-[#787890] hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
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

              {categoryRows.length === 0 && (
                <p className="rounded-2xl bg-[#1A1A24] py-5 text-center text-[12px] text-[#808098]">
                  Clique em <strong>Orçamento</strong> para definir tetos de gasto por categoria.
                </p>
              )}
            </div>
          </section>

          {/* Card 3: Metas Pessoais (compacto na coluna direita, estilo ref-12) */}
          <GoalsPanel
            goals={goals}
            contributions={goalContributions}
            compact
            onChanged={onChanged}
          />
        </div>
      </div>
    </div>
  );
}
