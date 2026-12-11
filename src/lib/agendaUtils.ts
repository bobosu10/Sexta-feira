export type AgendaCategory = "pessoal" | "trabalho" | "saude" | "estudos" | "financas";

export type AgendaRecurrence = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export type AgendaViewMode = "month" | "week" | "day";

export interface AgendaEvent {
  id: string;
  title: string;
  description: string;
  category: AgendaCategory;
  color: string;
  startAt: string; // ISO string
  endAt: string | null;
  isTask: boolean;
  completed: boolean;
  remindBeforeMin: number; // -1 = sem alerta, 0 = na hora, >0 = minutos antes
  recurrence: AgendaRecurrence;
  recurrenceDays: number[]; // 0=Dom ... 6=Sab (para semanal)
  lastRemindedOccurrence: string | null;
  createdAt: string;
}

export interface AgendaOccurrence {
  occurrenceKey: string;
  event: AgendaEvent;
  dateKey: string;
  startDate: Date;
  endDate: Date | null;
}

export interface AgendaAlertPayload {
  eventId: string;
  occurrenceKey: string;
  title: string;
  category: AgendaCategory;
  color: string;
  startAt: string;
  remindBeforeMin: number;
  minutesUntilStart: number;
  triggeredAtMs: number;
  isTest?: boolean;
}

export const AGENDA_CATEGORIES: Record<
  AgendaCategory,
  { label: string; color: string; badgeClass: string }
> = {
  pessoal: {
    label: "Pessoal",
    color: "#8B5CF6",
    badgeClass: "border-violet-400/35 bg-violet-500/14 text-violet-200",
  },
  trabalho: {
    label: "Trabalho",
    color: "#38BDF8",
    badgeClass: "border-sky-400/35 bg-sky-500/14 text-sky-200",
  },
  saude: {
    label: "Saúde",
    color: "#10B981",
    badgeClass: "border-emerald-400/35 bg-emerald-500/14 text-emerald-200",
  },
  estudos: {
    label: "Estudos",
    color: "#F59E0B",
    badgeClass: "border-amber-400/35 bg-amber-500/14 text-amber-200",
  },
  financas: {
    label: "Finanças",
    color: "#EC4899",
    badgeClass: "border-pink-400/35 bg-pink-500/14 text-pink-200",
  },
};

export const AGENDA_CATEGORY_ORDER: AgendaCategory[] = [
  "pessoal",
  "trabalho",
  "saude",
  "estudos",
  "financas",
];

export const AGENDA_COLOR_SWATCHES = [
  "#8B5CF6",
  "#38BDF8",
  "#10B981",
  "#F59E0B",
  "#EC4899",
  "#F43F5E",
];

export const RECURRENCE_META: Record<AgendaRecurrence, { label: string; short: string }> = {
  none: { label: "Evento único", short: "Único" },
  daily: { label: "Todos os dias", short: "Diária" },
  weekdays: { label: "Dias úteis (Seg–Sex)", short: "Seg–Sex" },
  weekly: { label: "Semanal", short: "Semanal" },
  monthly: { label: "Mensal", short: "Mensal" },
};

export const RECURRENCE_ORDER: AgendaRecurrence[] = [
  "none",
  "daily",
  "weekdays",
  "weekly",
  "monthly",
];

export const REMIND_OPTIONS: Array<{ value: number; label: string }> = [
  { value: -1, label: "Sem alerta" },
  { value: 0, label: "Na hora exata" },
  { value: 5, label: "5 min antes" },
  { value: 10, label: "10 min antes" },
  { value: 15, label: "15 min antes" },
  { value: 30, label: "30 min antes" },
  { value: 60, label: "1 hora antes" },
];

export const WEEKDAY_LABELS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function createAgendaId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `evt_${crypto.randomUUID()}`;
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

export function addDays(date: Date, delta: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + delta);
  return next;
}

export function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function combineDateAndTime(dateKey: string, timeHHMM: string): string {
  const [yearStr, monthStr, dayStr] = dateKey.split("-");
  const [hourStr, minStr] = timeHHMM.split(":");
  const d = new Date(
    Number(yearStr),
    Math.max(0, Number(monthStr) - 1),
    Number(dayStr),
    Number(hourStr) || 0,
    Number(minStr) || 0,
    0,
    0
  );
  return d.toISOString();
}

