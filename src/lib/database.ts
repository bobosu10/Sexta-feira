import Database from "@tauri-apps/plugin-sql";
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

export async function getSetting(key: string, fallback: string): Promise<string> {
  try {
    if (isTauriRuntime()) {
      await preloadSettingsCache();
      if (settingsCache) {
        return settingsCache.has(key) ? settingsCache.get(key)! : fallback;
      }
    }
    const db = await getDb();
    if (!db) {
      return window.localStorage.getItem(FALLBACK_PREFIX + key) ?? fallback;
    }
    const rows = await db.select<Array<{ value: string }>>(
      "SELECT value FROM app_settings WHERE key = $1 LIMIT 1",
      [key]
    );
    return rows[0]?.value ?? fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  const now = new Date().toISOString();
  if (settingsCache) {
    settingsCache.set(key, value);
  }
  try {
    const db = await getDb();
    if (!db) {
      window.localStorage.setItem(FALLBACK_PREFIX + key, value);
      return;
    }
    await db.execute(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, value, now]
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

    const countTable = async (table: string): Promise<number> => {
      const rows = await db.select<Array<{ total: number }>>(
        `SELECT COUNT(*) as total FROM ${table}`
      );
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
