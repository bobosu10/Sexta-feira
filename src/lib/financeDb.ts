import { getDb } from "./database";
import {
  ASSET_CLASS_META,
  CARD_THEME_META,
  GOAL_CATEGORY_META,
  calculateNewAveragePrice,
  computeInvoiceMonthForDate,
  createFinanceId,
  getMonthKey,
  type AssetClass,
  type BankAccountType,
  type BankProvider,
  type CardBrand,
  type CardTheme,
  type FinanceBankAccount,
  type FinanceBudget,
  type FinanceCard,
  type FinanceGoal,
  type FinanceGoalContribution,
  type FinanceInvestment,
  type FinanceSnapshot,
  type FinanceTransaction,
  type GoalCategory,
  type TransactionKind,
  type TransactionStatus,
} from "./financeUtils";

const LOCAL_FINANCE_KEY = "sexta_feira_finance_v1";

interface LocalFinanceStore {
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  investments: FinanceInvestment[];
  goals: FinanceGoal[];
  goalContributions: FinanceGoalContribution[];
  cards: FinanceCard[];
  bankAccounts: FinanceBankAccount[];
  snapshots: FinanceSnapshot[];
}

function emptyStore(): LocalFinanceStore {
  return {
    transactions: [],
    budgets: [],
    investments: [],
    goals: [],
    goalContributions: [],
    cards: [],
    bankAccounts: [],
    snapshots: [],
  };
}

