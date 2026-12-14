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
        className="rounded-3xl bg-[#15151E] p-5"
      >
        <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold uppercase tracking-[0.07em] text-[#7F7F97]">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="pb-2">
              {label}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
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
                className={`group flex min-h-[96px] cursor-pointer flex-col justify-between rounded-2xl p-2.5 text-left transition-all duration-150 ${
                  isSelected
                    ? "bg-violet-500/18 ring-1 ring-violet-400/50"
                    : isToday
                      ? "bg-amber-500/[0.11] ring-1 ring-amber-400/35"
                      : inMonth
                        ? "bg-[#1C1C26] hover:bg-[#232331]"
                        : "bg-white/[0.015] opacity-40 hover:opacity-75"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium ${
                      isToday
                        ? "bg-amber-400 font-semibold text-[#120E05]"
                        : isSelected
                          ? "bg-violet-500/35 font-semibold text-violet-100"
                          : "text-[#D8D8E8]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {dayOccs.length > 0 && (
                    <span className="tabular-nums rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] font-medium text-[#A2A2BA]">
                      {dayOccs.length}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex flex-col gap-1">
                  {dayOccs.slice(0, 2).map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className={`flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-[10.5px] leading-tight ${
                        occ.event.completed
                          ? "bg-white/[0.04] text-[#7D7D95] line-through"
                          : "bg-white/[0.07] text-[#F0F0F8]"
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
                    <span className="px-1 text-[10px] font-medium text-[#9292AA]">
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
        className="rounded-3xl bg-[#15151E] p-5"
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-7">
          {weekDates.map((date) => {
            const key = toDateKey(date);
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;
            const dayOccs = occurrencesByDate.get(key) ?? [];

            return (
              <div
                key={key}
                className={`flex min-h-[300px] flex-col rounded-2xl p-2.5 transition-colors ${
                  isSelected
                    ? "bg-violet-500/14 ring-1 ring-violet-400/40"
                    : isToday
                      ? "bg-amber-500/[0.09] ring-1 ring-amber-400/30"
                      : "bg-[#1B1B25]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  className="mb-3 flex cursor-pointer items-center justify-between pb-1.5 text-left"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8E8EA6]">
                    {WEEKDAY_LABELS[date.getDay()]}
                  </span>
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${
                      isToday ? "bg-amber-400 text-[#120E05]" : "text-[#F4F4F8]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                </button>

                <div className="flex flex-1 flex-col gap-2">
                  {dayOccs.map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className="group relative flex flex-col gap-1.5 overflow-hidden rounded-xl bg-[#232331] p-2.5 pl-3 text-left transition-colors hover:bg-[#2A2A3B]"
                    >
                      <span
                        className="absolute inset-y-2 left-1 w-1 rounded-full"
                        style={{ backgroundColor: occ.event.color }}
                      />
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(occ.event)}
                          className={`min-w-0 flex-1 cursor-pointer text-left text-[11.5px] font-medium leading-snug ${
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
                            className="shrink-0 cursor-pointer text-[#9898AD] hover:text-emerald-300"
                          >
                            {occ.event.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="tabular-nums flex items-center gap-1.5 text-[10px] text-[#9292AA]">
                        <span>{formatTimeHHMM(occ.startDate)}</span>
                        {occ.event.recurrence !== "none" && (
                          <Repeat className="h-2.5 w-2.5 text-violet-300" />
                        )}
                      </div>
                    </div>
                  ))}

                  {dayOccs.length === 0 && (
                    <div className="flex flex-1 items-center justify-center text-[11px] text-[#64647B]">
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
      className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6"
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-[17px] font-semibold capitalize tracking-[-0.02em] text-[#F4F4F8]">
            {fullDayTitle}
          </h3>
          <p className="mt-0.5 text-[12.5px] text-[#8E8EA6]">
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
              className="relative flex items-start justify-between gap-3 overflow-hidden rounded-2xl bg-[#1C1C26] p-4 pl-5 transition-colors hover:bg-[#222230]"
            >
              <span
                className="absolute inset-y-3 left-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: occ.event.color }}
              />
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {occ.event.isTask && (
                  <button
                    type="button"
                    onClick={() => onToggleTask(occ.event)}
                    aria-label={`Alternar conclusão de ${occ.event.title}`}
                    className="mt-0.5 shrink-0 cursor-pointer text-[#9898AD] hover:text-emerald-300"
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
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[14.5px] font-semibold ${
                        occ.event.completed ? "text-[#7D7D95] line-through" : "text-[#F4F4F8]"
                      }`}
                    >
                      {occ.event.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-medium ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                    {occ.event.isTask && (
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[10px] text-[#C4C4D8]">
                        Tarefa
                      </span>
                    )}
                    {occ.event.recurrence !== "none" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/16 px-2 py-0.5 text-[10px] text-violet-200">
                        <Repeat className="h-2.5 w-2.5" />
                        {RECURRENCE_META[occ.event.recurrence].short}
                      </span>
                    )}
                  </div>

                  {occ.event.description && (
                    <p className="mt-1.5 text-[12.5px] text-[#9898B0]">{occ.event.description}</p>
                  )}

                  <div className="tabular-nums mt-2.5 flex flex-wrap items-center gap-3 text-[11.5px] text-[#8888A0]">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-0.5">
                      <Clock className="h-3 w-3" />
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
          <div className="rounded-2xl bg-[#1A1A24] py-14 text-center text-[13px] text-[#84849C]">
            Dia livre! Use o botão <strong className="text-[#E4E4F0]">Novo item</strong> para
            cadastrar compromissos, tarefas ou rotinas recorrentes.
          </div>
        )}
      </div>
    </div>
  );
}
