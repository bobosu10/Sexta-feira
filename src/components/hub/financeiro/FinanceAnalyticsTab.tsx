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
    <div className="rounded-2xl bg-[#1B1B27]/95 px-3.5 py-2.5 text-[12px] shadow-2xl backdrop-blur-xl">
      {label && <p className="mb-1 text-[11px] font-medium text-[#9292AA]">{label}</p>}
      {payload.map((entry, idx) => (
        <div key={idx} className="tabular-nums flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#D8D8E6]">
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
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Gráfico 1: Distribuição da Carteira (Donut) */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
          <div>
            <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              Distribuição da Carteira
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8888A0]">
              Alocação percentual entre classes de ativos
            </p>
          </div>

          {portfolio.allocation.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-[#1B1B25] px-4 text-center text-[12.5px] text-[#84849C]">
              <PieIcon className="h-5 w-5 text-sky-400/60" />
              <span>Cadastre ativos na aba Carteira & Metas para ver sua alocação.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-2">
              <div className="relative h-64 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                  <PieChart accessibilityLayer>
                    <Pie
                      data={portfolio.allocation}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={4}
                      cornerRadius={6}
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
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.07em] text-[#8888A0]">
                    Carteira
                  </span>
                  <span className="tabular-nums mt-0.5 text-[14px] font-semibold text-[#F4F4F8]">
                    {formatBRLCompact(portfolio.totalValue)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                {portfolio.allocation.map((item) => (
                  <div
                    key={item.assetClass}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#1C1C26] px-3.5 py-2.5 text-[12px]"
                  >
                    <span className="flex items-center gap-2 text-[#E8E8F4]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="tabular-nums text-right">
                      <strong className="text-[#F4F4F8]">{item.pct}%</strong>{" "}
                      <span className="text-[11px] text-[#8E8EA6]">({formatBRL(item.value)})</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Gráfico 2: Evolução Patrimonial ou Receitas x Despesas */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
                Evolução Patrimonial
              </h3>
              <p className="mt-0.5 text-[12px] text-[#8888A0]">
                {evolutionMode === "netWorth"
                  ? "Patrimônio líquido acumulado (caixa + carteira)"
                  : "Comparativo mensal de receitas e despesas"}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#1E1E29] p-0.5">
              <button
                type="button"
                onClick={() => setEvolutionMode("netWorth")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  evolutionMode === "netWorth"
                    ? "bg-sky-500/22 text-sky-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Patrimônio
              </button>
              <button
                type="button"
                onClick={() => setEvolutionMode("cashflow")}
                className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors ${
                  evolutionMode === "cashflow"
                    ? "bg-emerald-500/22 text-emerald-200"
                    : "text-[#8A8AA2] hover:text-[#E4E4F0]"
                }`}
              >
                Receitas × Despesas
              </button>
            </div>
          </div>

          {evolutionSeries.length === 0 ? (
            <div className="flex h-64 w-full flex-col items-center justify-center gap-2 rounded-2xl bg-[#1B1B25] px-4 text-center text-[12.5px] text-[#84849C]">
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
                        <stop offset="0%" stopColor="var(--chart-sky)" stopOpacity={0.34} />
                        <stop offset="100%" stopColor="var(--chart-sky)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      vertical={false}
                      strokeDasharray="3 4"
                      stroke="rgba(255,255,255,0.06)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(v) => formatBRLCompact(v)}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <Tooltip
                      content={<FinanceTooltip />}
                      cursor={{ stroke: "rgba(255,255,255,0.14)", strokeDasharray: "3 3" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="netWorth"
                      name="Patrimônio Total"
                      stroke="var(--chart-sky)"
                      strokeWidth={2.5}
                      fill={`url(#${netWorthGradId})`}
                      isAnimationActive={!prefersReducedMotion}
                      activeDot={{ r: 5, strokeWidth: 2, stroke: "#15151E", fill: "var(--chart-sky)" }}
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
                      strokeDasharray="3 4"
                      stroke="rgba(255,255,255,0.06)"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      width={64}
                      tickFormatter={(v) => formatBRLCompact(v)}
                      tick={{ fill: "#8E8EA6", fontSize: 11 }}
                    />
                    <Tooltip
                      content={<FinanceTooltip />}
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                    />
                    <Bar
                      dataKey="income"
                      name="Receitas"
                      fill="var(--chart-emerald)"
                      radius={[7, 7, 2, 2]}
                      maxBarSize={24}
                      isAnimationActive={!prefersReducedMotion}
                    />
                    <Bar
                      dataKey="expense"
                      name="Despesas"
                      fill="#FB7185"
                      radius={[7, 7, 2, 2]}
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

      {/* Gráfico 3: Despesas por Categoria no mês selecionado */}
      <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
        <div>
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            Despesas por Categoria (Mês Selecionado)
          </h3>
          <p className="mt-0.5 text-[12px] text-[#8888A0]">
            Ranking das maiores categorias de saída
          </p>
        </div>

        {expenseBreakdown.length === 0 ? (
          <div className="flex h-48 w-full items-center justify-center rounded-2xl bg-[#1B1B25] text-[12.5px] text-[#84849C]">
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
                <CartesianGrid
                  horizontal={false}
                  strokeDasharray="3 4"
                  stroke="rgba(255,255,255,0.06)"
                />
                <XAxis
                  type="number"
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => formatBRLCompact(v)}
                  tick={{ fill: "#8E8EA6", fontSize: 11 }}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  axisLine={false}
                  tickLine={false}
                  width={96}
                  tick={{ fill: "#DCDCE8", fontSize: 12 }}
                />
                <Tooltip
                  content={<FinanceTooltip />}
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                />
                <Bar
                  dataKey="amount"
                  name="Despesa"
                  fill="var(--chart-violet)"
                  radius={[2, 8, 8, 2]}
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