function readLocalStore(): LocalFinanceStore {
  if (typeof window === "undefined") {
    return emptyStore();
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_FINANCE_KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalFinanceStore>;
    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
      investments: Array.isArray(parsed.investments) ? parsed.investments : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      goalContributions: Array.isArray(parsed.goalContributions) ? parsed.goalContributions : [],
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
      bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
    };
  } catch {
    return emptyStore();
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

function normalizeGoalCategory(raw: string | null | undefined): GoalCategory {
  if (raw && raw in GOAL_CATEGORY_META) return raw as GoalCategory;
  return "personalizada";
}

function normalizeCardTheme(raw: string | null | undefined): CardTheme {
  if (raw && raw in CARD_THEME_META) return raw as CardTheme;
  return "nubank_purple";
}

function normalizeCardBrand(raw: string | null | undefined): CardBrand {
  if (
    raw === "mastercard" ||
    raw === "visa" ||
    raw === "elo" ||
    raw === "amex" ||
    raw === "hipercard"
  ) {
    return raw;
  }
  return "mastercard";
}

function normalizeStatus(raw: string | null | undefined): TransactionStatus {
  return raw === "pending" ? "pending" : "paid";
}

/* ================= TRANSAÇÕES (FLUXO DE CAIXA) ================= */

export interface SaveTransactionInput {
  id?: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string;
  status?: TransactionStatus;
  cardId?: string | null;
  invoiceMonth?: string | null;
  bankAccountId?: string | null;
  externalHash?: string | null;
}

interface TransactionRow {
  id: string;
  kind: TransactionKind;
  category: string;
  description: string;
  amount: number;
  date: string;
  status?: string | null;
  card_id?: string | null;
  invoice_month?: string | null;
  bank_account_id?: string | null;
  external_hash?: string | null;
  created_at: string;
}

export async function listFinanceTransactions(): Promise<FinanceTransaction[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore()
      .transactions.map((t) => ({
        ...t,
        status: normalizeStatus(t.status),
        cardId: t.cardId ?? null,
        invoiceMonth: t.invoiceMonth ?? null,
        bankAccountId: t.bankAccountId ?? null,
        externalHash: t.externalHash ?? null,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));
  }
  const rows = await db.select<TransactionRow[]>(
    `SELECT id, kind, category, description, amount, date, status, card_id, invoice_month, bank_account_id, external_hash, created_at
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
    status: normalizeStatus(r.status),
    cardId: r.card_id ?? null,
    invoiceMonth: r.invoice_month ?? null,
    bankAccountId: r.bank_account_id ?? null,
    externalHash: r.external_hash ?? null,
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
  const txDate = input.date || now.slice(0, 10);
  const status: TransactionStatus = input.status === "pending" ? "pending" : "paid";
  const cardId = input.kind === "expense" && input.cardId ? input.cardId : null;
  const invoiceMonth = cardId ? input.invoiceMonth || getMonthKey(txDate) : null;

  const entry: FinanceTransaction = {
    id,
    kind: input.kind,
    category: input.category.trim() || "Outros",
    description,
    amount: Number(input.amount.toFixed(2)),
    date: txDate,
    status,
    cardId,
    invoiceMonth,
    bankAccountId: input.bankAccountId ?? null,
    externalHash: input.externalHash ?? null,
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
    `INSERT INTO finance_transactions
       (id, kind, category, description, amount, date, status, card_id, invoice_month, bank_account_id, external_hash, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT(id) DO UPDATE SET
       kind = excluded.kind,
       category = excluded.category,
       description = excluded.description,
       amount = excluded.amount,
       date = excluded.date,
       status = excluded.status,
       card_id = excluded.card_id,
       invoice_month = excluded.invoice_month,
       bank_account_id = excluded.bank_account_id,
       external_hash = excluded.external_hash`,
    [
      entry.id,
      entry.kind,
      entry.category,
      entry.description,
      entry.amount,
      entry.date,
      entry.status,
      entry.cardId,
      entry.invoiceMonth,
      entry.bankAccountId,
      entry.externalHash,
      entry.createdAt,
    ]
  );

  return entry;
}

export async function toggleFinanceTransactionStatus(
  tx: FinanceTransaction
): Promise<FinanceTransaction> {
  const nextStatus: TransactionStatus = tx.status === "pending" ? "paid" : "pending";
  return saveFinanceTransaction({
    id: tx.id,
    kind: tx.kind,
    category: tx.category,
    description: tx.description,
    amount: tx.amount,
    date: tx.date,
    status: nextStatus,
    cardId: tx.cardId ?? null,
    invoiceMonth: tx.invoiceMonth ?? null,
    bankAccountId: tx.bankAccountId ?? null,
    externalHash: tx.externalHash ?? null,
  });
}

export async function markCardInvoiceAsPaid(
  card: FinanceCard,
  invoiceMonth: string
): Promise<number> {
  const all = await listFinanceTransactions();
  const targets = all.filter((t) => {
    if (t.kind !== "expense" || t.cardId !== card.id) return false;
    const invM = t.invoiceMonth || computeInvoiceMonthForDate(t.date, card.closingDay);
    return invM === invoiceMonth && t.status === "pending";
  });

  if (targets.length === 0) return 0;

  const db = await getDb();
  if (!db) {
    const targetIds = new Set(targets.map((t) => t.id));
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      transactions: store.transactions.map((t) =>
        targetIds.has(t.id) ? { ...t, status: "paid" as const } : t
      ),
    });
    return targets.length;
  }

  for (const t of targets) {
    await db.execute("UPDATE finance_transactions SET status = 'paid' WHERE id = $1", [t.id]);
  }
  return targets.length;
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

/* ================= CARTÕES DE CRÉDITO ================= */

export interface SaveCardInput {
  id?: string;
  name: string;
  holderName?: string;
  brand: CardBrand;
  issuer?: string;
  last4?: string;
  creditLimit: number;
  closingDay: number;
  dueDay: number;
  theme: CardTheme;
  isBusiness?: boolean;
}

interface CardRow {
  id: string;
  name: string;
  holder_name: string;
  brand: string;
  issuer: string;
  last4: string;
  credit_limit: number;
  closing_day: number;
  due_day: number;
  theme: string;
  is_business: number;
  created_at: string;
}

export async function listFinanceCards(): Promise<FinanceCard[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().cards.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const rows = await db.select<CardRow[]>(
    `SELECT id, name, holder_name, brand, issuer, last4, credit_limit, closing_day, due_day, theme, is_business, created_at
     FROM finance_cards
     ORDER BY created_at ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    holderName: r.holder_name ?? "",
    brand: normalizeCardBrand(r.brand),
    issuer: r.issuer ?? "nubank",
    last4: r.last4 ?? "0000",
    creditLimit: Number(r.credit_limit),
    closingDay: Number(r.closing_day),
    dueDay: Number(r.due_day),
    theme: normalizeCardTheme(r.theme),
    isBusiness: Boolean(r.is_business),
    createdAt: r.created_at,
  }));
}

