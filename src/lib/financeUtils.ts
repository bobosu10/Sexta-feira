export type TransactionKind = "income" | "expense";

export type AssetClass = "renda_fixa" | "acoes" | "fiis" | "etfs" | "cripto";

export interface FinanceTransaction {
  id: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface FinanceBudget {
  category: string;
  monthlyLimit: number;
  updatedAt: string;
}

export interface FinanceInvestment {
  id: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
  updatedAt: string;
}

export interface FinanceGoal {
  id: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string | null;
  createdAt: string;
}

export interface FinanceSnapshot {
  month: string; // YYYY-MM
  investedTotal: number;
  cashBalance: number;
  netWorth: number;
  updatedAt: string;
}

export const INCOME_CATEGORIES = [
  "Salário",
  "Freelance",
  "Dividendos",
  "Rendimentos",
  "Outros",
] as const;

export const EXPENSE_CATEGORIES = [
  "Moradia",
  "Alimentação",
  "Transporte",
  "Saúde",
  "Lazer",
  "Educação",
  "Assinaturas",
  "Outros",
] as const;

export const ASSET_CLASS_META: Record<
  AssetClass,
  { label: string; color: string; badgeClass: string }
> = {
  renda_fixa: {
    label: "Renda Fixa",
    color: "#10B981",
    badgeClass: "border-emerald-400/35 bg-emerald-500/14 text-emerald-200",
  },
  acoes: {
    label: "Ações",
    color: "#38BDF8",
    badgeClass: "border-sky-400/35 bg-sky-500/14 text-sky-200",
  },
  fiis: {
    label: "FIIs",
    color: "#8B5CF6",
    badgeClass: "border-violet-400/35 bg-violet-500/14 text-violet-200",
  },
  etfs: {
    label: "ETFs",
    color: "#F59E0B",
    badgeClass: "border-amber-400/35 bg-amber-500/14 text-amber-200",
  },
  cripto: {
    label: "Cripto",
    color: "#EC4899",
    badgeClass: "border-pink-400/35 bg-pink-500/14 text-pink-200",
  },
};

export const ASSET_CLASS_ORDER: AssetClass[] = [
  "renda_fixa",
  "acoes",
  "fiis",
  "etfs",
  "cripto",
];

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBRL(value: number): string {
  if (!Number.isFinite(value)) return "R$ 0,00";
  return brlFormatter.format(value);
}

export function formatBRLCompact(value: number): string {
  if (!Number.isFinite(value)) return "R$ 0";
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(".", ",")}k`;
  }
  return `${sign}R$ ${Math.round(abs)}`;
}

export function formatPercent(value: number): string {
  if (!Number.isFinite(value)) return "0,0%";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1).replace(".", ",")}%`;
}

export function createFinanceId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getMonthKey(input: Date | string): string {
  if (typeof input === "string") {
    const match = input.match(/^(\d{4}-\d{2})/);
    if (match) return match[1];
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
    }
    return getMonthKey(new Date());
  }
  return `${input.getFullYear()}-${String(input.getMonth() + 1).padStart(2, "0")}`;
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const d = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1);
  return getMonthKey(d);
}

