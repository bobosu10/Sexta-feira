import { getDb } from "./database";
import {
  AGENDA_CATEGORIES,
  createAgendaId,
  parseRecurrenceDays,
  serializeRecurrenceDays,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaRecurrence,
} from "./agendaUtils";

const LOCAL_AGENDA_KEY = "sexta_feira_agenda_v1";

function readLocalEvents(): AgendaEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AGENDA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as AgendaEvent[]) : [];
  } catch {
    return [];
  }
}

function writeLocalEvents(events: AgendaEvent[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LOCAL_AGENDA_KEY, JSON.stringify(events));
}

export interface SaveAgendaEventInput {
  id?: string;
  title: string;
  description?: string;
  category: AgendaCategory;
  color?: string;
  startAt: string;
  endAt?: string | null;
  isTask: boolean;
  completed?: boolean;
  remindBeforeMin: number;
  recurrence: AgendaRecurrence;
  recurrenceDays?: number[];
}

interface AgendaRow {
  id: string;
  title: string;
  description: string | null;
  category: string;
  color: string;
  start_at: string;
  end_at: string | null;
  is_task: number;
  completed: number;
  remind_before_min: number;
  recurrence: string | null;
  recurrence_days: string | null;
  last_reminded_occurrence: string | null;
  created_at: string;
}

function normalizeCategory(raw: string): AgendaCategory {
  if (raw in AGENDA_CATEGORIES) return raw as AgendaCategory;
  return "pessoal";
}

function normalizeRecurrence(raw: string | null | undefined): AgendaRecurrence {
  if (raw === "daily" || raw === "weekdays" || raw === "weekly" || raw === "monthly") {
    return raw;
  }
  return "none";
}

function mapAgendaRow(row: AgendaRow): AgendaEvent {
  const category = normalizeCategory(row.category);
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    category,
    color: row.color || AGENDA_CATEGORIES[category].color,
    startAt: row.start_at,
    endAt: row.end_at ?? null,
    isTask: Boolean(row.is_task),
    completed: Boolean(row.completed),
    remindBeforeMin: Number.isFinite(row.remind_before_min) ? Number(row.remind_before_min) : 10,
    recurrence: normalizeRecurrence(row.recurrence),
    recurrenceDays: parseRecurrenceDays(row.recurrence_days),
    lastRemindedOccurrence: row.last_reminded_occurrence ?? null,
    createdAt: row.created_at,
  };
}

export async function listAgendaEvents(): Promise<AgendaEvent[]> {
  const db = await getDb();
  if (!db) {
    return readLocalEvents().sort((a, b) => a.startAt.localeCompare(b.startAt));
  }

  const rows = await db.select<AgendaRow[]>(
    `SELECT id, title, description, category, color, start_at, end_at, is_task,
            completed, remind_before_min, recurrence, recurrence_days,
            last_reminded_occurrence, created_at
     FROM agenda_events
     ORDER BY start_at ASC`
  );
  return rows.map(mapAgendaRow);
}