export async function saveFinanceCard(input: SaveCardInput): Promise<FinanceCard> {
  const name = input.name.trim();
  if (!name) throw new Error("Informe o nome do cartão (ex.: Nubank, Inter Black).");
  if (!Number.isFinite(input.creditLimit) || input.creditLimit <= 0) {
    throw new Error("Informe um limite de crédito maior que zero.");
  }

  const closingDay = Math.max(1, Math.min(31, Math.round(input.closingDay || 1)));
  const dueDay = Math.max(1, Math.min(31, Math.round(input.dueDay || 10)));
  const last4Digits = (input.last4 ?? "").replace(/\D/g, "").slice(-4).padStart(4, "0");
  const now = new Date().toISOString();
  const id = input.id ?? createFinanceId("card");
  const theme = normalizeCardTheme(input.theme);

  const card: FinanceCard = {
    id,
    name,
    holderName: (input.holderName ?? "").trim() || name,
    brand: normalizeCardBrand(input.brand),
    issuer: (input.issuer ?? CARD_THEME_META[theme].issuerShort).trim(),
    last4: last4Digits || "0000",
    creditLimit: Number(input.creditLimit.toFixed(2)),
    closingDay,
    dueDay,
    theme,
    isBusiness: Boolean(input.isBusiness),
    createdAt: now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.cards.some((c) => c.id === id);
    const next = exists
      ? store.cards.map((c) => (c.id === id ? { ...card, createdAt: c.createdAt } : c))
      : [...store.cards, card];
    writeLocalStore({ ...store, cards: next });
    return card;
  }

  await db.execute(
    `INSERT INTO finance_cards
       (id, name, holder_name, brand, issuer, last4, credit_limit, closing_day, due_day, theme, is_business, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       holder_name = excluded.holder_name,
       brand = excluded.brand,
       issuer = excluded.issuer,
       last4 = excluded.last4,
       credit_limit = excluded.credit_limit,
       closing_day = excluded.closing_day,
       due_day = excluded.due_day,
       theme = excluded.theme,
       is_business = excluded.is_business`,
    [
      card.id,
      card.name,
      card.holderName,
      card.brand,
      card.issuer,
      card.last4,
      card.creditLimit,
      card.closingDay,
      card.dueDay,
      card.theme,
      card.isBusiness ? 1 : 0,
      card.createdAt,
    ]
  );

  return card;
}

export async function deleteFinanceCard(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      cards: store.cards.filter((c) => c.id !== id),
      transactions: store.transactions.map((t) =>
        t.cardId === id ? { ...t, cardId: null, invoiceMonth: null } : t
      ),
    });
    return;
  }
  await db.execute("UPDATE finance_transactions SET card_id = NULL, invoice_month = NULL WHERE card_id = $1", [id]);
  await db.execute("DELETE FROM finance_cards WHERE id = $1", [id]);
}

/* ================= CONTAS BANCÁRIAS (OFX/CSV & OPEN FINANCE) ================= */

export interface SaveBankAccountInput {
  id?: string;
  provider: BankProvider;
  institutionName: string;
  accountName: string;
  accountType?: BankAccountType;
  balance: number;
  currency?: string;
  externalItemId?: string | null;
  externalAccountId?: string | null;
  lastSyncAt?: string | null;
}

interface BankAccountRow {
  id: string;
  provider: string;
  institution_name: string;
  account_name: string;
  account_type: string;
  balance: number;
  currency: string;
  external_item_id: string | null;
  external_account_id: string | null;
  last_sync_at: string | null;
  created_at: string;
}

export async function listFinanceBankAccounts(): Promise<FinanceBankAccount[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore().bankAccounts.sort((a, b) =>
      a.institutionName.localeCompare(b.institutionName, "pt-BR")
    );
  }
  const rows = await db.select<BankAccountRow[]>(
    `SELECT id, provider, institution_name, account_name, account_type, balance, currency, external_item_id, external_account_id, last_sync_at, created_at
     FROM finance_bank_accounts
     ORDER BY institution_name ASC, created_at ASC`
  );
  return rows.map((r) => ({
    id: r.id,
    provider: (r.provider === "pluggy" || r.provider === "belvo"
      ? r.provider
      : "manual_import") as BankProvider,
    institutionName: r.institution_name,
    accountName: r.account_name,
    accountType: (r.account_type === "savings" ||
    r.account_type === "credit" ||
    r.account_type === "investment"
      ? r.account_type
      : "checking") as BankAccountType,
    balance: Number(r.balance),
    currency: r.currency || "BRL",
    externalItemId: r.external_item_id ?? null,
    externalAccountId: r.external_account_id ?? null,
    lastSyncAt: r.last_sync_at ?? null,
    createdAt: r.created_at,
  }));
}

