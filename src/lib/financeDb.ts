import { getDb } from "./database";
import {
  ASSET_CLASS_META,
  calculateNewAveragePrice,
  createFinanceId,
  getMonthKey,
  type AssetClass,
  type FinanceBudget,
  type FinanceGoal,
  type FinanceInvestment,
  type FinanceSnapshot,
  type FinanceTransaction,
  type TransactionKind,
} from "./financeUtils";

const LOCAL_FINANCE_KEY = "sexta_feira_finance_v1";

interface LocalFinanceStore {
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  investments: FinanceInvestment[];
  goals: FinanceGoal[];
  snapshots: FinanceSnapshot[];
}

function readLocalStore(): LocalFinanceStore {
  if (typeof window === "undefined") {
    return { transactions: [], budgets: [], investments: [], goals: [], snapshots: [] };
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_FINANCE_KEY);
    if (!raw) {
      return { transactions: [], budgets: [], investments: [], goals: [], snapshots: [] };
    }
    const parsed = JSON.parse(raw) as Partial<LocalFinanceStore>;
    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
      investments: Array.isArray(parsed.investments) ? parsed.investments : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
    };
  } catch {
    return { transactions: [], budgets: [], investments: [], goals: [], snapshots: [] };
  }
}

function writeLocalStore(store: LocalFinanceStore): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_FINANCE_KEY, JSON.stringify(store));
}

function normalizeAssetClass(raw: string): AssetClass {
  if (raw in ASSET_CLASS_META) return raw as AssetClass;
  return "renda_fixa";
}

/* ================= TRANSAÇÕES (FLUXO DE CAIXA) ================= */

export interface SaveTransactionInput {
  id?: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string;
}

interface TransactionRow {
  id: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string;
  created_at: string;
}

export async function listFinanceTransactions(): Promise<FinanceTransaction[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().transactions.sort((a, b) => b.date.localeCompare(a.date));
  }
  const rows = await db.select<TransactionRow[]>(
    `SELECT id, kind, category, description, amount, date, created_at
     FROM finance_transactions
     ORDER BY date DESC, created_at DESC`
  );
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    category: r.category,
    description: r.description,
    amount: Number(r.amount),
    date: r.date,
    createdAt: r.created_at,
  }));
}

export async function saveFinanceTransaction(
  input: SaveTransactionInput
): Promise<FinanceTransaction> {
  const description = input.description.trim();
  if (!description) throw new Error("Informe a descrição do lançamento.");
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("Informe um valor maior que zero.");
  }

  const now = new Date().toISOString();
  const id = input.id ?? createFinanceId("tx");
  const entry: FinanceTransaction = {
    id,
    kind: input.kind,
    category: input.category.trim() || "Outros",
    description,
    amount: Number(input.amount.toFixed(2)),
    date: input.date || now.slice(0, 10),
    createdAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.transactions.some((t) => t.id === id);
    const next = exists
      ? store.transactions.map((t) => (t.id === id ? entry : t))
      : [entry, ...store.transactions];
    writeLocalStore({ ...store, transactions: next });
    return entry;
  }

  await db.execute(
    `INSERT INTO finance_transactions (id, kind, category, description, amount, date, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT(id) DO UPDATE SET
       kind = excluded.kind,
       category = excluded.category,
       description = excluded.description,
       amount = excluded.amount,
       date = excluded.date`,
    [entry.id, entry.kind, entry.category, entry.description, entry.amount, entry.date, entry.createdAt]
  );

  return entry;
}

export async function deleteFinanceTransaction(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      transactions: store.transactions.filter((t) => t.id !== id),
    });
    return;
  }
  await db.execute("DELETE FROM finance_transactions WHERE id = $1", [id]);
}

/* ================= ORÇAMENTO MENSAL ================= */

interface BudgetRow {
  category: string;
  monthly_limit: number;
  updated_at: string;
}

export async function listFinanceBudgets(): Promise<FinanceBudget[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().budgets.sort((a, b) => a.category.localeCompare(b.category, "pt-BR"));
  }
  const rows = await db.select<BudgetRow[]>(
    "SELECT category, monthly_limit, updated_at FROM finance_budgets ORDER BY category ASC"
  );
  return rows.map((r) => ({
    category: r.category,
    monthlyLimit: Number(r.monthly_limit),
    updatedAt: r.updated_at,
  }));
}

