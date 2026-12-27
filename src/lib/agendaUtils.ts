export type AgendaCategory = "pessoal" | "trabalho" | "saude" | "estudos" | "financas";

export type AgendaRecurrence = "none" | "daily" | "weekdays" | "weekly" | "monthly";

export type AgendaViewMode = "month" | "week" | "day" | "list";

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
  attendeesEmails?: string[];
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
  "#22C55E",
  "#F97316",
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

export interface SpecialDateInfo {
  label: string;
  kind: "holiday" | "commemorative";
}

/** Algoritmo de Meeus/Jones/Butcher para calcular o domingo de Páscoa em qualquer ano gregoriano. */
function computeEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Mar, 4=Abr
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

const FIXED_BR_SPECIAL_DATES: Record<string, SpecialDateInfo> = {
  "01-01": { label: "Ano Novo", kind: "holiday" },
  "04-21": { label: "Tiradentes", kind: "holiday" },
  "05-01": { label: "Dia do Trabalho", kind: "holiday" },
  "06-12": { label: "Dia dos Namorados", kind: "commemorative" },
  "09-07": { label: "Independência do Brasil", kind: "holiday" },
  "10-12": { label: "Nossa Sra. Aparecida", kind: "holiday" },
  "11-02": { label: "Finados", kind: "holiday" },
  "11-15": { label: "Proclamação da República", kind: "holiday" },
  "11-20": { label: "Consciência Negra", kind: "holiday" },
  "12-24": { label: "Véspera de Natal", kind: "commemorative" },
  "12-25": { label: "Natal", kind: "holiday" },
  "12-31": { label: "Véspera de Ano Novo", kind: "commemorative" },
};

/**
 * Retorna feriado nacional brasileiro ou data comemorativa especial para a data fornecida.
 */
export function getBrazilianSpecialDate(date: Date): SpecialDateInfo | null {
  const year = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const mmdd = `${mm}-${dd}`;

  if (FIXED_BR_SPECIAL_DATES[mmdd]) {
    return FIXED_BR_SPECIAL_DATES[mmdd];
  }

  // Datas móveis baseadas na Páscoa
  const key = toDateKey(date);
  const easter = computeEasterDate(year);
  if (key === toDateKey(addDays(easter, -47))) {
    return { label: "Carnaval", kind: "holiday" };
  }
  if (key === toDateKey(addDays(easter, -2))) {
    return { label: "Sexta-Feira Santa", kind: "holiday" };
  }
  if (key === toDateKey(easter)) {
    return { label: "Páscoa", kind: "holiday" };
  }
  if (key === toDateKey(addDays(easter, 60))) {
    return { label: "Corpus Christi", kind: "holiday" };
  }

  // Dia das Mães (2º domingo de maio) e Dia dos Pais (2º domingo de agosto)
  if (date.getDay() === 0 && date.getDate() >= 8 && date.getDate() <= 14) {
    if (date.getMonth() === 4) return { label: "Dia das Mães", kind: "commemorative" };
    if (date.getMonth() === 7) return { label: "Dia dos Pais", kind: "commemorative" };
  }

  return null;
}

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

const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

export function parseAttendeeEmails(raw: string | string[] | null | undefined): string[] {
  if (!raw) return [];
  const tokens = Array.isArray(raw) ? raw : raw.split(/[,;\s]+/);
  const seen = new Set<string>();
  const valid: string[] = [];
  for (const item of tokens) {
    const clean = item.trim().toLowerCase();
    if (!clean || !SIMPLE_EMAIL_RE.test(clean) || seen.has(clean)) continue;
    seen.add(clean);
    valid.push(clean);
  }
  return valid;
}

export function serializeAttendeeEmails(emails: string[] | null | undefined): string {
  return parseAttendeeEmails(emails).join(",");
}