export async function saveFinanceBankAccount(
  input: SaveBankAccountInput
): Promise<FinanceBankAccount> {
  const institutionName = input.institutionName.trim();
  const accountName = input.accountName.trim();
  if (!institutionName || !accountName) {
    throw new Error("Informe a instituição e o nome da conta bancária.");
  }

  const now = new Date().toISOString();
  const existingAccounts = await listFinanceBankAccounts();
  const matchedExternal = input.externalAccountId
    ? existingAccounts.find((a) => a.externalAccountId === input.externalAccountId)
    : undefined;

  const id = input.id ?? matchedExternal?.id ?? createFinanceId("bank");
  const account: FinanceBankAccount = {
    id,
    provider: input.provider,
    institutionName,
    accountName,
    accountType: input.accountType ?? "checking",
    balance: Number((Number.isFinite(input.balance) ? input.balance : 0).toFixed(2)),
    currency: input.currency || "BRL",
    externalItemId: input.externalItemId ?? null,
    externalAccountId: input.externalAccountId ?? null,
    lastSyncAt: input.lastSyncAt ?? now,
    createdAt: matchedExternal?.createdAt ?? now,
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    const exists = store.bankAccounts.some((a) => a.id === id);
    const next = exists
      ? store.bankAccounts.map((a) => (a.id === id ? account : a))
      : [...store.bankAccounts, account];
    writeLocalStore({ ...store, bankAccounts: next });
    return account;
  }

  await db.execute(
    `INSERT INTO finance_bank_accounts
       (id, provider, institution_name, account_name, account_type, balance, currency, external_item_id, external_account_id, last_sync_at, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT(id) DO UPDATE SET
       provider = excluded.provider,
       institution_name = excluded.institution_name,
       account_name = excluded.account_name,
       account_type = excluded.account_type,
       balance = excluded.balance,
       currency = excluded.currency,
       external_item_id = excluded.external_item_id,
       external_account_id = excluded.external_account_id,
       last_sync_at = excluded.last_sync_at`,
    [
      account.id,
      account.provider,
      account.institutionName,
      account.accountName,
      account.accountType,
      account.balance,
      account.currency,
      account.externalItemId,
      account.externalAccountId,
      account.lastSyncAt,
      account.createdAt,
    ]
  );

  return account;
}

export async function deleteFinanceBankAccount(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      bankAccounts: store.bankAccounts.filter((a) => a.id !== id),
    });
    return;
  }
  await db.execute("DELETE FROM finance_bank_accounts WHERE id = $1", [id]);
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

/* ================= METAS PESSOAIS & HISTÓRICO DE APORTES ================= */

export interface SaveGoalInput {
  id?: string;
  title: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string | null;
  category?: GoalCategory;
  accentColor?: string;
  notes?: string;
}

interface GoalRow {
  id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  category?: string | null;
  accent_color?: string | null;
  notes?: string | null;
  created_at: string;
}

interface GoalContributionRow {
  id: string;
  goal_id: string;
  amount: number;
  note: string;
  contributed_at: string;
}