export async function saveFinanceBudget(
  category: string,
  monthlyLimit: number
): Promise<FinanceBudget> {
  const trimmed = category.trim();
  if (!trimmed) throw new Error("Selecione uma categoria para o orçamento.");
  if (!Number.isFinite(monthlyLimit) || monthlyLimit <= 0) {
    throw new Error("Informe um limite mensal maior que zero.");
  }

  const now = new Date().toISOString();
  const budget: FinanceBudget = {
    category: trimmed,
    monthlyLimit: Number(monthlyLimit.toFixed(2)),
    updatedAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.budgets.some((b) => b.category === trimmed);
    const next = exists
      ? store.budgets.map((b) => (b.category === trimmed ? budget : b))
      : [...store.budgets, budget];
    writeLocalStore({ ...store, budgets: next });
    return budget;
  }

  await db.execute(
    `INSERT INTO finance_budgets (category, monthly_limit, updated_at)
     VALUES ($1, $2, $3)
     ON CONFLICT(category) DO UPDATE SET
       monthly_limit = excluded.monthly_limit,
       updated_at = excluded.updated_at`,
    [budget.category, budget.monthlyLimit, budget.updatedAt]
  );
  return budget;
}

export async function deleteFinanceBudget(category: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      budgets: store.budgets.filter((b) => b.category !== category),
    });
    return;
  }
  await db.execute("DELETE FROM finance_budgets WHERE category = $1", [category]);
}

/* ================= CARTEIRA DE INVESTIMENTOS ================= */

export interface SaveInvestmentInput {
  id?: string;
  symbol: string;
  name: string;
  assetClass: AssetClass;
  quantity: number;
  avgPrice: number;
  currentPrice: number;
}

interface InvestmentRow {
  id: string;
  symbol: string;
  name: string;
  asset_class: string;
  quantity: number;
  avg_price: number;
  current_price: number;
  updated_at: string;
}

export async function listFinanceInvestments(): Promise<FinanceInvestment[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().investments.sort((a, b) =>
      b.quantity * b.currentPrice - a.quantity * a.currentPrice
    );
  }
  const rows = await db.select<InvestmentRow[]>(
    `SELECT id, symbol, name, asset_class, quantity, avg_price, current_price, updated_at
     FROM finance_investments
     ORDER BY (quantity * current_price) DESC`
  );
  return rows.map((r) => ({
    id: r.id,
    symbol: r.symbol,
    name: r.name,
    assetClass: normalizeAssetClass(r.asset_class),
    quantity: Number(r.quantity),
    avgPrice: Number(r.avg_price),
    currentPrice: Number(r.current_price),
    updatedAt: r.updated_at,
  }));
}

export async function saveFinanceInvestment(
  input: SaveInvestmentInput
): Promise<FinanceInvestment> {
  const symbol = input.symbol.trim().toUpperCase();
  if (!symbol) throw new Error("Informe o código/ticker do ativo (ex.: PETR4, MXRF11, CDB).");
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new Error("Informe uma quantidade maior que zero.");
  }
  if (!Number.isFinite(input.avgPrice) || input.avgPrice <= 0) {
    throw new Error("Informe um preço médio maior que zero.");
  }

  const now = new Date().toISOString();
  const id = input.id ?? createFinanceId("inv");
  const currentPrice =
    Number.isFinite(input.currentPrice) && input.currentPrice > 0
      ? input.currentPrice
      : input.avgPrice;

  const item: FinanceInvestment = {
    id,
    symbol,
    name: input.name.trim() || symbol,
    assetClass: normalizeAssetClass(input.assetClass),
    quantity: Number(input.quantity.toFixed(6)),
    avgPrice: Number(input.avgPrice.toFixed(4)),
    currentPrice: Number(currentPrice.toFixed(4)),
    updatedAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.investments.some((i) => i.id === id);
    const next = exists
      ? store.investments.map((i) => (i.id === id ? item : i))
      : [item, ...store.investments];
    writeLocalStore({ ...store, investments: next });
    return item;
  }

  await db.execute(
    `INSERT INTO finance_investments (id, symbol, name, asset_class, quantity, avg_price, current_price, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT(id) DO UPDATE SET
       symbol = excluded.symbol,
       name = excluded.name,
       asset_class = excluded.asset_class,
       quantity = excluded.quantity,
       avg_price = excluded.avg_price,
       current_price = excluded.current_price,
       updated_at = excluded.updated_at`,
    [
      item.id,
      item.symbol,
      item.name,
      item.assetClass,
      item.quantity,
      item.avgPrice,
      item.currentPrice,
      item.updatedAt,
    ]
  );
  return item;
}

export async function applyInvestmentContribution(
  existing: FinanceInvestment,
  addedQuantity: number,
  buyPrice: number
): Promise<FinanceInvestment> {
  if (!Number.isFinite(addedQuantity) || addedQuantity <= 0) {
    throw new Error("Informe a quantidade aportada maior que zero.");
  }
  if (!Number.isFinite(buyPrice) || buyPrice <= 0) {
    throw new Error("Informe o preço unitário do aporte.");
  }
  const updated = calculateNewAveragePrice(
    existing.quantity,
    existing.avgPrice,
    addedQuantity,
    buyPrice
  );
  return saveFinanceInvestment({
    id: existing.id,
    symbol: existing.symbol,
    name: existing.name,
    assetClass: existing.assetClass,
    quantity: updated.quantity,
    avgPrice: updated.avgPrice,
    currentPrice: buyPrice,
  });
}

