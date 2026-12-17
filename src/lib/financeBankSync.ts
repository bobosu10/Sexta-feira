import { getSetting, setSetting } from "./database";
import {
  listFinanceTransactions,
  saveFinanceBankAccount,
  saveFinanceTransaction,
} from "./financeDb";
import type {
  BankAccountType,
  FinanceBankAccount,
  TransactionKind,
} from "./financeUtils";
import {
  MAX_BANK_STATEMENT_TRANSACTIONS,
  assertStatementSizeWithinLimit,
  sanitizeExternalText,
} from "./security/inputGuards";
import { sanitizeErrorMessage } from "./security/sanitize";

export const OPEN_FINANCE_CONFIG_KEY = "finance_open_finance_config";

export type OpenFinanceProvider = "pluggy" | "belvo";

export interface OpenFinanceConfig {
  provider: OpenFinanceProvider;
  clientId: string;
  clientSecret: string;
  itemId: string; // Pluggy Item ID ou Belvo Link ID
  sandbox: boolean;
  lastSyncedAt: string | null;
}

export const DEFAULT_OPEN_FINANCE_CONFIG: OpenFinanceConfig = {
  provider: "pluggy",
  clientId: "",
  clientSecret: "",
  itemId: "",
  sandbox: false,
  lastSyncedAt: null,
};

export interface ParsedBankTransaction {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  kind: TransactionKind;
  category: string;
  externalHash: string;
  fitId?: string;
}

export interface ParsedBankStatement {
  format: "ofx" | "csv";
  institutionName: string;
  accountName: string;
  detectedBalance: number | null;
  transactions: ParsedBankTransaction[];
}

export interface ImportStatementResult {
  format: "ofx" | "csv";
  institutionName: string;
  importedCount: number;
  skippedDuplicates: number;
  detectedBalance: number | null;
  account: FinanceBankAccount | null;
}

export interface OpenFinanceSyncResult {
  ok: boolean;
  message: string;
  accountsSynced: number;
  importedTransactions: number;
  skippedDuplicates: number;
}

const BANK_CODE_MAP: Record<string, string> = {
  "0260": "Nubank",
  "260": "Nubank",
  "0077": "Banco Inter",
  "77": "Banco Inter",
  "0341": "Itaú",
  "341": "Itaú",
  "0237": "Bradesco",
  "237": "Bradesco",
  "0001": "Banco do Brasil",
  "1": "Banco do Brasil",
  "0033": "Santander",
  "33": "Santander",
  "0104": "Caixa",
  "104": "Caixa",
  "0336": "C6 Bank",
  "336": "C6 Bank",
  "0380": "PicPay",
  "0290": "PagBank",
  "0323": "Mercado Pago",
  "0102": "XP Investimentos",
};

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Categorização automática inteligente para extratos bancários brasileiros (OFX/CSV/Open Finance).
 */