export function parseRecurrenceDays(raw: string | null | undefined): number[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

export function serializeRecurrenceDays(days: number[]): string | null {
  if (!days.length) return null;
  const unique = Array.from(new Set(days.filter((n) => n >= 0 && n <= 6))).sort((a, b) => a - b);
  return unique.length > 0 ? unique.join(",") : null;
}

export function doesEventOccurOnDate(event: AgendaEvent, targetDate: Date): boolean {
  const baseStart = new Date(event.startAt);
  if (Number.isNaN(baseStart.getTime())) return false;

  const targetDay = startOfLocalDay(targetDate);
  const startDay = startOfLocalDay(baseStart);

  if (targetDay.getTime() < startDay.getTime()) return false;

  switch (event.recurrence) {
    case "none":
      return targetDay.getTime() === startDay.getTime();
    case "daily":
      return true;
    case "weekdays": {
      const dow = targetDay.getDay();
      return dow >= 1 && dow <= 5;
    }
    case "weekly": {
      const days = event.recurrenceDays.length > 0 ? event.recurrenceDays : [startDay.getDay()];
      return days.includes(targetDay.getDay());
    }
    case "monthly": {
      const desiredDay = startDay.getDate();
      const lastDayOfTargetMonth = new Date(
        targetDay.getFullYear(),
        targetDay.getMonth() + 1,
        0
      ).getDate();
      const effectiveDay = Math.min(desiredDay, lastDayOfTargetMonth);
      return targetDay.getDate() === effectiveDay;
    }
    default:
      return false;
  }
}

export function buildOccurrenceForDate(event: AgendaEvent, targetDate: Date): AgendaOccurrence {
  const baseStart = new Date(event.startAt);
  const startDate = new Date(
    targetDate.getFullYear(),
    targetDate.getMonth(),
    targetDate.getDate(),
    baseStart.getHours(),
    baseStart.getMinutes(),
    0,
    0
  );

  let endDate: Date | null = null;
  if (event.endAt) {
    const baseEnd = new Date(event.endAt);
    if (!Number.isNaN(baseEnd.getTime())) {
      const durationMs = Math.max(0, baseEnd.getTime() - baseStart.getTime());
      endDate = new Date(startDate.getTime() + durationMs);
    }
  }

  const dateKey = toDateKey(startDate);
  const occurrenceKey = `${dateKey}T${formatTimeHHMM(startDate)}`;

  return {
    occurrenceKey,
    event,
    dateKey,
    startDate,
    endDate,
  };
}

export function expandEventsForRange(
  events: AgendaEvent[],
  rangeStart: Date,
  rangeEnd: Date
): AgendaOccurrence[] {
  const start = startOfLocalDay(rangeStart);
  const end = startOfLocalDay(rangeEnd);
  const results: AgendaOccurrence[] = [];

  for (let cursor = new Date(start); cursor.getTime() <= end.getTime(); cursor = addDays(cursor, 1)) {
    for (const event of events) {
      if (doesEventOccurOnDate(event, cursor)) {
        results.push(buildOccurrenceForDate(event, cursor));
      }
    }
  }

  results.sort((a, b) => a.startDate.getTime() - b.startDate.getTime());
  return results;
}

export function getMonthGridDates(anchorDate: Date): Date[] {
  const firstOfMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1);
  const startOffset = firstOfMonth.getDay(); // 0=Dom
  const gridStart = addDays(firstOfMonth, -startOffset);
  return Array.from({ length: 42 }, (_, idx) => addDays(gridStart, idx));
}

export function getWeekDates(anchorDate: Date): Date[] {
  const day = startOfLocalDay(anchorDate);
  const weekStart = addDays(day, -day.getDay());
  return Array.from({ length: 7 }, (_, idx) => addDays(weekStart, idx));
}

export function findDueAgendaAlerts(events: AgendaEvent[], now: Date): AgendaAlertPayload[] {
  const today = startOfLocalDay(now);
  const tomorrow = addDays(today, 1);
  const occurrences = expandEventsForRange(events, today, tomorrow);
  const nowMs = now.getTime();
  const due: AgendaAlertPayload[] = [];

  for (const occ of occurrences) {
    const { event, startDate, occurrenceKey } = occ;
    if (event.completed) continue;
    if (event.remindBeforeMin < 0) continue;
    if (event.lastRemindedOccurrence === occurrenceKey) continue;

    const triggerAtMs = startDate.getTime() - event.remindBeforeMin * 60_000;
    const graceEndMs = startDate.getTime() + 15 * 60_000;

    if (nowMs >= triggerAtMs && nowMs <= graceEndMs) {
      const minutesUntilStart = Math.max(0, Math.round((startDate.getTime() - nowMs) / 60_000));
      due.push({
        eventId: event.id,
        occurrenceKey,
        title: event.title,
        category: event.category,
        color: event.color,
        startAt: startDate.toISOString(),
        remindBeforeMin: event.remindBeforeMin,
        minutesUntilStart,
        triggeredAtMs: nowMs,
      });
    }
  }

  return due;
}
