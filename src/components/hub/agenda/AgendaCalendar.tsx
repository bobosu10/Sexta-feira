import { useMemo } from "react";
import { Bell, CheckCircle2, Circle, Clock, Repeat } from "lucide-react";
import {
  AGENDA_CATEGORIES,
  expandEventsForRange,
  formatTimeHHMM,
  getMonthGridDates,
  getWeekDates,
  RECURRENCE_META,
  toDateKey,
  WEEKDAY_LABELS,
  type AgendaEvent,
  type AgendaOccurrence,
  type AgendaViewMode,
} from "@/lib/agendaUtils";

interface AgendaCalendarProps {
  viewMode: AgendaViewMode;
  anchorDate: Date;
  selectedDate: Date;
  events: AgendaEvent[];
  onSelectDate: (date: Date) => void;
  onSelectEvent: (event: AgendaEvent) => void;
  onToggleTask: (event: AgendaEvent) => void;
}

export function AgendaCalendar({
  viewMode,
  anchorDate,
  selectedDate,
  events,
  onSelectDate,
  onSelectEvent,
  onToggleTask,
}: AgendaCalendarProps) {
  const todayKey = toDateKey(new Date());
  const selectedKey = toDateKey(selectedDate);

  const monthDates = useMemo(() => getMonthGridDates(anchorDate), [anchorDate]);
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  const occurrencesByDate = useMemo(() => {
    const start =
      viewMode === "month"
        ? monthDates[0]
        : viewMode === "week"
          ? weekDates[0]
          : selectedDate;
    const end =
      viewMode === "month"
        ? monthDates[monthDates.length - 1]
        : viewMode === "week"
          ? weekDates[weekDates.length - 1]
          : selectedDate;

    const list = expandEventsForRange(events, start, end);
    const map = new Map<string, AgendaOccurrence[]>();
    for (const occ of list) {
      const bucket = map.get(occ.dateKey) ?? [];
      bucket.push(occ);
      map.set(occ.dateKey, bucket);
    }
    return map;
  }, [viewMode, monthDates, weekDates, selectedDate, events]);

  /* ================= VISÃO MENSAL ================= */
  if (viewMode === "month") {
    const activeMonth = anchorDate.getMonth();
    return (
      <div
        data-testid="calendar-month-view"
        className="rounded-2xl border border-white/[0.07] bg-[#111119] p-4"
      >
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold uppercase tracking-[0.05em] text-[#7A7A92]">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="py-1.5">
              {label}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1.5">
          {monthDates.map((date) => {
            const key = toDateKey(date);
            const inMonth = date.getMonth() === activeMonth;
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;
            const dayOccs = occurrencesByDate.get(key) ?? [];

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectDate(date)}
                aria-label={date.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                className={`group flex min-h-[92px] flex-col justify-between rounded-xl border p-2 text-left transition-colors duration-150 ${
                  isSelected
                    ? "border-violet-400/60 bg-violet-500/14"
                    : isToday
                      ? "border-amber-400/40 bg-amber-500/[0.07]"
                      : inMonth
                        ? "border-white/[0.05] bg-[#0C0C14] hover:border-white/15 hover:bg-[#14141F]"
                        : "border-transparent bg-white/[0.015] opacity-45 hover:opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium ${
                      isToday
                        ? "bg-amber-400 font-semibold text-[#120E05]"
                        : isSelected
                          ? "bg-violet-500/30 font-semibold text-violet-100"
                          : "text-[#D4D4E4]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {dayOccs.length > 0 && (
                    <span className="tabular-nums text-[10px] text-[#7E7E96]">
                      {dayOccs.length}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex flex-col gap-1">
                  {dayOccs.slice(0, 2).map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className={`flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] leading-tight ${
                        occ.event.completed
                          ? "bg-white/[0.04] text-[#7D7D95] line-through"
                          : "bg-white/[0.06] text-[#EAEAF4]"
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: occ.event.color }}
                      />
                      <span className="truncate">{occ.event.title}</span>
                    </div>
                  ))}
                  {dayOccs.length > 2 && (
                    <span className="px-1 text-[10px] font-medium text-[#8C8CA4]">
                      +{dayOccs.length - 2} mais
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  /* ================= VISÃO SEMANAL ================= */
  if (viewMode === "week") {
    return (
      <div
        data-testid="calendar-week-view"
        className="rounded-2xl border border-white/[0.07] bg-[#111119] p-4"
      >
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
          {weekDates.map((date) => {
            const key = toDateKey(date);
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;
            const dayOccs = occurrencesByDate.get(key) ?? [];

            return (
              <div
                key={key}
                className={`flex min-h-[280px] flex-col rounded-xl border p-2.5 ${
                  isSelected
                    ? "border-violet-400/55 bg-violet-500/10"
                    : isToday
                      ? "border-amber-400/40 bg-amber-500/[0.06]"
                      : "border-white/[0.06] bg-[#0C0C14]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  className="mb-2.5 flex items-center justify-between border-b border-white/[0.06] pb-2 text-left"
                >
                  <span className="text-[11px] font-medium uppercase text-[#8A8AA2]">
                    {WEEKDAY_LABELS[date.getDay()]}
                  </span>
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${
                      isToday
                        ? "bg-amber-400 text-[#120E05]"
                        : "text-[#F4F4F8]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                </button>

                <div className="flex flex-1 flex-col gap-1.5">
                  {dayOccs.map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className="group relative flex flex-col gap-1 rounded-lg border border-white/[0.07] bg-[#14141F] p-2 text-left transition-colors hover:border-white/20"
                      style={{ borderLeftWidth: 3, borderLeftColor: occ.event.color }}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(occ.event)}
                          className={`min-w-0 flex-1 text-left text-[11.5px] font-medium leading-snug ${
                            occ.event.completed ? "text-[#7D7D95] line-through" : "text-[#F4F4F8]"
                          }`}
                        >
                          {occ.event.title}
                        </button>
                        {occ.event.isTask && (
                          <button
                            type="button"
                            onClick={() => onToggleTask(occ.event)}
                            aria-label={`Marcar tarefa ${occ.event.title}`}
                            className="shrink-0 text-[#9898AD] hover:text-emerald-300"
                          >
                            {occ.event.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="tabular-nums flex items-center gap-1.5 text-[10px] text-[#8E8EA6]">
                        <span>{formatTimeHHMM(occ.startDate)}</span>
                        {occ.event.recurrence !== "none" && (
                          <Repeat className="h-2.5 w-2.5 text-violet-300" />
                        )}
                      </div>
                    </div>
                  ))}

                  {dayOccs.length === 0 && (
                    <div className="flex flex-1 items-center justify-center text-[11px] text-[#5B5B72]">
                      Livre
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  /* ================= VISÃO DIÁRIA ================= */
  const dayOccs = occurrencesByDate.get(selectedKey) ?? [];
  const fullDayTitle = selectedDate.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  return (
    <div
      data-testid="calendar-day-view"
      className="flex flex-col gap-3 rounded-2xl border border-white/[0.07] bg-[#111119] p-5"
    >
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
        <div>
          <h3 className="text-[15.5px] font-semibold capitalize text-[#F4F4F8]">
            {fullDayTitle}
          </h3>
          <p className="text-[12px] text-[#86869E]">
            {dayOccs.length === 0
              ? "Nenhum compromisso ou rotina neste dia."
              : `${dayOccs.length} ${dayOccs.length === 1 ? "item agendado" : "itens agendados"}`}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5">
        {dayOccs.map((occ) => {
          const catMeta = AGENDA_CATEGORIES[occ.event.category];
          return (
            <div
              key={`${occ.event.id}_${occ.occurrenceKey}`}
              className="flex items-start justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#0C0C14] p-4 transition-colors hover:border-white/15"
              style={{ borderLeftWidth: 4, borderLeftColor: occ.event.color }}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {occ.event.isTask && (
                  <button
                    type="button"
                    onClick={() => onToggleTask(occ.event)}
                    aria-label={`Alternar conclusão de ${occ.event.title}`}
                    className="mt-0.5 shrink-0 text-[#9898AD] hover:text-emerald-300"
                  >
                    {occ.event.completed ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />
                    ) : (
                      <Circle className="h-4.5 w-4.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onSelectEvent(occ.event)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[14px] font-semibold ${
                        occ.event.completed ? "text-[#7D7D95] line-through" : "text-[#F4F4F8]"
                      }`}
                    >
                      {occ.event.title}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10.5px] font-medium ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                    {occ.event.isTask && (
                      <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] text-[#B8B8CC]">
                        Tarefa
                      </span>
                    )}
                    {occ.event.recurrence !== "none" && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-violet-400/30 bg-violet-500/12 px-1.5 py-0.5 text-[10px] text-violet-200">
                        <Repeat className="h-2.5 w-2.5" />
                        {RECURRENCE_META[occ.event.recurrence].short}
                      </span>
                    )}
                  </div>

                  {occ.event.description && (
                    <p className="mt-1 text-[12.5px] text-[#9292AA]">{occ.event.description}</p>
                  )}

                  <div className="tabular-nums mt-2 flex flex-wrap items-center gap-3 text-[11.5px] text-[#808098]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimeHHMM(occ.startDate)}
                      {occ.endDate ? ` – ${formatTimeHHMM(occ.endDate)}` : ""}
                    </span>
                    {occ.event.remindBeforeMin >= 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-300/90">
                        <Bell className="h-3.5 w-3.5" />
                        {occ.event.remindBeforeMin === 0
                          ? "Alerta na hora"
                          : `Alerta ${occ.event.remindBeforeMin} min antes`}
                      </span>
                    )}
                  </div>
                </button>
              </div>
            </div>
          );
        })}

        {dayOccs.length === 0 && (
          <div className="rounded-xl border border-dashed border-white/[0.08] py-12 text-center text-[13px] text-[#7D7D95]">
            Dia livre! Use o botão <strong>Novo item</strong> para cadastrar compromissos, tarefas ou
            rotinas recorrentes.
          </div>
        )}
      </div>
    </div>
  );
}