export function categorizeBankDescription(
  description: string,
  kind: TransactionKind
): string {
  const norm = stripAccents(description.toLowerCase());

  if (kind === "income") {
    if (/(salario|folha|pagamento|holerite|pro-?labore|remuneracao)/.test(norm)) {
      return "Salário";
    }
    if (/(dividendo|jcp|rendimento fii|provento)/.test(norm)) {
      return "Dividendos";
    }
    if (/(rendimento|cdi|rdb|resgate|tesouro|juros|cashback)/.test(norm)) {
      return "Rendimentos";
    }
    if (/(freela|consultoria|servico|nota fiscal|nfse|projeto)/.test(norm)) {
      return "Freelance";
    }
    return "Outros";
  }

  if (
    /(ifood|mercado|supermercado|atacadao|assai|carrefour|pao de acucar|restaurante|lanchonete|padaria|cafeteria|\bcafe\b|burger|pizza|sushi|hortifruti|acougue|mc ?donalds|starbucks|rappi)/.test(
      norm
    )
  ) {
    return "Alimentação";
  }
  if (
    /(uber|99app|99 pop|cabify|posto|combustivel|gasolina|etanol|ipiranga|shell|petrobras|estacionamento|pedagio|sem parar|veloe|\bmetro\b|bilhete unico|passagem|\bazul\b|\bgol\b|latam)/.test(
      norm
    )
  ) {
    return "Transporte";
  }
  if (
    /(netflix|spotify|amazon prime|prime video|disney|\bhbo\b|\bmax\b|globoplay|youtube|apple\.com|icloud|google one|chatgpt|openai|claude|github|adobe|microsoft 365|assinatura)/.test(
      norm
    )
  ) {
    return "Assinaturas";
  }
  if (
    /(farmacia|drogaria|droga raia|drogasil|pacheco|pague menos|hospital|clinica|medico|dentista|laboratorio|exame|academia|smart ?fit|bluefit|wellhub|gympass|plano de saude|unimed|amil|sulamerica)/.test(
      norm
    )
  ) {
    return "Saúde";
  }
  if (
    /(aluguel|condominio|enel|\blight\b|cemig|copel|sabesp|\bagua\b|energia|\bgas\b|comgas|internet|\bvivo\b|\bclaro\b|\btim\b|\boi\b|iptu|reforma|leroy merlin)/.test(
      norm
    )
  ) {
    return "Moradia";
  }
  if (
    /(faculdade|universidade|escola|curso|udemy|alura|coursera|livro|amazon livros|saraiva|papelaria|mensalidade|vestibular|ingles)/.test(
      norm
    )
  ) {
    return "Educação";
  }
  if (
    /(cinema|cinemark|ingresso|\bshow\b|teatro|steam|playstation|xbox|nintendo|viagem|hotel|airbnb|booking|\bbar\b|\bpub\b|balada|parque)/.test(
      norm
    )
  ) {
    return "Lazer";
  }

  return "Outros";
}

export function computeTransactionExternalHash(input: {
  date: string;
  kind: TransactionKind;
  amount: number;
  description: string;
  fitId?: string | null;
  source?: string;
}): string {
  const normDesc = stripAccents(input.description.trim().toLowerCase())
    .replace(/\s+/g, " ")
    .slice(0, 80);
  const amt = Number(input.amount).toFixed(2);
  const fitPart = input.fitId?.trim() ? `|${input.fitId.trim()}` : "";
  const raw = `${input.source ?? "bank"}|${input.date}|${input.kind}|${amt}|${normDesc}${fitPart}`;

  // Hash FNV-1a 64-bit determinístico e leve (funciona 100% síncrono offline)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, "0");
  const part2 = (h2 >>> 0).toString(16).padStart(8, "0");
  return `ext_${part1}${part2}`;
}

function parseFlexibleNumber(raw: string): number | null {
  const cleaned = raw
    .trim()
    .replace(/^R\$\s*/i, "")
    .replace(/\s+/g, "")
    .replace(/[()]/g, (m) => (m === "(" ? "-" : ""));

  if (!cleaned) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");
  let normalized = cleaned;

  if (hasComma && hasDot) {
    // Decide pelo último separador decimal (ex.: 1.234,56 -> BR; 1,234.56 -> US)
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    normalized = cleaned.replace(",", ".");
  }

  const num = Number.parseFloat(normalized);
  return Number.isFinite(num) ? num : null;
}

function parseFlexibleDate(raw: string): string | null {
  const trimmed = raw.trim();
  // OFX YYYYMMDD...
  const ofxMatch = trimmed.match(/^(\d{4})(\d{2})(\d{2})/);
  if (ofxMatch) {
    return `${ofxMatch[1]}-${ofxMatch[2]}-${ofxMatch[3]}`;
  }
  // ISO YYYY-MM-DD
  const isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }
  // BR DD/MM/YYYY ou DD-MM-YYYY
  const brMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);
  if (brMatch) {
    const year = brMatch[3].length === 2 ? `20${brMatch[3]}` : brMatch[3];
    return `${year}-${brMatch[2].padStart(2, "0")}-${brMatch[1].padStart(2, "0")}`;
  }
  return null;
}

function extractOfxTag(block: string, tag: string): string | null {
  // Suporta XML (<TAG>val</TAG>) e SGML (<TAG>val\n)
  const xmlRe = new RegExp(`<${tag}>\\s*([^<\\r\\n]+?)\\s*</${tag}>`, "i");
  const xmlHit = block.match(xmlRe);
  if (xmlHit?.[1]) return xmlHit[1].trim();

  const sgmlRe = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
  const sgmlHit = block.match(sgmlRe);
  return sgmlHit?.[1]?.trim() ?? null;
}