export async function saveAgendaEvent(input: SaveAgendaEventInput): Promise<AgendaEvent> {
  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    throw new Error("Informe o título do compromisso ou tarefa.");
  }

  const startDate = new Date(input.startAt);
  if (Number.isNaN(startDate.getTime())) {
    throw new Error("Informe uma data e horário válidos.");
  }

  const now = new Date().toISOString();
  const id = input.id ?? createAgendaId();
  const category = normalizeCategory(input.category);
  const color = (input.color ?? "").trim() || AGENDA_CATEGORIES[category].color;
  const recurrence = input.recurrence ?? "none";
  const recurrenceDays = recurrence === "weekly" ? (input.recurrenceDays ?? []) : [];
  const serializedDays = serializeRecurrenceDays(recurrenceDays);

  const db = await getDb();
  if (!db) {
    const list = readLocalEvents();
    const existing = list.find((e) => e.id === id);
    const saved: AgendaEvent = {
      id,
      title: trimmedTitle,
      description: (input.description ?? "").trim(),
      category,
      color,
      startAt: startDate.toISOString(),
      endAt: input.endAt ?? null,
      isTask: Boolean(input.isTask),
      completed: input.completed ?? existing?.completed ?? false,
      remindBeforeMin: Number.isFinite(input.remindBeforeMin) ? input.remindBeforeMin : 10,
      recurrence,
      recurrenceDays,
      lastRemindedOccurrence:
        existing && existing.startAt === startDate.toISOString()
          ? existing.lastRemindedOccurrence
          : null,
      createdAt: existing?.createdAt ?? now,
    };
    const next = existing ? list.map((e) => (e.id === id ? saved : e)) : [...list, saved];
    writeLocalEvents(next);
    return saved;
  }

  const existingRows = await db.select<
    Array<{ created_at: string; completed: number; start_at: string; last_reminded_occurrence: string | null }>
  >(
    "SELECT created_at, completed, start_at, last_reminded_occurrence FROM agenda_events WHERE id = $1 LIMIT 1",
    [id]
  );

  const existing = existingRows[0];
  const createdAt = existing?.created_at ?? now;
  const completedBool = input.completed ?? Boolean(existing?.completed);
  const lastReminded =
    existing && existing.start_at === startDate.toISOString()
      ? existing.last_reminded_occurrence
      : null;

  if (existing) {
    await db.execute(
      `UPDATE agenda_events
       SET title = $1, description = $2, category = $3, color = $4, start_at = $5,
           end_at = $6, is_task = $7, completed = $8, remind_before_min = $9,
           recurrence = $10, recurrence_days = $11, last_reminded_occurrence = $12
       WHERE id = $13`,
      [
        trimmedTitle,
        (input.description ?? "").trim(),
        category,
        color,
        startDate.toISOString(),
        input.endAt ?? null,
        input.isTask ? 1 : 0,
        completedBool ? 1 : 0,
        input.remindBeforeMin,
        recurrence,
        serializedDays,
        lastReminded,
        id,
      ]
    );
  } else {
    await db.execute(
      `INSERT INTO agenda_events (
         id, title, description, category, color, start_at, end_at, is_task,
         completed, remind_before_min, recurrence, recurrence_days,
         last_reminded_occurrence, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NULL, $13)`,
      [
        id,
        trimmedTitle,
        (input.description ?? "").trim(),
        category,
        color,
        startDate.toISOString(),
        input.endAt ?? null,
        input.isTask ? 1 : 0,
        completedBool ? 1 : 0,
        input.remindBeforeMin,
        recurrence,
        serializedDays,
        createdAt,
      ]
    );
  }

  return {
    id,
    title: trimmedTitle,
    description: (input.description ?? "").trim(),
    category,
    color,
    startAt: startDate.toISOString(),
    endAt: input.endAt ?? null,
    isTask: Boolean(input.isTask),
    completed: completedBool,
    remindBeforeMin: input.remindBeforeMin,
    recurrence,
    recurrenceDays,
    lastRemindedOccurrence: lastReminded,
    createdAt,
  };
}

export async function toggleAgendaTaskCompleted(
  eventId: string,
  completed: boolean
): Promise<void> {
  const db = await getDb();
  if (!db) {
    const list = readLocalEvents();
    writeLocalEvents(list.map((e) => (e.id === eventId ? { ...e, completed } : e)));
    return;
  }

  await db.execute("UPDATE agenda_events SET completed = $1 WHERE id = $2", [
    completed ? 1 : 0,
    eventId,
  ]);
}

export async function markAgendaOccurrenceReminded(
  eventId: string,
  occurrenceKey: string
): Promise<void> {
  const db = await getDb();
  if (!db) {
    const list = readLocalEvents();
    writeLocalEvents(
      list.map((e) =>
        e.id === eventId ? { ...e, lastRemindedOccurrence: occurrenceKey } : e
      )
    );
    return;
  }

  await db.execute(
    "UPDATE agenda_events SET last_reminded_occurrence = $1 WHERE id = $2",
    [occurrenceKey, eventId]
  );
}

export async function deleteAgendaEvent(eventId: string): Promise<void> {
  const db = await getDb();
  if (!db) {
    const list = readLocalEvents();
    writeLocalEvents(list.filter((e) => e.id !== eventId));
    return;
  }

  await db.execute("DELETE FROM agenda_events WHERE id = $1", [eventId]);
}