export function addMinutesToTimeHHMM(timeHHMM: string, deltaMinutes: number): string {
  const [hStr, mStr] = timeHHMM.split(":");
  const baseTotal = (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
  const clamped = Math.max(0, Math.min(23 * 60 + 59, baseTotal + deltaMinutes));
  const hours = Math.floor(clamped / 60);
  const mins = clamped % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function getEventDurationMinutes(
  event: Pick<AgendaEvent, "startAt" | "endAt">,
  fallbackMinutes = 60
): number {
  const start = new Date(event.startAt);
  if (Number.isNaN(start.getTime())) return fallbackMinutes;
  if (!event.endAt) return fallbackMinutes;
  const end = new Date(event.endAt);
  if (Number.isNaN(end.getTime())) return fallbackMinutes;
  const diffMin = Math.round((end.getTime() - start.getTime()) / 60_000);
  return diffMin >= 15 ? Math.min(diffMin, 12 * 60) : fallbackMinutes;
}

/**
 * Recalcula startAt e endAt preservando a duração original do evento ao arrastá-lo para outra faixa de horário/dia.
 */
export function moveAgendaEventToSlot(
  event: Pick<AgendaEvent, "startAt" | "endAt">,
  targetDateKey: string,
  targetTimeHHMM: string
): { startAt: string; endAt: string } {
  const durationMin = getEventDurationMinutes(event, 60);
  const newStartIso = combineDateAndTime(targetDateKey, targetTimeHHMM);
  const newStart = new Date(newStartIso);
  const newEnd = new Date(newStart.getTime() + durationMin * 60_000);
  return {
    startAt: newStart.toISOString(),
    endAt: newEnd.toISOString(),
  };
}

export interface DragSelectionResult {
  minDayIdx: number;
  maxDayIdx: number;
  minHour: number;
  maxHour: number;
  startDateKey: string;
  startTime: string;
  endTime: string;
  dayIndices: number[];
  weekdays: number[];
  isMultiDay: boolean;
}

/**
 * Calcula a área retangular (dias e faixa de horários) envolvida ao clicar, segurar e arrastar na grade.
 */
export function computeDragSelectionRange(
  weekDates: Date[],
  anchorDayIdx: number,
  anchorHour: number,
  currentDayIdx: number,
  currentHour: number
): DragSelectionResult {
  const maxDayBound = Math.max(0, weekDates.length - 1);
  const minDayIdx = Math.max(0, Math.min(anchorDayIdx, currentDayIdx, maxDayBound));
  const maxDayIdx = Math.max(0, Math.min(Math.max(anchorDayIdx, currentDayIdx), maxDayBound));
  const minHour = Math.max(0, Math.min(anchorHour, currentHour, 23));
  const maxHour = Math.max(0, Math.min(Math.max(anchorHour, currentHour), 23));

  const startDate = weekDates[minDayIdx] ?? new Date();
  const startTime = `${String(minHour).padStart(2, "0")}:00`;
  const endHourVal = maxHour + 1;
  const endTime = endHourVal >= 24 ? "23:59" : `${String(endHourVal).padStart(2, "0")}:00`;

  const dayIndices: number[] = [];
  const weekdays: number[] = [];
  for (let i = minDayIdx; i <= maxDayIdx; i += 1) {
    dayIndices.push(i);
    if (weekDates[i]) {
      weekdays.push(weekDates[i].getDay());
    }
  }

  return {
    minDayIdx,
    maxDayIdx,
    minHour,
    maxHour,
    startDateKey: toDateKey(startDate),
    startTime,
    endTime,
    dayIndices,
    weekdays: Array.from(new Set(weekdays)).sort((a, b) => a - b),
    isMultiDay: maxDayIdx > minDayIdx,
  };
}

export function buildEventInviteEmailContent(event: AgendaEvent): {
  subject: string;
  body: string;
} {
  const start = new Date(event.startAt);
  const end = event.endAt ? new Date(event.endAt) : null;
  const dateLabel = start.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
  const startTime = formatTimeHHMM(start);
  const endTime = end && !Number.isNaN(end.getTime()) ? formatTimeHHMM(end) : null;
  const timeRange = endTime ? `${startTime} às ${endTime}` : startTime;
  const recLabel = RECURRENCE_META[event.recurrence]?.label ?? "Evento único";

  const lines = [
    `Olá! Você recebeu um convite pela agenda da Sexta-Feira:`,
    ``,
    `Evento: ${event.title}`,
    `Data: ${dateLabel}`,
    `Horário: ${timeRange}`,
    `Frequência: ${recLabel}`,
    `Categoria: ${AGENDA_CATEGORIES[event.category]?.label ?? "Pessoal"}`,
  ];

  if (event.description.trim()) {
    lines.push(``, `Detalhes:`, event.description.trim());
  }

  lines.push(``, `— Enviado automaticamente pela Assistente Virtual Sexta-Feira`);

  return {
    subject: `Convite: ${event.title} (${dateLabel} · ${startTime})`,
    body: lines.join("\n"),
  };
}

/**
 * Gera URL segura do Gmail Web (HTTPS) com destinatários, assunto e corpo do convite já preenchidos,
 * usada como fallback imediato quando o usuário ainda não conectou uma conta na aba E-mail.
 */
export function buildGmailInviteComposeUrl(event: AgendaEvent): string {
  const recipients = parseAttendeeEmails(event.attendeesEmails).join(",");
  const { subject, body } = buildEventInviteEmailContent(event);
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: recipients,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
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