export function parseOfxStatement(
  content: string,
  fallbackInstitution = "Extrato OFX"
): ParsedBankStatement {
  assertStatementSizeWithinLimit(content);
  const bankId = extractOfxTag(content, "BANKID") ?? "";
  const org = extractOfxTag(content, "ORG");
  const acctId = extractOfxTag(content, "ACCTID");
  const institutionName = sanitizeExternalText(
    (org && org.length > 1 ? org : null) ??
      BANK_CODE_MAP[bankId.replace(/^0+/, "")] ??
      BANK_CODE_MAP[bankId] ??
      fallbackInstitution,
    80
  );

  const balAmtRaw = extractOfxTag(content, "BALAMT");
  const detectedBalance = balAmtRaw ? parseFlexibleNumber(balAmtRaw) : null;

  const blocks: string[] = [];
  const blockRe = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>|<\/BANKTRANLIST>|$))/gi;
  let match: RegExpExecArray | null = blockRe.exec(content);
  while (match) {
    if (match[1]) blocks.push(match[1]);
    match = blockRe.exec(content);
  }

  const transactions: ParsedBankTransaction[] = [];
  for (const block of blocks) {
    if (transactions.length >= MAX_BANK_STATEMENT_TRANSACTIONS) break;
    const rawDate = extractOfxTag(block, "DTPOSTED");
    const rawAmt = extractOfxTag(block, "TRNAMT");
    const rawType = (extractOfxTag(block, "TRNTYPE") ?? "").toUpperCase();
    const memo = extractOfxTag(block, "MEMO");
    const name = extractOfxTag(block, "NAME");
    const fitId = extractOfxTag(block, "FITID") ?? undefined;

    const date = rawDate ? parseFlexibleDate(rawDate) : null;
    const signedAmt = rawAmt ? parseFlexibleNumber(rawAmt) : null;
    if (!date || signedAmt === null || signedAmt === 0) continue;

    const description =
      sanitizeExternalText(memo || name || "Lançamento bancário", 140) || "Lançamento bancário";
    const kind: TransactionKind =
      signedAmt > 0 && rawType !== "DEBIT" ? "income" : "expense";
    const amount = Number(Math.abs(signedAmt).toFixed(2));
    const category = categorizeBankDescription(description, kind);
    const externalHash = computeTransactionExternalHash({
      date,
      kind,
      amount,
      description,
      fitId,
      source: "ofx",
    });

    transactions.push({
      date,
      description,
      amount,
      kind,
      category,
      externalHash,
      fitId,
    });
  }

  return {
    format: "ofx",
    institutionName,
    accountName: acctId ? `Conta ${acctId.slice(-6)}` : `Conta ${institutionName}`,
    detectedBalance,
    transactions,
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectCsvDelimiter(headerLine: string): string {
  const semi = (headerLine.match(/;/g) ?? []).length;
  const comma = (headerLine.match(/,/g) ?? []).length;
  const tab = (headerLine.match(/\t/g) ?? []).length;
  if (semi >= comma && semi >= tab && semi > 0) return ";";
  if (tab > comma && tab > semi) return "\t";
  return ",";
}

export function parseCsvStatement(
  content: string,
  fallbackInstitution = "Extrato CSV"
): ParsedBankStatement {
  assertStatementSizeWithinLimit(content);
  const clean = content.replace(/^\uFEFF/, "").trim();
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return {
      format: "csv",
      institutionName: fallbackInstitution,
      accountName: `Conta ${fallbackInstitution}`,
      detectedBalance: null,
      transactions: [],
    };
  }

  // Encontra linha de cabeçalho (Inter / Itaú podem ter linhas de metadados no topo)
  let headerIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 8); i += 1) {
    const lower = stripAccents(lines[i].toLowerCase());
    if (
      (lower.includes("data") || lower.includes("date")) &&
      (lower.includes("valor") || lower.includes("amount") || lower.includes("quantia"))
    ) {
      headerIdx = i;
      break;
    }
  }

  const delimiter = detectCsvDelimiter(lines[headerIdx]);
  const headerCols = splitCsvLine(lines[headerIdx], delimiter).map((c) =>
    stripAccents(c.toLowerCase())
  );

  const dateCol = headerCols.findIndex((c) => /(data|date|lancamento)/.test(c));
  const amountCol = headerCols.findIndex((c) => /(valor|amount|quantia|total)/.test(c));
  const descCol = headerCols.findIndex((c) =>
    /(descricao|title|historico|estabelecimento|memo|detalhe|nome)/.test(c)
  );
  const catCol = headerCols.findIndex((c) => /(categoria|category)/.test(c));
  const idCol = headerCols.findIndex((c) => /(identificador|id|fitid|documento)/.test(c));
  const balanceCol = headerCols.findIndex((c) => /(saldo|balance)/.test(c));

  const hasHeader = dateCol !== -1 && amountCol !== -1;
  const startRow = hasHeader ? headerIdx + 1 : 0;

  const idxDate = hasHeader ? dateCol : 0;
  const idxDesc = hasHeader ? (descCol !== -1 ? descCol : 1) : 1;
  const idxAmt = hasHeader ? amountCol : 2;

  const isNubankCardCsv =
    hasHeader &&
    headerCols.includes("date") &&
    headerCols.includes("title") &&
    headerCols.includes("amount");

  let institutionName = fallbackInstitution;
  if (isNubankCardCsv) institutionName = "Nubank";
  else if (headerCols.some((c) => c.includes("identificador"))) institutionName = "Nubank";
  else if (clean.toLowerCase().includes("banco inter")) institutionName = "Banco Inter";

  let detectedBalance: number | null = null;
  const transactions: ParsedBankTransaction[] = [];

  for (let i = startRow; i < lines.length; i += 1) {
    if (transactions.length >= MAX_BANK_STATEMENT_TRANSACTIONS) break;
    const cols = splitCsvLine(lines[i], delimiter);
    if (cols.length < 2) continue;

    const date = parseFlexibleDate(cols[idxDate] ?? "");
    const rawAmt = parseFlexibleNumber(cols[idxAmt] ?? "");
    if (!date || rawAmt === null || rawAmt === 0) continue;

    if (balanceCol !== -1 && cols[balanceCol]) {
      const bal = parseFlexibleNumber(cols[balanceCol]);
      if (bal !== null) detectedBalance = bal;
    }

    const description =
      sanitizeExternalText(cols[idxDesc] || "Lançamento importado", 140) || "Lançamento importado";

    // No CSV de fatura do Nubank, compras vêm positivas e pagamentos vêm negativos
    const kind: TransactionKind = isNubankCardCsv
      ? rawAmt > 0
        ? "expense"
        : "income"
      : rawAmt > 0
        ? "income"
        : "expense";

    const amount = Number(Math.abs(rawAmt).toFixed(2));
    const csvCategory = catCol !== -1 ? cols[catCol]?.trim() : "";
    const category =
      csvCategory && csvCategory.length >= 3 && !/^[a-z_]+$/.test(csvCategory)
        ? csvCategory
        : categorizeBankDescription(description, kind);
    const fitId = idCol !== -1 ? cols[idCol]?.trim() : undefined;

    const externalHash = computeTransactionExternalHash({
      date,
      kind,
      amount,
      description,
      fitId,
      source: "csv",
    });

    transactions.push({
      date,
      description,
      amount,
      kind,
      category,
      externalHash,
      fitId,
    });
  }

  return {
    format: "csv",
    institutionName,
    accountName: `Conta ${institutionName}`,
    detectedBalance,
    transactions,
  };
}

