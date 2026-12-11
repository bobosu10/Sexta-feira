import { useId, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PieChart as PieIcon, TrendingUp } from "lucide-react";
import {
  buildEvolutionSeries,
  calculateCashflowSummary,
  calculatePortfolioSummary,
  formatBRL,
  formatBRLCompact,
  type FinanceInvestment,
  type FinanceSnapshot,
  type FinanceTransaction,
} from "@/lib/financeUtils";

interface FinanceAnalyticsTabProps {
  monthKey: string;
  transactions: FinanceTransaction[];
  investments: FinanceInvestment[];
  snapshots: FinanceSnapshot[];
}

function FinanceTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; name?: string; color?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-white/12 bg-[#14141F]/95 px-3 py-2 text-[12px] shadow-xl backdrop-blur-md">
      {label && <p className="mb-1 text-[11px] font-medium text-[#8E8EA6]">{label}</p>}
      {payload.map((entry, idx) => (
        <div key={idx} className="tabular-nums flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#D2D2E2]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color ?? "var(--chart-sky)" }}
            />
            {entry.name}
          </span>
          <span className="font-semibold text-[#F4F4F8]">
            {typeof entry.value === "number" ? formatBRL(entry.value) : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

export function FinanceAnalyticsTab({
  monthKey,
  transactions,
  investments,
  snapshots,
}: FinanceAnalyticsTabProps) {
  const netWorthGradId = useId();
  const [evolutionMode, setEvolutionMode] = useState<"netWorth" | "cashflow">("netWorth");

  const prefersReducedMotion =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const portfolio = useMemo(() => calculatePortfolioSummary(investments), [investments]);
  const evolutionSeries = useMemo(
    () => buildEvolutionSeries(transactions, investments, snapshots),
    [transactions, investments, snapshots]
  );

  const expenseBreakdown = useMemo(() => {
    const summary = calculateCashflowSummary(transactions, monthKey);
    return Object.entries(summary.expensesByCategory)
      .map(([category, amount]) => ({ category, amount: Number(amount.toFixed(2)) }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, monthKey]);

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Grafico 1: Distribuicao da Carteira (Donut) */}
        <section className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
          <div>
            <h3 className="text-[14.5px] font-semibold text-[#F4F4F8]">
              Distribuição da Carteira
            </h3>
            <p className="text-[11.5px] text-[#84849C]">
              Alocação percentual entre classes de ativos
            </p>
          </div>

          {portfolio.allocation.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.08] text-center text-[12.5px] text-[#7D7D95]">
              <PieIcon className="h-5 w-5 text-sky-400/60" />
              <span>Cadastre ativos na aba Carteira & Metas para ver sua alocação.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                  <PieChart accessibilityLayer>
                    <Pie
                      data={portfolio.allocation}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                      stroke="none"
                      isAnimationActive={!prefersReducedMotion}
                    >
                      {portfolio.allocation.map((entry) => (
                        <Cell key={entry.assetClass} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<FinanceTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="flex flex-col gap-2">
                {portfolio.allocation.map((item) => (
                  <div
                    key={item.assetClass}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.05] bg-[#0B0B12] px-3 py-2 text-[12px]"
                  >
                    <span className="flex items-center gap-2 text-[#E4E4F0]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="tabular-nums text-right">
                      <strong className="text-[#F4F4F8]">{item.pct}%</strong>{" "}
                      <span className="text-[11px] text-[#8A8AA2]">({formatBRL(item.value)})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Grafico 2: Evolucao Patrimonial ou Receitas x Despesas */}
        <section className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[14.5px] font-semibold text-[#F4F4F8]">
                Evolução Patrimonial
              </h3>
              <p className="text-[11.5px] text-[#84849C]">
                {evolutionMode === "netWorth"
                  ? "Patrimônio líquido acumulado (caixa + carteira)"
                  : "Comparativo mensal de receitas e despesas"}
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#0A0A10] p-0.5">
              <button
                type="button"
                onClick={() => setEvolutionMode("netWorth")}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  evolutionMode === "netWorth"
                    ? "bg-sky-500/20 text-sky-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Patrimônio
              </button>
              <button
                type="button"
                onClick={() => setEvolutionMode("cashflow")}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                  evolutionMode === "cashflow"
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Receitas × Despesas
              </button>
            </div>
          </div>

          {evolutionSeries.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/[0.08] text-center text-[12.5px] text-[#7D7D95]">
              <TrendingUp className="h-5 w-5 text-emerald-400/60" />
              <span>Registre lançamentos ou investimentos para acompanhar sua evolução mensal.</span>
            </div>
          ) : (
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                {evolutionMode === "netWorth" ? (
                  <AreaChart
                    data={evolutionSeries}
                    accessibilityLayer
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id={netWorthGradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-sky)" stopOpacity={0.28} />
                        <stop offset="100%" stopColor="var(--chart-sky)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="var(--chart-grid)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ fill: "#8A8AA2", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(v) => formatBRLCompact(v)}
                      tick={{ fill: "#8A8AA2", fontSize: 11 }}
                    />
                    <Tooltip
                      content={<FinanceTooltip />}
                      cursor={{ stroke: "rgba(255,255,255,0.16)" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="netWorth"
                      name="Patrimônio Total"
                      stroke="var(--chart-sky)"
                      strokeWidth={2}
                      fill={`url(#${netWorthGradId})`}
                      isAnimationActive={!prefersReducedMotion}
                      activeDot={{ r: 4, strokeWidth: 0, fill: "var(--chart-sky)" }}
                    />
                  </AreaChart>
                ) : (
                  <BarChart
                    data={evolutionSeries}
                    accessibilityLayer
                    margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 3"
                      stroke="var(--chart-grid)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={8}
                      tick={{ fill: "#8A8AA2", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(v) => formatBRLCompact(v)}
                      tick={{ fill: "#8A8AA2", fontSize: 11 }}
                    />
                    <Tooltip
                      content={<FinanceTooltip />}
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    />
                    <Bar
                      dataKey="income"
                      name="Receitas"
                      fill="var(--chart-emerald)"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={!prefersReducedMotion}
                    />
                    <Bar
                      dataKey="expense"
                      name="Despesas"
                      fill="#FB7185"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={24}
                      isAnimationActive={!prefersReducedMotion}
                    />
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Grafico 3: Despesas por Categoria no mes selecionado */}
      <section className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#111119] p-5">
        <div>
          <h3 className="text-[14.5px] font-semibold text-[#F4F4F8]">
            Despesas por Categoria (Mês Selecionado)
          </h3>
          <p className="text-[11.5px] text-[#84849C]">
            Ranking das maiores categorias de saída
          </p>
        </div>

        {expenseBreakdown.length === 0 ? (
          <div className="flex h-48 w-full items-center justify-center rounded-xl border border-dashed border-white/[0.08] text-[12.5px] text-[#7D7D95]">
            Sem despesas lançadas neste mês.
          </div>
        ) : (
          <div className="h-56 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={210}>
              <BarChart
                data={expenseBreakdown}
                layout="vertical"
                accessibilityLayer
                margin={{ top: 4, right: 16, left: 12, bottom: 4 }}
              >
                <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatBRLCompact(v)}
                  tick={{ fill: "#8A8AA2", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  width={96}
                  tick={{ fill: "#D4D4E4", fontSize: 12 }}
                />
                <Tooltip
                  content={<FinanceTooltip />}
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                />
                <Bar
                  dataKey="amount"
                  name="Despesa"
                  fill="var(--chart-violet)"
                  radius={[0, 6, 6, 0]}
                  maxBarSize={22}
                  isAnimationActive={!prefersReducedMotion}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
