import { getDb } from "@/lib/database";
import type { AiConversationTurn } from "./cloudAiEngine";

export interface AiChatHistoryEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider: string;
  model: string;
  executedTools: string[];
  createdAt: string;
}

const LOCAL_HISTORY_KEY = "sexta_feira_ai_chat_messages_v1";
const MAX_LOCAL_MESSAGES = 120;

function createMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalHistory(): AiChatHistoryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AiChatHistoryEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalHistory(items: AiChatHistoryEntry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_HISTORY_KEY,
      JSON.stringify(items.slice(-MAX_LOCAL_MESSAGES))
    );
  } catch {
    // Storage indisponível
  }
}

export async function appendAiChatMessage(input: {
  role: "user" | "assistant";
  content: string;
  provider: string;
  model?: string;
  executedTools?: string[];
}): Promise<AiChatHistoryEntry> {
  const entry: AiChatHistoryEntry = {
    id: createMessageId(),
    role: input.role,
    content: input.content.trim(),
    provider: input.provider,
    model: input.model ?? "",
    executedTools: input.executedTools ?? [],
    createdAt: new Date().toISOString(),
  };

  const db = await getDb();
  if (db) {
    try {
      await db.execute(
        `INSERT INTO ai_chat_messages (id, role, content, provider, model, executed_tools, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          entry.id,
          entry.role,
          entry.content,
          entry.provider,
          entry.model,
          JSON.stringify(entry.executedTools),
          entry.createdAt,
        ]
      );
      return entry;
    } catch {
      // Fallback seguro para localStorage caso a tabela ainda não exista em runtime antigo
    }
  }

  const current = readLocalHistory();
  current.push(entry);
  writeLocalHistory(current);
  return entry;
}

export async function listRecentAiChatMessages(limit = 10): Promise<AiChatHistoryEntry[]> {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select<
        Array<{
          id: string;
          role: string;
          content: string;
          provider: string;
          model: string;
          executed_tools: string;
          created_at: string;
        }>
      >(
        `SELECT id, role, content, provider, model, executed_tools, created_at
         FROM ai_chat_messages
         ORDER BY created_at DESC
         LIMIT $1`,
        [safeLimit]
      );

      return rows
        .reverse()
        .map((r) => {
          let tools: string[] = [];
          try {
            const parsed = JSON.parse(r.executed_tools);
            if (Array.isArray(parsed)) tools = parsed.map(String);
          } catch {
            tools = [];
          }
          return {
            id: r.id,
            role: r.role === "assistant" ? "assistant" : "user",
            content: r.content,
            provider: r.provider,
            model: r.model,
            executedTools: tools,
            createdAt: r.created_at,
          };
        });
    } catch {
      // Fallback para localStorage
    }
  }

  return readLocalHistory().slice(-safeLimit);
}

export async function countAiChatMessages(): Promise<number> {
  const db = await getDb();
  if (db) {
    try {
      const rows = await db.select<Array<{ c: number }>>(
        "SELECT COUNT(*) as c FROM ai_chat_messages"
      );
      return Number(rows[0]?.c ?? 0);
    } catch {
      // Fallback
    }
  }
  return readLocalHistory().length;
}

export async function clearAiChatHistory(): Promise<void> {
  const db = await getDb();
  if (db) {
    try {
      await db.execute("DELETE FROM ai_chat_messages");
    } catch {
      // Ignora caso tabela ausente
    }
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(LOCAL_HISTORY_KEY);
    } catch {
      // Ignora
    }
  }
}

export function toConversationTurns(entries: AiChatHistoryEntry[]): AiConversationTurn[] {
  return entries
    .filter((e) => e.content.trim().length > 0)
    .map((e) => ({
      role: e.role,
      content: e.content,
    }));
}