export function parseBankStatementText(
  content: string,
  fileName = ""
): ParsedBankStatement {
  const trimmed = content.trim();
  const lowerName = fileName.toLowerCase();
  const isOfx =
    lowerName.endsWith(".ofx") ||
    lowerName.endsWith(".qfx") ||
    /<OFX>|<STMTTRN>|OFXHEADER:/i.test(trimmed);

  const inferredBank = lowerName.includes("nubank")
    ? "Nubank"
    : lowerName.includes("inter")
      ? "Banco Inter"
      : lowerName.includes("itau")
        ? "Itaú"
        : lowerName.includes("bradesco")
          ? "Bradesco"
          : lowerName.includes("bb") || lowerName.includes("brasil")
            ? "Banco do Brasil"
            : lowerName.includes("santander")
              ? "Santander"
              : isOfx
                ? "Extrato OFX"
                : "Extrato CSV";

  return isOfx
    ? parseOfxStatement(trimmed, inferredBank)
    : parseCsvStatement(trimmed, inferredBank);
}

export async function importParsedBankStatement(
  parsed: ParsedBankStatement,
  options?: {
    institutionOverride?: string;
    cardId?: string | null;
  }
): Promise<ImportStatementResult> {
  const institutionName = options?.institutionOverride?.trim() || parsed.institutionName;
  const existing = await listFinanceTransactions();
  const knownHashes = new Set<string>();

  for (const tx of existing) {
    if (tx.externalHash) knownHashes.add(tx.externalHash);
    knownHashes.add(
      computeTransactionExternalHash({
        date: tx.date,
        kind: tx.kind,
        amount: tx.amount,
        description: tx.description,
        source: parsed.format,
      })
    );
  }

  let account: FinanceBankAccount | null = null;
  if (parsed.detectedBalance !== null || !options?.cardId) {
    account = await saveFinanceBankAccount({
      provider: "manual_import",
      institutionName,
      accountName: parsed.accountName || `Conta ${institutionName}`,
      accountType: options?.cardId ? "credit" : "checking",
      balance: parsed.detectedBalance ?? 0,
      externalAccountId: `import:${stripAccents(institutionName.toLowerCase()).replace(/\s+/g, "_")}`,
    });
  }

  let importedCount = 0;
  let skippedDuplicates = 0;

  for (const tx of parsed.transactions) {
    const looseHash = computeTransactionExternalHash({
      date: tx.date,
      kind: tx.kind,
      amount: tx.amount,
      description: tx.description,
      source: parsed.format,
    });

    if (knownHashes.has(tx.externalHash) || knownHashes.has(looseHash)) {
      skippedDuplicates += 1;
      continue;
    }

    await saveFinanceTransaction({
      kind: tx.kind,
      category: tx.category,
      description: tx.description,
      amount: tx.amount,
      date: tx.date,
      status: "paid",
      cardId: options?.cardId ?? null,
      bankAccountId: account?.id ?? null,
      externalHash: tx.externalHash,
    });

    knownHashes.add(tx.externalHash);
    knownHashes.add(looseHash);
    importedCount += 1;
  }

  return {
    format: parsed.format,
    institutionName,
    importedCount,
    skippedDuplicates,
    detectedBalance: parsed.detectedBalance,
    account,
  };
}

