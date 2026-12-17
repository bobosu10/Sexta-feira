export type TransactionKind = "income" | "expense";

export type TransactionStatus = "paid" | "pending";

export type AssetClass = "renda_fixa" | "acoes" | "fiis" | "etfs" | "cripto";

export type CardBrand = "mastercard" | "visa" | "elo" | "amex" | "hipercard";

export type CardTheme =
  | "nubank_purple"
  | "nubank_business"
  | "inter_orange"
  | "itau_blue"
  | "c6_carbon"
  | "emerald_black"
  | "violet_glow";

export type GoalCategory =
  | "reserva"
  | "viagem"
  | "casa"
  | "carro"
  | "estudos"
  | "personalizada";

export type BankProvider = "manual_import" | "pluggy" | "belvo";

export type BankAccountType = "checking" | "savings" | "credit" | "investment";

export interface FinanceTransaction {
  id: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string; // YYYY-MM-DD
  status?: TransactionStatus;
  cardId?: string | null;
  invoiceMonth?: string | null; // YYYY-MM
  bankAccountId?: string | null;
  externalHash?: string | null;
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
  category?: GoalCategory;
  accentColor?: string;
  notes?: string;
  createdAt: string;
}

export interface FinanceGoalContribution {
  id: string;
  goalId: string;
  amount: number;
  note: string;
  contributedAt: string;
}

export interface FinanceCard {
  id: string;
  name: string;
  holderName: string;
  brand: CardBrand;
  issuer: string;
  last4: string;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  theme: CardTheme;
  isBusiness: boolean;
  createdAt: string;
}

export interface FinanceBankAccount {
  id: string;
  provider: BankProvider;
  institutionName: string;
  accountName: string;
  accountType: BankAccountType;
  balance: number;
  currency: string;
  externalItemId?: string | null;
  externalAccountId?: string | null;
  lastSyncAt?: string | null;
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

export const CARD_BRAND_LABELS: Record<CardBrand, string> = {
  mastercard: "Mastercard",
  visa: "Visa",
  elo: "Elo",
  amex: "Amex",
  hipercard: "Hipercard",
};

export const CARD_THEME_META: Record<
  CardTheme,
  {
    label: string;
    issuerShort: string;
    gradient: string;
    accentHex: string;
  }
> = {
  nubank_purple: {
    label: "Roxo (Nubank)",
    issuerShort: "nu",
    gradient: "linear-gradient(135deg, #8A05BE 0%, #6D28D9 52%, #4C1D95 100%)",
    accentHex: "#A855F7",
  },
  nubank_business: {
    label: "Grafite Empresa",
    issuerShort: "nu",
    gradient: "linear-gradient(135deg, #4B5563 0%, #374151 55%, #1F2937 100%)",
    accentHex: "#9CA3AF",
  },
  inter_orange: {
    label: "Laranja (Inter)",
    issuerShort: "inter",
    gradient: "linear-gradient(135deg, #FF7A00 0%, #EA580C 58%, #9A3412 100%)",
    accentHex: "#FB923C",
  },
  itau_blue: {
    label: "Azul (Itaú)",
    issuerShort: "Itaú",
    gradient: "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 58%, #172554 100%)",
    accentHex: "#60A5FA",
  },
  c6_carbon: {
    label: "Carbono (C6 / Black)",
    issuerShort: "C6",
    gradient: "linear-gradient(135deg, #27272A 0%, #18181B 55%, #09090B 100%)",
    accentHex: "#A1A1AA",
  },
  emerald_black: {
    label: "Esmeralda",
    issuerShort: "SF",
    gradient: "linear-gradient(135deg, #059669 0%, #065F46 58%, #022C22 100%)",
    accentHex: "#34D399",
  },
  violet_glow: {
    label: "Sexta-Feira Violeta",
    issuerShort: "SF",
    gradient: "linear-gradient(135deg, #7C3AED 0%, #4F46E5 55%, #312E81 100%)",
    accentHex: "#8B5CF6",
  },
};

export const GOAL_CATEGORY_META: Record<
  GoalCategory,
  {
    label: string;
    color: string;
    bgClass: string;
    description: string;
  }
> = {
  reserva: {
    label: "Reserva de Emergência",
    color: "#10B981",
    bgClass: "bg-emerald-500/16 text-emerald-300",
    description: "Segurança financeira de 6 a 12 meses",
  },
  casa: {
    label: "Casa / Imóvel",
    color: "#8B5CF6",
    bgClass: "bg-violet-500/16 text-violet-300",
    description: "Entrada, reforma ou imóvel próprio",
  },
  carro: {
    label: "Carro / Veículo",
    color: "#38BDF8",
    bgClass: "bg-sky-500/16 text-sky-300",
    description: "Compra ou troca de veículo",
  },
  viagem: {
    label: "Viagem",
    color: "#F59E0B",
    bgClass: "bg-amber-500/16 text-amber-300",
    description: "Férias, intercâmbio ou destino dos sonhos",
  },
  estudos: {
    label: "Estudos",
    color: "#EC4899",
    bgClass: "bg-pink-500/16 text-pink-300",
    description: "Cursos, pós-graduação ou certificações",
  },
  personalizada: {
    label: "Personalizada",
    color: "#A78BFA",
    bgClass: "bg-violet-500/16 text-violet-200",
    description: "Objetivo livre sob medida",
  },
};

export const GOAL_CATEGORY_ORDER: GoalCategory[] = [
  "reserva",
  "casa",
  "carro",
  "viagem",
  "estudos",
  "personalizada",
];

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

export function formatMonthBadge(monthKey: string, referenceYear?: number): string {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const d = new Date(y, Number(mStr) - 1, 1);
  const raw = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  const cap = raw.charAt(0).toUpperCase() + raw.slice(1);
  if (referenceYear != null && y === referenceYear) {
    return cap;
  }
  return `${cap} ${String(y).slice(-2)}`;
}

export function formatShortBrDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const d = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const mon = d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return `${Number(match[3])} de ${mon}.`;
}

