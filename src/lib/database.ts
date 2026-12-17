import Database from "@tauri-apps/plugin-sql";
import {
  isEncryptedSecretValue,
  isSensitiveSettingKey,
  protectSecretValue,
  unprotectSecretValue,
} from "./security/secretVault";
import { isTauriRuntime } from "./tauriBridge";

const DB_URL = "sqlite:sexta_feira.db";
const FALLBACK_PREFIX = "sexta_feira_setting:";

let dbPromise: Promise<Database> | null = null;
let settingsCache: Map<string, string> | null = null;
let settingsPreloadPromise: Promise<Map<string, string> | null> | null = null;

export async function getDb(): Promise<Database | null> {
  if (!isTauriRuntime()) return null;
  if (!dbPromise) {
    dbPromise = Database.load(DB_URL);
  }
  return dbPromise;
}

/**
 * Carrega toda a tabela `app_settings` em uma unica query SQLite para zerar
 * dezenas de roundtrips IPC durante a inicializacao do app.
 */
export async function preloadSettingsCache(): Promise<void> {
  if (settingsCache) return;
  if (!settingsPreloadPromise) {
    settingsPreloadPromise = (async () => {
      try {
        const db = await getDb();
        if (!db) return null;
        const rows = await db.select<Array<{ key: string; value: string }>>(
          "SELECT key, value FROM app_settings"
        );
        const map = new Map<string, string>();
        for (const row of rows) {
          map.set(row.key, row.value);
        }
        settingsCache = map;
        return map;
      } catch {
        settingsPreloadPromise = null;
        return null;
      }
    })();
  }
  await settingsPreloadPromise;
}

export function invalidateSettingsCache(): void {
  settingsCache = null;
  settingsPreloadPromise = null;
}

async function migratePlaintextSettingToVault(key: string, plaintext: string): Promise<void> {
  if (!isTauriRuntime() || !plaintext || isEncryptedSecretValue(plaintext)) return;
  try {
    const encrypted = await protectSecretValue(plaintext);
    if (!isEncryptedSecretValue(encrypted)) return;
    const db = await getDb();
    if (!db) return;
    const now = new Date().toISOString();
    await db.execute(
      `UPDATE app_settings SET value = $1, updated_at = $2 WHERE key = $3`,
      [encrypted, now, key]
    );
    if (settingsCache) {
      settingsCache.set(key, encrypted);
    }
  } catch {
    // Mantém leitura resiliente caso a migração falhe momentaneamente
  }
}

export async function getSetting(key: string, fallback: string): Promise<string> {
  try {
    let rawValue: string | undefined;

    if (isTauriRuntime()) {
      await preloadSettingsCache();
      if (settingsCache && settingsCache.has(key)) {
        rawValue = settingsCache.get(key);
      }
    }

    if (rawValue === undefined) {
      const db = await getDb();
      if (!db) {
        rawValue = window.localStorage.getItem(FALLBACK_PREFIX + key) ?? undefined;
      } else {
        const rows = await db.select<Array<{ value: string }>>(
          "SELECT value FROM app_settings WHERE key = $1 LIMIT 1",
          [key]
        );
        rawValue = rows[0]?.value;
      }
    }

    if (rawValue === undefined) {
      return fallback;
    }

    if (isSensitiveSettingKey(key) && rawValue) {
      if (isEncryptedSecretValue(rawValue)) {
        return await unprotectSecretValue(rawValue);
      }
      // Migração transparente de segredos legados em texto simples para Windows DPAPI
      void migratePlaintextSettingToVault(key, rawValue);
    }

    return rawValue;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  const now = new Date().toISOString();
  let valueToStore = value;

  if (isSensitiveSettingKey(key) && value) {
    try {
      valueToStore = await protectSecretValue(value);
    } catch {
      // Se DPAPI falhar inesperadamente, evita travar o fluxo de configuração
      valueToStore = value;
    }
  }

  if (settingsCache) {
    settingsCache.set(key, valueToStore);
  }
  try {
    const db = await getDb();
    if (!db) {
      window.localStorage.setItem(FALLBACK_PREFIX + key, valueToStore);
      return;
    }
    await db.execute(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, valueToStore, now]
    );
  } catch {
    // Mantem operacao resiliente mesmo se o DB estiver ocupado
  }
}

export interface DashboardCounts {
  engine: "sqlite" | "preview";
  workoutPlans: number;
  workoutLogs: number;
  agendaEvents: number;
  financeTransactions: number;
  financeInvestments: number;
  financeGoals: number;
}

const DASHBOARD_COUNT_QUERIES = {
  workout_plans: "SELECT COUNT(*) as total FROM workout_plans",
  workout_logs: "SELECT COUNT(*) as total FROM workout_logs",
  agenda_events: "SELECT COUNT(*) as total FROM agenda_events",
  finance_transactions: "SELECT COUNT(*) as total FROM finance_transactions",
  finance_investments: "SELECT COUNT(*) as total FROM finance_investments",
  finance_goals: "SELECT COUNT(*) as total FROM finance_goals",
} as const;

type DashboardCountTable = keyof typeof DASHBOARD_COUNT_QUERIES;

export async function getDashboardCounts(): Promise<DashboardCounts> {
  try {
    const db = await getDb();
    if (!db) {
      return {
        engine: "preview",
        workoutPlans: 0,
        workoutLogs: 0,
        agendaEvents: 0,
        financeTransactions: 0,
        financeInvestments: 0,
        financeGoals: 0,
      };
    }

    const countTable = async (table: DashboardCountTable): Promise<number> => {
      const rows = await db.select<Array<{ total: number }>>(DASHBOARD_COUNT_QUERIES[table]);
      return Number(rows[0]?.total ?? 0);
    };

    const [
      workoutPlans,
      workoutLogs,
      agendaEvents,
      financeTransactions,
      financeInvestments,
      financeGoals,
    ] = await Promise.all([
      countTable("workout_plans"),
      countTable("workout_logs"),
      countTable("agenda_events"),
      countTable("finance_transactions"),
      countTable("finance_investments"),
      countTable("finance_goals"),
    ]);

    return {
      engine: "sqlite",
      workoutPlans,
      workoutLogs,
      agendaEvents,
      financeTransactions,
      financeInvestments,
      financeGoals,
    };
  } catch {
    return {
      engine: "preview",
      workoutPlans: 0,
      workoutLogs: 0,
      agendaEvents: 0,
      financeTransactions: 0,
      financeInvestments: 0,
      financeGoals: 0,
    };
  }
}