/* ================= OPEN FINANCE BRASIL (PLUGGY / BELVO) ================= */

export async function loadOpenFinanceConfig(): Promise<OpenFinanceConfig> {
  const raw = await getSetting(OPEN_FINANCE_CONFIG_KEY, "");
  if (!raw) return { ...DEFAULT_OPEN_FINANCE_CONFIG };
  try {
    const parsed = JSON.parse(raw) as Partial<OpenFinanceConfig>;
    return {
      provider: parsed.provider === "belvo" ? "belvo" : "pluggy",
      clientId: typeof parsed.clientId === "string" ? parsed.clientId : "",
      clientSecret: typeof parsed.clientSecret === "string" ? parsed.clientSecret : "",
      itemId: typeof parsed.itemId === "string" ? parsed.itemId : "",
      sandbox: Boolean(parsed.sandbox),
      lastSyncedAt: typeof parsed.lastSyncedAt === "string" ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { ...DEFAULT_OPEN_FINANCE_CONFIG };
  }
}

export async function saveOpenFinanceConfig(config: OpenFinanceConfig): Promise<void> {
  await setSetting(OPEN_FINANCE_CONFIG_KEY, JSON.stringify(config));
}

function mapAccountType(raw: string | undefined): BankAccountType {
  const lower = (raw ?? "").toLowerCase();
  if (lower.includes("credit")) return "credit";
  if (lower.includes("saving") || lower.includes("poupanca")) return "savings";
  if (lower.includes("invest")) return "investment";
  return "checking";
}

async function authenticatePluggy(config: OpenFinanceConfig): Promise<string> {
  const res = await fetch("https://api.pluggy.ai/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      clientId: config.clientId.trim(),
      clientSecret: config.clientSecret.trim(),
    }),
  });
  if (!res.ok) {
    throw new Error(`Falha na autenticação Pluggy (HTTP ${res.status}). Verifique Client ID e Client Secret.`);
  }
  const data = (await res.json()) as { apiKey?: string };
  if (!data.apiKey) {
    throw new Error("A API da Pluggy não retornou uma apiKey válida.");
  }
  return data.apiKey;
}