export function getDaysInMonth(monthKey: string): number {
  const [yStr, mStr] = monthKey.split("-");
  return new Date(Number(yStr), Number(mStr), 0).getDate();
}

export interface DailyCashflowPoint {
  day: number;
  date: string;
  income: number;
  expense: number;
}

export function calculateDailyCashflowSeries(
  transactions: FinanceTransaction[],
  monthKey: string
): DailyCashflowPoint[] {
  const totalDays = getDaysInMonth(monthKey);
  const map = new Map<number, { income: number; expense: number }>();

  for (const tx of transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    const match = tx.date.match(/^\d{4}-\d{2}-(\d{2})/);
    const day = match ? Number(match[1]) : 1;
    if (day < 1 || day > totalDays) continue;
    const current = map.get(day) ?? { income: 0, expense: 0 };
    if (tx.kind === "income") {
      current.income += tx.amount;
    } else {
      current.expense += tx.amount;
    }
    map.set(day, current);
  }

  const points: DailyCashflowPoint[] = [];
  for (let day = 1; day <= totalDays; day += 1) {
    const agg = map.get(day);
    points.push({
      day,
      date: `${monthKey}-${String(day).padStart(2, "0")}`,
      income: Number((agg?.income ?? 0).toFixed(2)),
      expense: Number((agg?.expense ?? 0).toFixed(2)),
    });
  }
  return points;
}

export function calculateCashflowSummary(
  transactions: FinanceTransaction[],
  monthKey: string
) {
  const monthly = transactions.filter((t) => getMonthKey(t.date) === monthKey);
  let income = 0;
  let expense = 0;
  let pendingExpense = 0;
  let paidExpense = 0;
  const expensesByCategory: Record<string, number> = {};

  for (const tx of monthly) {
    if (tx.kind === "income") {
      income += tx.amount;
    } else {
      expense += tx.amount;
      if (tx.status === "pending") {
        pendingExpense += tx.amount;
      } else {
        paidExpense += tx.amount;
      }
      expensesByCategory[tx.category] = (expensesByCategory[tx.category] ?? 0) + tx.amount;
    }
  }

  const balance = income - expense;
  const savingsRatePct = income > 0 ? (balance / income) * 100 : 0;

  return {
    monthlyTransactions: monthly,
    income,
    expense,
    pendingExpense,
    paidExpense,
    balance,
    savingsRatePct,
    expensesByCategory,
  };
}

/* ================= CARTÕES & PRÓXIMAS FATURAS ================= */

export function computeInvoiceMonthForDate(dateStr: string, closingDay: number): string {
  const baseMonth = getMonthKey(dateStr);
  const dayMatch = dateStr.match(/^\d{4}-\d{2}-(\d{2})/);
  const day = dayMatch ? Number(dayMatch[1]) : 1;
  const safeClosing = Math.max(1, Math.min(31, Math.round(closingDay)));
  return day >= safeClosing ? shiftMonthKey(baseMonth, 1) : baseMonth;
}

export interface UpcomingCardInvoice {
  monthKey: string;
  label: string;
  total: number;
  pendingTotal: number;
  itemsCount: number;
  isPaid: boolean;
}

export interface CardInvoiceSummary {
  card: FinanceCard;
  currentMonthKey: string;
  currentInvoiceTotal: number;
  currentPendingTotal: number;
  usedLimit: number;
  availableLimit: number;
  limitUsagePct: number;
  dueDateLabel: string;
  items: FinanceTransaction[];
  upcomingInvoices: UpcomingCardInvoice[];
}