export async function deleteFinanceInvestment(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      investments: store.investments.filter((i) => i.id !== id),
    });
    return;
  }
  await db.execute("DELETE FROM finance_investments WHERE id = $1", [id]);
}

/* ================= METAS PATRIMONIAIS ================= */

export interface SaveGoalInput {
  id?: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string | null;
}

interface GoalRow {
  id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  created_at: string;
}

export async function listFinanceGoals(): Promise<FinanceGoal[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().goals.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const rows = await db.select<GoalRow[]>(
    `SELECT id, title, target_amount, current_amount, deadline, created_at
     FROM finance_goals
     ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    targetAmount: Number(r.target_amount),
    currentAmount: Number(r.current_amount),
    deadline: r.deadline ?? null,
    createdAt: r.created_at,
  }));
}

export async function saveFinanceGoal(input: SaveGoalInput): Promise<FinanceGoal> {
  const title = input.title.trim();
  if (!title) throw new Error("Informe o nome da meta patrimonial.");
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new Error("Informe um valor alvo maior que zero.");
  }

  const now = new Date().toISOString();
  const id = input.id ?? createFinanceId("goal");
  const currentAmount =
    Number.isFinite(input.currentAmount) && input.currentAmount >= 0
      ? Number(input.currentAmount.toFixed(2))
      : 0;

  const goal: FinanceGoal = {
    id,
    title,
    targetAmount: Number(input.targetAmount.toFixed(2)),
    currentAmount,
    deadline: input.deadline?.trim() || null,
    createdAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.goals.some((g) => g.id === id);
    const next = exists
      ? store.goals.map((g) => (g.id === id ? { ...goal, createdAt: g.createdAt } : g))
      : [...store.goals, goal];
    writeLocalStore({ ...store, goals: next });
    return goal;
  }

  await db.execute(
    `INSERT INTO finance_goals (id, title, target_amount, current_amount, deadline, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       target_amount = excluded.target_amount,
       current_amount = excluded.current_amount,
       deadline = excluded.deadline`,
    [goal.id, goal.title, goal.targetAmount, goal.currentAmount, goal.deadline, goal.createdAt]
  );
  return goal;
}

export async function addGoalContribution(goal: FinanceGoal, amount: number): Promise<FinanceGoal> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Informe um valor de aporte maior que zero.");
  }
  return saveFinanceGoal({
    id: goal.id,
    title: goal.title,
    targetAmount: goal.targetAmount,
    currentAmount: goal.currentAmount + amount,
    deadline: goal.deadline,
  });
}

export async function deleteFinanceGoal(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      goals: store.goals.filter((g) => g.id !== id),
    });
    return;
  }
  await db.execute("DELETE FROM finance_goals WHERE id = $1", [id]);
}

/* ================= SNAPSHOTS PATRIMONIAIS ================= */

interface SnapshotRow {
  month: string;
  invested_total: number;
  cash_balance: number;
  net_worth: number;
  updated_at: string;
}

export async function listFinanceSnapshots(): Promise<FinanceSnapshot[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().snapshots.sort((a, b) => a.month.localeCompare(b.month));
  }
  const rows = await db.select<SnapshotRow[]>(
    "SELECT month, invested_total, cash_balance, net_worth, updated_at FROM finance_snapshots ORDER BY month ASC"
  );
  return rows.map((r) => ({
    month: r.month,
    investedTotal: Number(r.invested_total),
    cashBalance: Number(r.cash_balance),
    netWorth: Number(r.net_worth),
    updatedAt: r.updated_at,
  }));
}

export async function upsertCurrentMonthSnapshot(
  investedTotal: number,
  cashBalance: number
): Promise<FinanceSnapshot> {
  const month = getMonthKey(new Date());
  const now = new Date().toISOString();
  const netWorth = Number((Math.max(0, cashBalance) + Math.max(0, investedTotal)).toFixed(2));
  const snap: FinanceSnapshot = {
    month,
    investedTotal: Number(investedTotal.toFixed(2)),
    cashBalance: Number(cashBalance.toFixed(2)),
    netWorth,
    updatedAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.snapshots.some((s) => s.month === month);
    const next = exists
      ? store.snapshots.map((s) => (s.month === month ? snap : s))
      : [...store.snapshots, snap];
    writeLocalStore({ ...store, snapshots: next });
    return snap;
  }

  await db.execute(
    `INSERT INTO finance_snapshots (month, invested_total, cash_balance, net_worth, updated_at)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT(month) DO UPDATE SET
       invested_total = excluded.invested_total,
       cash_balance = excluded.cash_balance,
       net_worth = excluded.net_worth,
       updated_at = excluded.updated_at`,
    [snap.month, snap.investedTotal, snap.cashBalance, snap.netWorth, snap.updatedAt]
  );
  return snap;
}