function buildBelvoHeaders(config: OpenFinanceConfig): Record<string, string> {
  const token = btoa(`${config.clientId.trim()}:${config.clientSecret.trim()}`);
  return {
    Authorization: `Basic ${token}`,
    Accept: "application/json",
  };
}

function getBelvoBaseUrl(config: OpenFinanceConfig): string {
  return config.sandbox ? "https://sandbox.belvo.com" : "https://api.belvo.com";
}

export async function testOpenFinanceConnection(
  config: OpenFinanceConfig
): Promise<{ ok: boolean; message: string }> {
  if (!config.clientId.trim() || !config.clientSecret.trim()) {
    return {
      ok: false,
      message: "Informe Client ID / Secret ID e Client Secret / Password antes de testar.",
    };
  }

  try {
    if (config.provider === "pluggy") {
      await authenticatePluggy(config);
      return {
        ok: true,
        message: "Conexão com Open Finance (Pluggy) validada com sucesso!",
      };
    }

    const base = getBelvoBaseUrl(config);
    const res = await fetch(`${base}/api/institutions/?page_size=1`, {
      headers: buildBelvoHeaders(config),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: `Belvo retornou HTTP ${res.status}. Verifique suas credenciais${config.sandbox ? " (Sandbox)" : ""}.`,
      };
    }
    return {
      ok: true,
      message: `Conexão com Open Finance (Belvo${config.sandbox ? " Sandbox" : ""}) validada!`,
    };
  } catch (err) {
    return {
      ok: false,
      message: sanitizeErrorMessage(err, "Não foi possível contatar o conector Open Finance."),
    };
  }
}