export function calculateCardInvoiceSummary(
  card: FinanceCard,
  transactions: FinanceTransaction[],
  monthKey: string,
  upcomingCount = 4
): CardInvoiceSummary {
  const cardExpenses = transactions.filter(
    (t) => t.kind === "expense" && t.cardId === card.id
  );

  const txInvoiceMonth = (t: FinanceTransaction) =>
    t.invoiceMonth || computeInvoiceMonthForDate(t.date, card.closingDay);

  const items = cardExpenses.filter((t) => txInvoiceMonth(t) === monthKey);
  const currentInvoiceTotal = items.reduce((sum, t) => sum + t.amount, 0);
  const currentPendingTotal = items
    .filter((t) => t.status === "pending")
    .reduce((sum, t) => sum + t.amount, 0);

  // Limite utilizado = soma de despesas em aberto (ou lançamentos da fatura atual e futuras)
  const usedLimit = cardExpenses
    .filter((t) => t.status === "pending" || txInvoiceMonth(t) >= monthKey)
    .reduce((sum, t) => sum + t.amount, 0);
  const availableLimit = Math.max(0, card.creditLimit - usedLimit);
  const limitUsagePct =
    card.creditLimit > 0 ? Math.min(100, (usedLimit / card.creditLimit) * 100) : 0;

  const [refYearStr, refMonthStr] = monthKey.split("-");
  const refYear = Number(refYearStr);
  const dueDateLabel = `${String(Math.max(1, Math.min(31, card.dueDay))).padStart(2, "0")}/${refMonthStr}`;

  const upcomingInvoices: UpcomingCardInvoice[] = [];
  for (let i = 0; i < upcomingCount; i += 1) {
    const mKey = shiftMonthKey(monthKey, i);
    const mItems = cardExpenses.filter((t) => txInvoiceMonth(t) === mKey);
    const total = mItems.reduce((sum, t) => sum + t.amount, 0);
    const pendingTotal = mItems
      .filter((t) => t.status === "pending")
      .reduce((sum, t) => sum + t.amount, 0);
    upcomingInvoices.push({
      monthKey: mKey,
      label: formatMonthBadge(mKey, refYear),
      total: Number(total.toFixed(2)),
      pendingTotal: Number(pendingTotal.toFixed(2)),
      itemsCount: mItems.length,
      isPaid: mItems.length > 0 && pendingTotal === 0,
    });
  }

  return {
    card,
    currentMonthKey: monthKey,
    currentInvoiceTotal: Number(currentInvoiceTotal.toFixed(2)),
    currentPendingTotal: Number(currentPendingTotal.toFixed(2)),
    usedLimit: Number(usedLimit.toFixed(2)),
    availableLimit: Number(availableLimit.toFixed(2)),
    limitUsagePct: Number(limitUsagePct.toFixed(1)),
    dueDateLabel,
    items,
    upcomingInvoices,
  };
}

/* ================= INVESTIMENTOS ================= */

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

/* ================= METAS PESSOAIS ================= */

export function calculateGoalProgress(goal: FinanceGoal, now = new Date()) {
  const target = Math.max(0, goal.targetAmount);
  const current = Math.max(0, goal.currentAmount);
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  const remaining = Math.max(0, target - current);

  let monthsRemaining: number | null = null;
  let recommendedMonthlyAmount: number | null = null;

  if (goal.deadline) {
    const match = goal.deadline.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const targetDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
      const diffMs = targetDate.getTime() - now.getTime();
      if (diffMs > 0) {
        const diffMonths = Math.max(
          1,
          Math.ceil(diffMs / (1000 * 60 * 60 * 24 * 30.4375))
        );
        monthsRemaining = diffMonths;
        recommendedMonthlyAmount =
          remaining > 0 ? Number((remaining / diffMonths).toFixed(2)) : 0;
      } else {
        monthsRemaining = 0;
        recommendedMonthlyAmount = remaining > 0 ? Number(remaining.toFixed(2)) : 0;
      }
    }
  }

  return { pct, remaining, monthsRemaining, recommendedMonthlyAmount };
}

export function calculateTotalCashBalance(transactions: FinanceTransaction[]): number {
  return transactions.reduce(
    (acc, tx) => (tx.kind === "income" ? acc + tx.amount : acc - tx.amount),
    0
  );
}

export function calculateSyncedBankBalance(accounts: FinanceBankAccount[]): number {
  return accounts
    .filter((a) => a.accountType !== "credit")
    .reduce((sum, a) => sum + (Number.isFinite(a.balance) ? a.balance : 0), 0);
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
