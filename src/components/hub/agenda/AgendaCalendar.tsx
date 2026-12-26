import { useMemo } from "react";
import { Bell, CheckCircle2, Circle, Clock, Plus, Repeat, Sparkles } from "lucide-react";
import { PaperCalendarSheet } from "@/components/ui/PaperCalendarClock";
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

  const monthUpperTitle = `${anchorDate
    .toLocaleDateString("pt-BR", { month: "long" })
    .toUpperCase()} · ${anchorDate.getFullYear()}`;

  /* ================= VISÃO MENSAL — FOLHA FÍSICA DE CALENDÁRIO (REF-16 + REF-13) ================= */
  if (viewMode === "month") {
    const activeMonth = anchorDate.getMonth();
    const totalMonthOccs = monthDates
      .filter((d) => d.getMonth() === activeMonth)
      .reduce((acc, d) => acc + (occurrencesByDate.get(toDateKey(d))?.length ?? 0), 0);

    return (
      <PaperCalendarSheet
        testId="calendar-month-view"
        headerTitle={monthUpperTitle}
        headerSubtitle="Calendário Mensal · Clique num dia para ver ou agendar"
        headerRight={
          <span className="tabular-nums rounded-full bg-black/20 px-3 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-sm">
            {totalMonthOccs} {totalMonthOccs === 1 ? "compromisso" : "compromissos"}
          </span>
        }
      >
        <div className="flex flex-col gap-3.5">
          {/* Cabeçalho dos dias da semana estilo calendário impresso */}
          <div className="grid grid-cols-7 gap-2 border-b border-[#E4DFD6] pb-2 text-center text-[10.5px] font-bold uppercase tracking-[0.11em]">
            {WEEKDAY_LABELS.map((label, idx) => (
              <div
                key={label}
                className={idx === 0 || idx === 6 ? "text-[#C61D1D]" : "text-[#5E5B6B]"}
              >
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
              const isWeekend = date.getDay() === 0 || date.getDay() === 6;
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
                  className={`group relative flex min-h-[102px] cursor-pointer flex-col justify-between rounded-xl border p-2 text-left transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-violet-500/70 ${
                    isSelected
                      ? "border-violet-500/70 bg-violet-500/[0.08] shadow-sm ring-1 ring-violet-500/40"
                      : isHoliday && inMonth
                        ? "border-rose-300/80 bg-[#FDF1EE]/90 hover:bg-[#FCE6E1]"
                        : isToday
                          ? "border-[#DC2626]/55 bg-[#FFF4F1]"
                          : inMonth
                            ? "border-[#DFD6C7] bg-[#FFFDFA]/80 hover:border-[#C7BCAE] hover:bg-[#FFFDF9]"
                            : "border-[#E9E2D6]/60 bg-[#EDE6D9]/45 opacity-50 hover:opacity-75"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
                      className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-bold ${
                        isToday
                          ? "bg-[#DC2626] text-white shadow-sm"
                          : isSelected
                            ? "bg-violet-600 text-white"
                            : isHoliday || isWeekend
                              ? "text-[#C61D1D]"
                              : "text-[#17171F]"
                      }`}
                    >
                      {date.getDate()}
                    </span>

                    <div className="flex items-center gap-1">
                      {dayOccs.length > 0 && (
                        <span className="tabular-nums rounded-full bg-[#EAE5DC] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#545163]">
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
                          className="flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-[#6B687A] opacity-0 transition-opacity hover:bg-[#17171F]/10 hover:text-[#17171F] group-hover:opacity-100"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-1.5 flex flex-col gap-1">
                    {special && (
                      <span
                        className={`inline-flex items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[9.5px] font-bold leading-tight ${
                          isHoliday
                            ? "bg-[#DC2626]/12 text-[#B91C1C]"
                            : "bg-amber-500/15 text-[#92400E]"
                        }`}
                      >
                        <span aria-hidden="true">★</span>
                        <span className="truncate">{special.label}</span>
                      </span>
                    )}

                    {dayOccs.slice(0, special ? 1 : 2).map((occ) => (
                      <div
                        key={`${occ.event.id}_${occ.occurrenceKey}`}
                        className={`flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium leading-tight ${
                          occ.event.completed
                            ? "bg-[#EFECE6] text-[#848192] line-through"
                            : "bg-[#F3F0E9] text-[#1D1D27]"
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
                      <span className="px-1 text-[10px] font-semibold text-[#666376]">
                        +{dayOccs.length - (special ? 1 : 2)} mais
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Legenda editorial de categorias + feriados (com margem à direita para não sobrepor a dobra do papel) */}
          <div
            data-testid="agenda-category-legend"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E4DFD6] pt-3 pr-10"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {AGENDA_CATEGORY_ORDER.map((cat) => {
                const meta = AGENDA_CATEGORIES[cat];
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-label={`Filtrar categoria ${meta.label}`}
                    onClick={() => onChangeCategoryFilter?.(active ? null : cat)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                      active
                        ? "bg-[#17171F] text-white shadow-sm"
                        : categoryFilter
                          ? "text-[#8E8B9E] hover:text-[#17171F]"
                          : "bg-[#EFEBE3] text-[#454254] hover:bg-[#E5E0D6] hover:text-[#17171F]"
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
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626]/12 px-2.5 py-1 text-[10.5px] font-bold text-[#B91C1C]">
                <Sparkles className="h-3 w-3" />
                <span>Feriados BR</span>
              </span>
            </div>

            <span className="text-[11px] font-medium text-[#6B687A]">
              Folha física · Sexta-Feira
            </span>
          </div>
        </div>
      </PaperCalendarSheet>
    );
  }

  /* ================= VISÃO LISTA — FOLHA FÍSICA ================= */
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
      <PaperCalendarSheet
        testId="calendar-list-view"
        headerTitle={`LISTA · ${monthUpperTitle}`}
        headerSubtitle="Compromissos, tarefas e feriados brasileiros em ordem cronológica"
      >
        <div className="flex flex-col gap-2.5 pr-4">
          {populatedDays.map((entry) => (
            <div
              key={entry.key}
              className="rounded-2xl border border-[#E5E0D7] bg-white/85 p-4 shadow-[0_2px_8px_-4px_rgba(20,20,30,0.08)]"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectDate(entry.date)}
                  style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
                  className="cursor-pointer text-[13.5px] font-bold capitalize text-[#17171F] hover:text-[#C61D1D]"
                >
                  {entry.date.toLocaleDateString("pt-BR", {
                    weekday: "short",
                    day: "2-digit",
                    month: "short",
                  })}
                </button>
                {entry.special && (
                  <span className="rounded-full bg-[#DC2626]/12 px-2.5 py-0.5 text-[10px] font-bold text-[#B91C1C]">
                    ★ {entry.special.label}
                  </span>
                )}
              </div>

              {entry.occs.length > 0 ? (
                <div className="flex flex-col gap-1.5">
                  {entry.occs.map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#ECE7DE] bg-[#FAF8F4] px-3 py-2 text-[12.5px]"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {occ.event.isTask ? (
                          <button
                            type="button"
                            onClick={() => onToggleTask(occ.event)}
                            aria-label={`Alternar tarefa ${occ.event.title}`}
                            className="cursor-pointer text-[#6E6B7E] hover:text-emerald-600"
                          >
                            {occ.event.completed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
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
                          className={`truncate cursor-pointer text-left font-semibold ${
                            occ.event.completed ? "text-[#8C899A] line-through" : "text-[#17171F]"
                          }`}
                        >
                          {occ.event.title}
                        </button>
                      </div>
                      <span className="tabular-nums shrink-0 text-[11px] font-semibold text-[#666376]">
                        {formatTimeHHMM(occ.startDate)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11.5px] text-[#6E6B7E]">Sem compromissos neste feriado.</p>
              )}
            </div>
          ))}

          {populatedDays.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[#DDD7CC] bg-white/60 py-12 text-center text-[12.5px] text-[#6E6B7E]">
              Nenhum compromisso ou data especial neste mês.
            </div>
          )}
        </div>
      </PaperCalendarSheet>
    );
  }

  /* ================= VISÃO SEMANAL — FOLHA FÍSICA ================= */
  if (viewMode === "week") {
    const weekTitle = `${weekDates[0].toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
    })} – ${weekDates[6].toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })}`.toUpperCase();

    return (
      <PaperCalendarSheet
        testId="calendar-week-view"
        headerTitle={`SEMANA · ${weekTitle}`}
        headerSubtitle="Planejamento semanal na folha física"
      >
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-7">
          {weekDates.map((date) => {
            const key = toDateKey(date);
            const isToday = key === todayKey;
            const isSelected = key === selectedKey;
            const isWeekend = date.getDay() === 0 || date.getDay() === 6;
            const dayOccs = occurrencesByDate.get(key) ?? [];
            const special = getBrazilianSpecialDate(date);

            return (
              <div
                key={key}
                className={`flex min-h-[300px] flex-col rounded-2xl border p-2.5 transition-colors ${
                  isSelected
                    ? "border-violet-500/65 bg-violet-500/[0.07] ring-1 ring-violet-500/30"
                    : isToday
                      ? "border-[#DC2626]/50 bg-[#FFF5F5]"
                      : "border-[#E6E1D8] bg-white/85"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectDate(date)}
                  className="mb-2 flex cursor-pointer items-center justify-between border-b border-[#ECE7DE] pb-1.5 text-left"
                >
                  <span
                    className={`text-[10.5px] font-bold uppercase tracking-[0.06em] ${
                      isWeekend ? "text-[#C61D1D]" : "text-[#636073]"
                    }`}
                  >
                    {WEEKDAY_LABELS[date.getDay()]}
                  </span>
                  <span
                    style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
                    className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-[13px] font-bold ${
                      isToday
                        ? "bg-[#DC2626] text-white"
                        : isWeekend
                          ? "text-[#C61D1D]"
                          : "text-[#17171F]"
                    }`}
                  >
                    {date.getDate()}
                  </span>
                </button>

                {special && (
                  <span className="mb-2 truncate rounded-md bg-[#DC2626]/12 px-1.5 py-0.5 text-[9.5px] font-bold text-[#B91C1C]">
                    ★ {special.label}
                  </span>
                )}

                <div className="flex flex-1 flex-col gap-2">
                  {dayOccs.map((occ) => (
                    <div
                      key={`${occ.event.id}_${occ.occurrenceKey}`}
                      className="group relative flex flex-col gap-1.5 overflow-hidden rounded-xl border border-[#E7E2D9] bg-[#FAF8F4] p-2.5 pl-3 text-left transition-colors hover:bg-white"
                    >
                      <span
                        className="absolute inset-y-2 left-1 w-1 rounded-full"
                        style={{ backgroundColor: occ.event.color }}
                      />
                      <div className="flex items-start justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectEvent(occ.event)}
                          className={`min-w-0 flex-1 cursor-pointer text-left text-[11.5px] font-semibold leading-snug ${
                            occ.event.completed ? "text-[#8A879A] line-through" : "text-[#17171F]"
                          }`}
                        >
                          {occ.event.title}
                        </button>
                        {occ.event.isTask && (
                          <button
                            type="button"
                            onClick={() => onToggleTask(occ.event)}
                            aria-label={`Marcar tarefa ${occ.event.title}`}
                            className="shrink-0 cursor-pointer text-[#6E6B7E] hover:text-emerald-600"
                          >
                            {occ.event.completed ? (
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Circle className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="tabular-nums flex items-center gap-1.5 text-[10px] font-medium text-[#6B687A]">
                        <span>{formatTimeHHMM(occ.startDate)}</span>
                        {occ.event.recurrence !== "none" && (
                          <Repeat className="h-2.5 w-2.5 text-violet-600" />
                        )}
                      </div>
                    </div>
                  ))}

                  {dayOccs.length === 0 && (
                    <div className="flex flex-1 items-center justify-center text-[11px] font-medium text-[#9A96A8]">
                      Livre
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </PaperCalendarSheet>
    );
  }

  /* ================= VISÃO DIÁRIA — FOLHA FÍSICA ================= */
  const dayOccs = occurrencesByDate.get(selectedKey) ?? [];
  const specialToday = getBrazilianSpecialDate(selectedDate);
  const fullDayTitle = selectedDate
    .toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    })
    .toUpperCase();

  return (
    <PaperCalendarSheet
      testId="calendar-day-view"
      headerTitle={fullDayTitle}
      headerSubtitle={
        dayOccs.length === 0
          ? "Nenhum compromisso ou rotina neste dia."
          : `${dayOccs.length} ${dayOccs.length === 1 ? "item agendado" : "itens agendados"}`
      }
      headerRight={
        specialToday ? (
          <span className="rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
            ★ {specialToday.label}
          </span>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-2.5 pr-4">
        {dayOccs.map((occ) => {
          const catMeta = AGENDA_CATEGORIES[occ.event.category];
          return (
            <div
              key={`${occ.event.id}_${occ.occurrenceKey}`}
              className="relative flex items-start justify-between gap-3 overflow-hidden rounded-2xl border border-[#E5E0D7] bg-white/90 p-4 pl-5 transition-colors hover:bg-white"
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
                    className="mt-0.5 shrink-0 cursor-pointer text-[#6E6B7E] hover:text-emerald-600"
                  >
                    {occ.event.completed ? (
                      <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600" />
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
                        occ.event.completed ? "text-[#8B889B] line-through" : "text-[#17171F]"
                      }`}
                    >
                      {occ.event.title}
                    </span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold text-white"
                      style={{ backgroundColor: occ.event.color }}
                    >
                      {catMeta.label}
                    </span>
                    {occ.event.isTask && (
                      <span className="rounded-full bg-[#ECE8E0] px-2 py-0.5 text-[10px] font-semibold text-[#4D4A5C]">
                        Tarefa
                      </span>
                    )}
                    {occ.event.recurrence !== "none" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-semibold text-violet-800">
                        <Repeat className="h-2.5 w-2.5" />
                        {RECURRENCE_META[occ.event.recurrence].short}
                      </span>
                    )}
                  </div>

                  {occ.event.description && (
                    <p className="mt-1.5 text-[12.5px] text-[#555264]">{occ.event.description}</p>
                  )}

                  <div className="tabular-nums mt-2.5 flex flex-wrap items-center gap-3 text-[11.5px] font-medium text-[#646174]">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EFEBE3] px-2.5 py-0.5 text-[#373445]">
                      <Clock className="h-3 w-3" />
                      {formatTimeHHMM(occ.startDate)}
                      {occ.endDate ? ` – ${formatTimeHHMM(occ.endDate)}` : ""}
                    </span>
                    {occ.event.remindBeforeMin >= 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-700">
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
          <div className="rounded-2xl border border-dashed border-[#DDD7CC] bg-white/60 py-14 text-center text-[13px] text-[#666376]">
            Dia livre! Use o botão <strong className="text-[#17171F]">Novo item</strong> para
            cadastrar compromissos, tarefas ou rotinas recorrentes.
          </div>
        )}
      </div>
    </PaperCalendarSheet>
  );
}
