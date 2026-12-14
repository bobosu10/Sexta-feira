import { useMemo, useState } from "react";
import {
  PiggyBank,
  Plus,
  PlusCircle,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  addGoalContribution,
  applyInvestmentContribution,
  deleteFinanceGoal,
  deleteFinanceInvestment,
  saveFinanceGoal,
  saveFinanceInvestment,
} from "@/lib/financeDb";
import {
  ASSET_CLASS_META,
  ASSET_CLASS_ORDER,
  calculateGoalProgress,
  calculatePortfolioSummary,
  calculatePositionMetrics,
  formatBRL,
  formatPercent,
  type AssetClass,
  type FinanceGoal,
  type FinanceInvestment,
} from "@/lib/financeUtils";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

interface PortfolioTabProps {
  investments: FinanceInvestment[];
  goals: FinanceGoal[];
  onChanged: () => Promise<void>;
}

export function PortfolioTab({ investments, goals, onChanged }: PortfolioTabProps) {
  const muted = useAssistantStore((s) => s.muted);

  // Formulário de novo ativo
  const [assetClass, setAssetClass] = useState<AssetClass>("renda_fixa");
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [avgPrice, setAvgPrice] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");

  // Aporte rápido em ativo existente (recalcula preço médio)
  const [contribId, setContribId] = useState<string | null>(null);
  const [contribQty, setContribQty] = useState("");
  const [contribPrice, setContribPrice] = useState("");

  // Formulário de metas patrimoniais
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("0");
  const [goalDeadline, setGoalDeadline] = useState("");
  const [goalDepositMap, setGoalDepositMap] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const portfolio = useMemo(() => calculatePortfolioSummary(investments), [investments]);

  const handleAddInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const qty = Number.parseFloat(quantity.replace(",", "."));
      const avg = Number.parseFloat(avgPrice.replace(",", "."));
      const cur = currentPrice.trim()
        ? Number.parseFloat(currentPrice.replace(",", "."))
        : avg;

      const saved = await saveFinanceInvestment({
        symbol,
        name: name.trim() || symbol,
        assetClass,
        quantity: qty,
        avgPrice: avg,
        currentPrice: cur,
      });

      setSymbol("");
      setName("");
      setQuantity("1");
      setAvgPrice("");
      setCurrentPrice("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({ kind: "ok", text: `Ativo ${saved.symbol} salvo na carteira.` });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar ativo.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmContribution = async (inv: FinanceInvestment) => {
    setBusy(true);
    setFeedback(null);
    try {
      const addQty = Number.parseFloat(contribQty.replace(",", "."));
      const buyPrice = Number.parseFloat(contribPrice.replace(",", "."));
      const updated = await applyInvestmentContribution(inv, addQty, buyPrice);
      setContribId(null);
      setContribQty("");
      setContribPrice("");
      await onChanged();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `Aporte aplicado em ${updated.symbol}. Novo preço médio: ${formatBRL(updated.avgPrice)}.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao aplicar aporte.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteInvestment = async (id: string) => {
    setBusy(true);
    try {
      await deleteFinanceInvestment(id);
      await onChanged();
      soundEngine.play("close", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao excluir ativo.",
      });
    } finally {
      setBusy(false);
    }
  };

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
      });
      setGoalTitle("");
      setGoalTarget("");
      setGoalCurrent("0");
      setGoalDeadline("");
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
      await addGoalContribution(goal, val);
      setGoalDepositMap((prev) => ({ ...prev, [goal.id]: "" }));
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
    <div className="flex flex-col gap-5">
      {/* KPIs da Carteira */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Valor atual da carteira</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
              <PiggyBank className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
            {formatBRL(portfolio.totalValue)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">
            {investments.length} {investments.length === 1 ? "ativo" : "ativos"} em custódia
          </p>
        </div>

        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Custo total (preço médio)</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-nums mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#DFDFE9]">
            {formatBRL(portfolio.totalCost)}
          </p>
          <p className="mt-1 text-[11.5px] text-[#7E7E96]">Capital efetivamente aplicado</p>
        </div>

        <div className="rounded-3xl bg-[#15151E] p-5">
          <div className="flex items-center justify-between text-[#9292AA]">
            <span className="text-[12.5px] font-medium">Rentabilidade acumulada</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <Target className="h-4 w-4" />
            </span>
          </div>
          <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
            <p
              className={`tabular-nums text-2xl font-semibold tracking-[-0.03em] ${
                portfolio.profitLoss >= 0 ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              {portfolio.profitLoss >= 0 ? "+" : ""}
              {formatBRL(portfolio.profitLoss)}
            </p>
            <span
              className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                portfolio.profitLossPct >= 0
                  ? "bg-emerald-500/16 text-emerald-300"
                  : "bg-rose-500/16 text-rose-300"
              }`}
            >
              {formatPercent(portfolio.profitLossPct)}
            </span>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-[12.5px] ${
            feedback.kind === "ok"
              ? "bg-emerald-500/12 text-emerald-200"
              : "bg-rose-500/12 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Carteira: Formulário + Lista */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={(e) => void handleAddInvestment(e)}
          className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6 lg:col-span-5"
        >
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            Adicionar Ativo à Carteira
          </h3>

          <div className="flex flex-wrap gap-1.5">
            {ASSET_CLASS_ORDER.map((cls) => {
              const meta = ASSET_CLASS_META[cls];
              const active = assetClass === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => {
                    setAssetClass(cls);
                    soundEngine.play("tick", muted);
                  }}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-all ${
                    active
                      ? meta.badgeClass
                      : "bg-[#1E1E29] text-[#8E8EA6] hover:bg-[#262635] hover:text-[#E4E4F0]"
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="text"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="Código (ex.: PETR4, BTC)"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] uppercase text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/40"
            />
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome (ex.: Petrobras)"
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/40"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[#8E8EA6]">Qtd.</span>
              <input
                type="number"
                step="any"
                min="0.000001"
                aria-label="Quantidade do ativo"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[#8E8EA6]">Preço Médio</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                aria-label="Preço médio em reais"
                value={avgPrice}
                onChange={(e) => setAvgPrice(e.target.value)}
                placeholder="R$"
                className="tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-[#8E8EA6]">Cotação Atual</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                aria-label="Cotação atual em reais"
                value={currentPrice}
                onChange={(e) => setCurrentPrice(e.target.value)}
                placeholder="R$"
                className="tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/40"
              />
            </label>
          </div>

          <LiquidGlassButton
            type="submit"
            variant="emerald"
            disabled={busy}
            className="mt-1 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar ativo</span>
          </LiquidGlassButton>
        </form>

        {/* Posições na carteira */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-7">
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            Posições na Carteira ({investments.length})
          </h3>

          <div className="flex flex-col gap-2.5">
            {investments.map((inv) => {
              const meta = ASSET_CLASS_META[inv.assetClass];
              const metrics = calculatePositionMetrics(inv);
              const isContributing = contribId === inv.id;

              return (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 rounded-2xl bg-[#1C1C26] p-4 transition-colors hover:bg-[#21212E]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14.5px] font-bold tracking-[-0.01em] text-[#F4F4F8]">
                          {inv.symbol}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="truncate text-[12px] text-[#8E8EA6]">{inv.name}</span>
                      </div>
                      <p className="tabular-nums mt-1 text-[11.5px] text-[#84849C]">
                        Qtd: {inv.quantity} · PM: {formatBRL(inv.avgPrice)} · Atual:{" "}
                        {formatBRL(inv.currentPrice)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="tabular-nums text-right">
                        <p className="text-[14px] font-semibold text-[#F4F4F8]">
                          {formatBRL(metrics.currentValue)}
                        </p>
                        <p
                          className={`text-[11px] font-medium ${
                            metrics.profitLoss >= 0 ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {formatPercent(metrics.profitLossPct)} ({metrics.profitLoss >= 0 ? "+" : ""}
                          {formatBRL(metrics.profitLoss)})
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setContribId(isContributing ? null : inv.id);
                          setContribQty("");
                          setContribPrice(String(inv.currentPrice));
                        }}
                        title="Registrar novo aporte (recalcula preço médio)"
                        aria-label={`Aportar em ${inv.symbol}`}
                        className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-emerald-500/16 px-3 text-[11.5px] font-medium text-emerald-200 transition-colors hover:bg-emerald-500/26 active:scale-95"
                      >
                        <PlusCircle className="h-3.5 w-3.5" />
                        <span>Aporte</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeleteInvestment(inv.id)}
                        aria-label={`Excluir ativo ${inv.symbol}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#787890] transition-colors hover:bg-rose-500/16 hover:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isContributing && (
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-[#15151E] p-3">
                      <input
                        type="number"
                        step="any"
                        min="0.000001"
                        aria-label={`Quantidade do aporte em ${inv.symbol}`}
                        value={contribQty}
                        onChange={(e) => setContribQty(e.target.value)}
                        placeholder="Qtd. comprada"
                        className="tabular-nums w-32 rounded-xl bg-[#222230] px-3 py-1.5 text-[12px] text-[#F4F4F8] outline-none"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        aria-label={`Preço do aporte em ${inv.symbol}`}
                        value={contribPrice}
                        onChange={(e) => setContribPrice(e.target.value)}
                        placeholder="Preço unitário R$"
                        className="tabular-nums w-36 rounded-xl bg-[#222230] px-3 py-1.5 text-[12px] text-[#F4F4F8] outline-none"
                      />
                      <LiquidGlassButton
                        variant="emerald"
                        disabled={busy}
                        onClick={() => void handleConfirmContribution(inv)}
                        className="inline-flex h-8 items-center rounded-full px-3.5 text-[11.5px] font-semibold"
                      >
                        Confirmar aporte
                      </LiquidGlassButton>
                    </div>
                  )}
                </div>
              );
            })}

            {investments.length === 0 && (
              <div className="rounded-2xl bg-[#1A1A24] py-10 text-center text-[12.5px] text-[#84849C]">
                Nenhum ativo cadastrado ainda. Adicione Renda Fixa, Ações, FIIs, ETFs ou Cripto ao
                lado.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Metas Patrimoniais */}
      <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
        <div>
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            Metas Patrimoniais ({goals.length})
          </h3>
          <p className="mt-0.5 text-[12px] text-[#8888A0]">
            Acompanhe reserva de emergência, liberdade financeira e objetivos de médio prazo
          </p>
        </div>

        <form onSubmit={(e) => void handleAddGoal(e)} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder="Nome da meta (ex.: Reserva de Emergência)"
            className="rounded-2xl bg-[#1E1E29] px-4 py-2.5 text-[12.5px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/40 sm:col-span-4"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            aria-label="Valor alvo da meta"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder="Meta R$"
            className="tabular-nums rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 sm:col-span-2"
          />
          <input
            type="number"
            step="0.01"
            min="0"
            aria-label="Valor atual da meta"
            value={goalCurrent}
            onChange={(e) => setGoalCurrent(e.target.value)}
            placeholder="Atual R$"
            className="tabular-nums rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 sm:col-span-2"
          />
          <input
            type="date"
            aria-label="Prazo da meta"
            value={goalDeadline}
            onChange={(e) => setGoalDeadline(e.target.value)}
            className="tabular-nums rounded-2xl bg-[#1E1E29] px-3 py-2.5 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/40 sm:col-span-2"
          />
          <LiquidGlassButton
            type="submit"
            variant="accent"
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold sm:col-span-2"
          >
            <Target className="h-3.5 w-3.5" />
            <span>Criar meta</span>
          </LiquidGlassButton>
        </form>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {goals.map((g) => {
            const { pct, remaining } = calculateGoalProgress(g);
            return (
              <div
                key={g.id}
                className="flex flex-col gap-3 rounded-2xl bg-[#1C1C26] p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[14px] font-semibold text-[#F4F4F8]">{g.title}</p>
                    <p className="tabular-nums mt-0.5 text-[11.5px] text-[#8E8EA6]">
                      {formatBRL(g.currentAmount)} de {formatBRL(g.targetAmount)}
                      {g.deadline ? ` · Prazo: ${g.deadline}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums rounded-full bg-violet-500/18 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                      {pct.toFixed(0)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteGoal(g.id)}
                      aria-label={`Excluir meta ${g.title}`}
                      className="cursor-pointer text-[#787890] hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="tabular-nums text-[11.5px] text-[#84849C]">
                    {remaining > 0 ? `Faltam ${formatBRL(remaining)}` : "Meta atingida!"}
                  </span>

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
                      className="tabular-nums w-24 rounded-full bg-[#242432] px-3 py-1 text-[11.5px] text-[#F4F4F8] outline-none"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDepositGoal(g)}
                      className="cursor-pointer rounded-full bg-violet-500/20 px-3 py-1 text-[11.5px] font-medium text-violet-200 transition-colors hover:bg-violet-500/30 disabled:opacity-50"
                    >
                      Aportar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
