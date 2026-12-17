import { useMemo } from "react";
import { Bell, CheckCircle2, Circle, Clock, Plus, Repeat, Sparkles } from "lucide-react";
import {
  AGENDA_CATEGORIES,
  AGENDA_CATEGORY_ORDER,
  expandEventsForRange,
  formatTimeHHMM,
  getBrazilianSpecialDate,
  getMonthGridDates,
  getWeekDates,
  RECURRENCE_META,
  toDateKey,
  WEEKDAY_LABELS,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaOccurrence,
  type AgendaViewMode,
} from "@/lib/agendaUtils";

interface AgendaCalendarProps {
  viewMode: AgendaViewMode;
  anchorDate: Date;
  selectedDate: Date;
  events: AgendaEvent[];
  categoryFilter?: AgendaCategory | null;
  onChangeCategoryFilter?: (cat: AgendaCategory | null) => void;
  onSelectDate: (date: Date) => void;
  onQuickCreateDate?: (date: Date) => void;
  onSelectEvent: (event: AgendaEvent) => void;
  onToggleTask: (event: AgendaEvent) => void;
}

export function AgendaCalendar({
  viewMode,
  anchorDate,
  selectedDate,
  events,
  categoryFilter = null,
  onChangeCategoryFilter,
  onSelectDate,
  onQuickCreateDate,
  onSelectEvent,
  onToggleTask,
}: AgendaCalendarProps) {
  const todayKey = toDateKey(new Date());
  const selectedKey = toDateKey(selectedDate);

  const visibleEvents = useMemo(
    () => (categoryFilter ? events.filter((e) => e.category === categoryFilter) : events),
    [events, categoryFilter]
  );

  const monthDates = useMemo(() => getMonthGridDates(anchorDate), [anchorDate]);
  const weekDates = useMemo(() => getWeekDates(anchorDate), [anchorDate]);

  const occurrencesByDate = useMemo(() => {
    const start =
      viewMode === "month" || viewMode === "list"
        ? monthDates[0]
        : viewMode === "week"
          ? weekDates[0]
          : selectedDate;
    const end =
      viewMode === "month" || viewMode === "list"
        ? monthDates[monthDates.length - 1]
        : viewMode === "week"
          ? weekDates[weekDates.length - 1]
          : selectedDate;

    const list = expandEventsForRange(visibleEvents, start, end);
    const map = new Map<string, AgendaOccurrence[]>();
    for (const occ of list) {
      const bucket = map.get(occ.dateKey) ?? [];
      bucket.push(occ);
      map.set(occ.dateKey, bucket);
    }
    return map;
  }, [viewMode, monthDates, weekDates, selectedDate, visibleEvents]);

  /* ================= VISÃO MENSAL (INSPIRADA EM REF-13) ================= */
  if (viewMode === "month") {
    const activeMonth = anchorDate.getMonth();
    return (
      <div
        data-testid="calendar-month-view"
        className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-5"
      >
        <div className="grid grid-cols-7 gap-2 text-center text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#7F7F97]">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="pb-1">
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
            const special = getBrazilianSpecialDate(date);
            const isHoliday = special?.kind === "holiday";

            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                onClick={() => onSelectDate(date)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectDate(date);
                  }
                }}
                aria-label={date.toLocaleDateString("pt-BR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
                className={`group relative flex min-h-[104px] cursor-pointer flex-col justify-between rounded-2xl p-2.5 text-left transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60 ${
                  isSelected
                    ? "bg-violet-500/18 ring-1 ring-violet-400/60"
                    : isHoliday && inMonth
                      ? "bg-rose-500/[0.11] ring-1 ring-rose-400/35 hover:bg-rose-500/[0.16]"
                      : isToday
                        ? "bg-amber-500/[0.11] ring-1 ring-amber-400/40"
                        : inMonth
                          ? "bg-[#1C1C26] hover:bg-[#232331]"
                          : "bg-white/[0.015] opacity-40 hover:opacity-75"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-medium ${
                      isToday
                        ? "bg-rose-500 font-semibold text-white"
                        : isSelected
                          ? "bg-violet-500/35 font-semibold text-violet-100"
                          : "text-[#D8D8E8]"
                    }`}
                  >
                    {date.getDate()}
                  </span>

                  <div className="flex items-center gap-1">
                    {dayOccs.length > 0 && (
                      <span className="tabular-nums rounded-full bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] font-medium text-[#A2A2BA]">
                        {dayOccs.length}
                      </span>
                    )}
                    {onQuickCreateDate && inMonth && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickCreateDate(date);
                        }}
                        title={`Novo item em ${date.getDate()}/${date.getMonth() + 1}`}
                        aria-label={`Adicionar compromisso em ${date.getDate()}/${date.getMonth() + 1}`}
                        className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#8E8EA6] opacity-0 transition-opacity hover:bg-white/[0.12] hover:text-white group-hover:opacity-100"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-1.5 flex flex-col gap-1">
                  {special && (
                    <span
                      className={`inline-flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold leading-tight ${
                        isHoliday
                          ? "bg-rose-500/20 text-rose-200"
                          : "bg-amber-500/14 text-amber-200"
                      }`}
                    >
                      <span aria-hidden="true">★</span>
                      <span className="truncate">{special.label}</span>
                    </span>
                  )}

                  {dayOccs.slice(0, special ? 1 : 2).map((occ) => (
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
                  {dayOccs.length > (special ? 1 : 2) && (
                    <span className="px-1 text-[10px] font-medium text-[#9292AA]">
                      +{dayOccs.length - (special ? 1 : 2)} mais
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Legenda editorial de categorias + feriados (estilo ref-13) */}
        <div
          data-testid="agenda-category-legend"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3"
        >
          <div className="flex flex-wrap items-center gap-2">
            {AGENDA_CATEGORY_ORDER.map((cat) => {
              const meta = AGENDA_CATEGORIES[cat];
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-label={`Filtrar categoria ${meta.label}`}
                  onClick={() => onChangeCategoryFilter?.(active ? null : cat)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-all ${
                    active
                      ? "bg-white/[0.14] text-white ring-1 ring-white/25"
                      : categoryFilter
                        ? "text-[#6D6D84] hover:text-[#D4D4E4]"
                        : "text-[#9C9CB4] hover:bg-white/[0.05] hover:text-[#F4F4F8]"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-[3px]"
                    style={{ backgroundColor: meta.color }}
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/12 px-2.5 py-1 text-[10.5px] font-medium text-rose-200">
              <Sparkles className="h-3 w-3" />
              <span>Feriados BR</span>
            </span>
          </div>

          <span className="text-[11px] text-[#7B7B93]">
            Clique num dia para ver ou criar compromissos
          </span>
        </div>
      </div>
    );
  }

  /* ================= VISÃO LISTA (INSPIRADA EM REF-13) ================= */
  if (viewMode === "list") {
    const activeMonth = anchorDate.getMonth();
    const monthDays = monthDates.filter((d) => d.getMonth() === activeMonth);
    const populatedDays = monthDays
      .map((date) => {
        const key = toDateKey(date);
        return {
          date,
          key,
          special: getBrazilianSpecialDate(date),
          occs: occurrencesByDate.get(key) ?? [],
        };
      })
      .filter((d) => d.occs.length > 0 || d.special !== null);

    return (
      <div
        data-testid="calendar-list-view"
        className="flex flex-col gap-3 rounded-3xl bg-[#15151E] p-6"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[16px] font-semibold capitalize tracking-[-0.02em] text-[#F4F4F8]">
              Lista de{" "}
              {anchorDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
            </h3>
            <p className="mt-0.5 text-[12px] text-[#8E8EA6]">
              Compromissos, tarefas e feriados brasileiros em ordem cronológica
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {populatedDays.map((entry) => (
            <div key={entry.key} className="rounded-2xl bg-[#1C1C26] p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectDate(entry.date)}
                  className="cursor-pointer text-[12.5px] font-semibold capitalize text-[#ECECF6] hover:text-violet-300"
                >
                  {entry.date.toLocaleDateString("pt-BR", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                  })}
                </button>
                {entry.special && (
                  <span className="rounded-full bg-rose-500/18 px-2.5 py-0.5 text-[10px] font-semibold text-rose-200">
                    ★ {entry.special.label}
                  </span>
                )}
              </div>

              {entry.occs.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {entry.occs.map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className="flex items-center justify-between gap-2 rounded-xl bg-[#15151E] px-3 py-2 text-[12.5px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {occ.event.isTask ? (
                          <button
                            type="button"
                            onClick={() => onToggleTask(occ.event)}
                            aria-label={`Alternar tarefa ${occ.event.title}`}
                            className="cursor-pointer text-[#9898AD] hover:text-emerald-300"
                          >
                            {occ.event.completed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                        ) : (
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: occ.event.color }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectEvent(occ.event)}
                          className={`truncate cursor-pointer text-left font-medium ${
                            occ.event.completed ? "text-[#7D7D95] line-through" : "text-[#F4F4F8]"
                          }`}
                        >
                          {occ.event.title}
                        </button>
                      </div>
                      <span className="tabular-nums shrink-0 text-[11px] text-[#8E8EA6]">
                        {formatTimeHHMM(occ.startDate)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11.5px] text-[#84849C]">Sem compromissos neste feriado.</p>
              )}
            </div>
          ))}

          {populatedDays.length === 0 && (
            <div className="rounded-2xl bg-[#1A1A24] py-12 text-center text-[12.5px] text-[#84849C]">
              Nenhum compromisso ou data especial neste mês.
            </div>
          )}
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
            const special = getBrazilianSpecialDate(date);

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
                  className="mb-2 flex cursor-pointer items-center justify-between pb-1.5 text-left"
                >
                  <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#8E8EA6]">
                    {WEEKDAY_LABELS[date.getDay()]}
                  </span>
                  <span
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${
                      isToday ? "bg-rose-500 text-white" : "text-[#F4F4F8]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                </button>

                {special && (
                  <span className="mb-2 truncate rounded-md bg-rose-500/16 px-1.5 py-0.5 text-[9.5px] font-semibold text-rose-200">
                    ★ {special.label}
                  </span>
                )}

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
  const specialToday = getBrazilianSpecialDate(selectedDate);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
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

        {specialToday && (
          <span className="rounded-full bg-rose-500/18 px-3 py-1 text-[11.5px] font-semibold text-rose-200">
            ★ {specialToday.label}
          </span>
        )}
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