export async function syncOpenFinanceNow(
  config: OpenFinanceConfig
): Promise<OpenFinanceSyncResult> {
  if (!config.clientId.trim() || !config.clientSecret.trim() || !config.itemId.trim()) {
    return {
      ok: false,
      message:
        "Preencha Client ID, Client Secret e o Item ID / Link ID da conta conectada no Open Finance.",
      accountsSynced: 0,
      importedTransactions: 0,
      skippedDuplicates: 0,
    };
  }

  try {
    const existing = await listFinanceTransactions();
    const knownHashes = new Set<string>(
      existing.map((t) => t.externalHash).filter((h): h is string => Boolean(h))
    );

    let accountsSynced = 0;
    let importedTransactions = 0;
    let skippedDuplicates = 0;
    const nowIso = new Date().toISOString();

    if (config.provider === "pluggy") {
      const apiKey = await authenticatePluggy(config);
      const headers = { "X-API-KEY": apiKey, Accept: "application/json" };

      const accRes = await fetch(
        `https://api.pluggy.ai/accounts?itemId=${encodeURIComponent(config.itemId.trim())}`,
        { headers }
      );
      if (!accRes.ok) {
        throw new Error(`Erro ao listar contas Pluggy (HTTP ${accRes.status}).`);
      }
      const accJson = (await accRes.json()) as {
        results?: Array<{
          id: string;
          name?: string;
          type?: string;
          subtype?: string;
          balance?: number;
          currencyCode?: string;
          bankData?: { institutionName?: string };
        }>;
      };

      const accounts = accJson.results ?? [];
      for (const acc of accounts) {
        const savedAcc = await saveFinanceBankAccount({
          provider: "pluggy",
          institutionName: acc.bankData?.institutionName || "Open Finance (Pluggy)",
          accountName: acc.name || acc.subtype || "Conta Bancária",
          accountType: mapAccountType(acc.type || acc.subtype),
          balance: Number(acc.balance ?? 0),
          currency: acc.currencyCode || "BRL",
          externalItemId: config.itemId.trim(),
          externalAccountId: acc.id,
          lastSyncAt: nowIso,
        });
        accountsSynced += 1;

        const txRes = await fetch(
          `https://api.pluggy.ai/transactions?accountId=${encodeURIComponent(acc.id)}&pageSize=100`,
          { headers }
        );
        if (!txRes.ok) continue;

        const txJson = (await txRes.json()) as {
          results?: Array<{
            id: string;
            date: string;
            description?: string;
            amount: number;
            type?: string;
            category?: string;
          }>;
        };

        for (const tx of txJson.results ?? []) {
          const date = parseFlexibleDate(tx.date) ?? nowIso.slice(0, 10);
          const kind: TransactionKind =
            tx.type === "CREDIT" || tx.amount > 0 ? "income" : "expense";
          const amount = Number(Math.abs(tx.amount).toFixed(2));
          if (!Number.isFinite(amount) || amount <= 0) continue;
          const description = (tx.description || "Transação Open Finance").trim();
          const hash = computeTransactionExternalHash({
            date,
            kind,
            amount,
            description,
            fitId: tx.id,
            source: "pluggy",
          });
          if (knownHashes.has(hash)) {
            skippedDuplicates += 1;
            continue;
          }

          await saveFinanceTransaction({
            kind,
            category: categorizeBankDescription(description, kind),
            description,
            amount,
            date,
            status: "paid",
            bankAccountId: savedAcc.id,
            externalHash: hash,
          });
          knownHashes.add(hash);
          importedTransactions += 1;
        }
      }
    } else {
      const base = getBelvoBaseUrl(config);
      const headers = buildBelvoHeaders(config);
      const linkParam = encodeURIComponent(config.itemId.trim());

      const accRes = await fetch(`${base}/api/accounts/?link=${linkParam}`, { headers });
      if (!accRes.ok) {
        throw new Error(`Erro ao listar contas Belvo (HTTP ${accRes.status}).`);
      }
      const accJson = (await accRes.json()) as {
        results?: Array<{
          id: string;
          name?: string;
          category?: string;
          currency?: string;
          institution?: { name?: string };
          balance?: { current?: number; available?: number };
        }>;
      };

      const accountMap = new Map<string, string>();
      for (const acc of accJson.results ?? []) {
        const savedAcc = await saveFinanceBankAccount({
          provider: "belvo",
          institutionName: acc.institution?.name || "Open Finance (Belvo)",
          accountName: acc.name || "Conta Bancária",
          accountType: mapAccountType(acc.category),
          balance: Number(acc.balance?.current ?? acc.balance?.available ?? 0),
          currency: acc.currency || "BRL",
          externalItemId: config.itemId.trim(),
          externalAccountId: acc.id,
          lastSyncAt: nowIso,
        });
        accountMap.set(acc.id, savedAcc.id);
        accountsSynced += 1;
      }

      const txRes = await fetch(`${base}/api/transactions/?link=${linkParam}&page_size=100`, {
        headers,
      });
      if (txRes.ok) {
        const txJson = (await txRes.json()) as {
          results?: Array<{
            id: string;
            value_date?: string;
            accounting_date?: string;
            description?: string;
            amount: number;
            type?: string;
            account?: { id?: string };
          }>;
        };

        for (const tx of txJson.results ?? []) {
          const date =
            parseFlexibleDate(tx.value_date || tx.accounting_date || "") ?? nowIso.slice(0, 10);
          const kind: TransactionKind = tx.type === "INFLOW" ? "income" : "expense";
          const amount = Number(Math.abs(tx.amount).toFixed(2));
          if (!Number.isFinite(amount) || amount <= 0) continue;
          const description = (tx.description || "Transação Open Finance").trim();
          const hash = computeTransactionExternalHash({
            date,
            kind,
            amount,
            description,
            fitId: tx.id,
            source: "belvo",
          });
          if (knownHashes.has(hash)) {
            skippedDuplicates += 1;
            continue;
          }
          await saveFinanceTransaction({
            kind,
            category: categorizeBankDescription(description, kind),
            description,
            amount,
            date,
            status: "paid",
            bankAccountId: tx.account?.id ? accountMap.get(tx.account.id) ?? null : null,
            externalHash: hash,
          });
          knownHashes.add(hash);
          importedTransactions += 1;
        }
      }
    }

    await saveOpenFinanceConfig({ ...config, lastSyncedAt: nowIso });

    return {
      ok: true,
      message: `Sincronização concluída: ${accountsSynced} conta(s), ${importedTransactions} novo(s) lançamento(s)${
        skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicado(s) ignorado(s))` : ""
      }.`,
      accountsSynced,
      importedTransactions,
      skippedDuplicates,
    };
  } catch (err) {
    return {
      ok: false,
      message: sanitizeErrorMessage(err, "Erro ao sincronizar via Open Finance."),
      accountsSynced: 0,
      importedTransactions: 0,
      skippedDuplicates: 0,
    };
  }
}