export async function listFinanceGoals(): Promise<FinanceGoal[]> {
  const db = await getDb();
  if (!db) {
    return readLocalStore()
      .goals.map((g) => {
        const category = normalizeGoalCategory(g.category);
        return {
          ...g,
          category,
          accentColor: g.accentColor || GOAL_CATEGORY_META[category].color,
          notes: g.notes ?? "",
        };
      })
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const rows = await db.select<GoalRow[]>(
    `SELECT id, title, target_amount, current_amount, deadline, category, accent_color, notes, created_at
     FROM finance_goals
     ORDER BY created_at ASC`
  );
  return rows.map((r) => {
    const category = normalizeGoalCategory(r.category);
    return {
      id: r.id,
      title: r.title,
      targetAmount: Number(r.target_amount),
      currentAmount: Number(r.current_amount),
      deadline: r.deadline ?? null,
      category,
      accentColor: r.accent_color || GOAL_CATEGORY_META[category].color,
      notes: r.notes ?? "",
      createdAt: r.created_at,
    };
  });
}

export async function listFinanceGoalContributions(
  goalId?: string
): Promise<FinanceGoalContribution[]> {
  const db = await getDb();
  if (!db) {
    const all = readLocalStore().goalContributions;
    const filtered = goalId ? all.filter((c) => c.goalId === goalId) : all;
    return filtered.sort((a, b) => b.contributedAt.localeCompare(a.contributedAt));
  }

  const rows = goalId
    ? await db.select<GoalContributionRow[]>(
        `SELECT id, goal_id, amount, note, contributed_at
         FROM finance_goal_contributions
         WHERE goal_id = $1
         ORDER BY contributed_at DESC`,
        [goalId]
      )
    : await db.select<GoalContributionRow[]>(
        `SELECT id, goal_id, amount, note, contributed_at
         FROM finance_goal_contributions
         ORDER BY contributed_at DESC`
      );

  return rows.map((r) => ({
    id: r.id,
    goalId: r.goal_id,
    amount: Number(r.amount),
    note: r.note ?? "",
    contributedAt: r.contributed_at,
  }));
}

export async function saveFinanceGoal(input: SaveGoalInput): Promise<FinanceGoal> {
  const title = input.title.trim();
  if (!title) throw new Error("Informe o nome da meta.");
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) {
    throw new Error("Informe um valor alvo maior que zero.");
  }

  const now = new Date().toISOString();
  const id = input.id ?? createFinanceId("goal");
  const currentAmount =
    Number.isFinite(input.currentAmount) && input.currentAmount >= 0
      ? Number(input.currentAmount.toFixed(2))
      : 0;
  const category = normalizeGoalCategory(input.category);
  const accentColor = input.accentColor?.trim() || GOAL_CATEGORY_META[category].color;
  const notes = (input.notes ?? "").trim();

  const goal: FinanceGoal = {
    id,
    title,
    targetAmount: Number(input.targetAmount.toFixed(2)),
    currentAmount,
    deadline: input.deadline?.trim() || null,
    category,
    accentColor,
    notes,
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
    `INSERT INTO finance_goals
       (id, title, target_amount, current_amount, deadline, category, accent_color, notes, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       target_amount = excluded.target_amount,
       current_amount = excluded.current_amount,
       deadline = excluded.deadline,
       category = excluded.category,
       accent_color = excluded.accent_color,
       notes = excluded.notes`,
    [
      goal.id,
      goal.title,
      goal.targetAmount,
      goal.currentAmount,
      goal.deadline,
      goal.category,
      goal.accentColor,
      goal.notes,
      goal.createdAt,
    ]
  );
  return goal;
}

export async function addGoalContribution(
  goal: FinanceGoal,
  amount: number,
  note = ""
): Promise<FinanceGoal> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Informe um valor de aporte maior que zero.");
  }

  const updated = await saveFinanceGoal({
    id: goal.id,
    title: goal.title,
    targetAmount: goal.targetAmount,
    currentAmount: goal.currentAmount + amount,
    deadline: goal.deadline,
    category: goal.category,
    accentColor: goal.accentColor,
    notes: goal.notes,
  });

  const contrib: FinanceGoalContribution = {
    id: createFinanceId("gcontrib"),
    goalId: goal.id,
    amount: Number(amount.toFixed(2)),
    note: note.trim(),
    contributedAt: new Date().toISOString(),
  };

  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      goalContributions: [contrib, ...store.goalContributions],
    });
  } else {
    await db.execute(
      `INSERT INTO finance_goal_contributions (id, goal_id, amount, note, contributed_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [contrib.id, contrib.goalId, contrib.amount, contrib.note, contrib.contributedAt]
    );
  }

  return updated;
}

export async function deleteFinanceGoal(id: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      goals: store.goals.filter((g) => g.id !== id),
      goalContributions: store.goalContributions.filter((c) => c.goalId !== id),
    });
    return;
  }
  await db.execute("DELETE FROM finance_goal_contributions WHERE goal_id = $1", [id]);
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