export function formatMonthTitle(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  return d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

export function formatMonthShort(monthKey: string): string {
  const [yStr, mStr] = monthKey.split("-");
  const d = new Date(Number(yStr), Number(mStr) - 1, 1);
  const mon = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return `${mon}/${String(d.getFullYear()).slice(-2)}`;
}

export function calculateCashflowSummary(
  transactions: FinanceTransaction[],
  monthKey: string
) {
  const monthly = transactions.filter((t) => getMonthKey(t.date) === monthKey);
  let income = 0;
  let expense = 0;
  const expensesByCategory: Record<string, number> = {};

  for (const tx of monthly) {
    if (tx.kind === "income") {
      income += tx.amount;
    } else {
      expense += tx.amount;
      expensesByCategory[tx.category] = (expensesByCategory[tx.category] ?? 0) + tx.amount;
    }
  }

  const balance = income - expense;
  const savingsRatePct = income > 0 ? (balance / income) * 100 : 0;

  return {
    monthlyTransactions: monthly,
    income,
    expense,
    balance,
    savingsRatePct,
    expensesByCategory,
  };
}

export function calculatePositionMetrics(inv: FinanceInvestment) {
  const totalCost = inv.quantity * inv.avgPrice;
  const currentValue = inv.quantity * inv.currentPrice;
  const profitLoss = currentValue - totalCost;
  const profitLossPct = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;
  return { totalCost, currentValue, profitLoss, profitLossPct };
}

export function calculateNewAveragePrice(
  oldQuantity: number,
  oldAvgPrice: number,
  addedQuantity: number,
  buyPrice: number
): { quantity: number; avgPrice: number } {
  const safeOldQty = Math.max(0, oldQuantity);
  const safeAddedQty = Math.max(0, addedQuantity);
  const totalQty = safeOldQty + safeAddedQty;
  if (totalQty <= 0) return { quantity: 0, avgPrice: 0 };
  const totalCost = safeOldQty * Math.max(0, oldAvgPrice) + safeAddedQty * Math.max(0, buyPrice);
  return {
    quantity: Number(totalQty.toFixed(6)),
    avgPrice: Number((totalCost / totalQty).toFixed(4)),
  };
}

export function calculatePortfolioSummary(investments: FinanceInvestment[]) {
  let totalCost = 0;
  let totalValue = 0;
  const valueByClass: Record<AssetClass, number> = {
    renda_fixa: 0,
    acoes: 0,
    fiis: 0,
    etfs: 0,
    cripto: 0,
  };

  for (const inv of investments) {
    const { totalCost: cost, currentValue: val } = calculatePositionMetrics(inv);
    totalCost += cost;
    totalValue += val;
    valueByClass[inv.assetClass] = (valueByClass[inv.assetClass] ?? 0) + val;
  }

  const profitLoss = totalValue - totalCost;
  const profitLossPct = totalCost > 0 ? (profitLoss / totalCost) * 100 : 0;

  const allocation = ASSET_CLASS_ORDER.map((cls) => {
    const value = valueByClass[cls];
    const pct = totalValue > 0 ? (value / totalValue) * 100 : 0;
    return {
      assetClass: cls,
      name: ASSET_CLASS_META[cls].label,
      color: ASSET_CLASS_META[cls].color,
      value: Number(value.toFixed(2)),
      pct: Number(pct.toFixed(1)),
    };
  }).filter((item) => item.value > 0);

  return {
    totalCost,
    totalValue,
    profitLoss,
    profitLossPct,
    allocation,
  };
}

export function calculateGoalProgress(goal: FinanceGoal) {
  const target = Math.max(0, goal.targetAmount);
  const current = Math.max(0, goal.currentAmount);
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  const remaining = Math.max(0, target - current);
  return { pct, remaining };
}

export function calculateTotalCashBalance(transactions: FinanceTransaction[]): number {
  return transactions.reduce(
    (acc, tx) => (tx.kind === "income" ? acc + tx.amount : acc - tx.amount),
    0
  );
}

export interface MonthlyChartPoint {
  month: string;
  label: string;
  income: number;
  expense: number;
  netWorth: number;
  invested: number;
}

export function buildEvolutionSeries(
  transactions: FinanceTransaction[],
  investments: FinanceInvestment[],
  snapshots: FinanceSnapshot[]
): MonthlyChartPoint[] {
  const monthSet = new Set<string>();
  for (const tx of transactions) monthSet.add(getMonthKey(tx.date));
  for (const snap of snapshots) monthSet.add(snap.month);

  const currentMonth = getMonthKey(new Date());
  if (investments.length > 0 || transactions.length > 0) {
    monthSet.add(currentMonth);
  }

  const sortedMonths = Array.from(monthSet).sort((a, b) => a.localeCompare(b)).slice(-12);
  if (sortedMonths.length === 0) return [];

  const snapMap = new Map(snapshots.map((s) => [s.month, s]));
  const currentInvested = calculatePortfolioSummary(investments).totalValue;

  let runningCash = 0;
  return sortedMonths.map((month) => {
    const monthlyTx = transactions.filter((t) => getMonthKey(t.date) === month);
    const income = monthlyTx
      .filter((t) => t.kind === "income")
      .reduce((s, t) => s + t.amount, 0);
    const expense = monthlyTx
      .filter((t) => t.kind === "expense")
      .reduce((s, t) => s + t.amount, 0);
    runningCash += income - expense;

    const snap = snapMap.get(month);
    const invested =
      month === currentMonth ? currentInvested : snap ? snap.investedTotal : currentInvested;
    const netWorth =
      month === currentMonth
        ? Math.max(0, runningCash) + currentInvested
        : snap
          ? snap.netWorth
          : Math.max(0, runningCash) + invested;

    return {
      month,
      label: formatMonthShort(month),
      income: Number(income.toFixed(2)),
      expense: Number(expense.toFixed(2)),
      invested: Number(invested.toFixed(2)),
      netWorth: Number(netWorth.toFixed(2)),
    };
  });
}
