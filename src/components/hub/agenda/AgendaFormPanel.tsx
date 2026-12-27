import { useEffect, useState } from "react";
import {
  Bell,
  CalendarPlus,
  CheckCircle2,
  Circle,
  Clock,
  Mail,
  Pencil,
  Repeat,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import {
  AGENDA_CATEGORIES,
  AGENDA_CATEGORY_ORDER,
  AGENDA_COLOR_SWATCHES,
  combineDateAndTime,
  formatTimeHHMM,
  RECURRENCE_META,
  RECURRENCE_ORDER,
  REMIND_OPTIONS,
  toDateKey,
  WEEKDAY_LABELS,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaOccurrence,
  type AgendaRecurrence,
} from "@/lib/agendaUtils";
import type { SaveAgendaEventInput } from "@/lib/agendaDb";

interface AgendaFormPanelProps {
  selectedDate: Date;
  dayOccurrences: AgendaOccurrence[];
  editingEvent: AgendaEvent | null;
  showForm: boolean;
  busy: boolean;
  onStartNew: () => void;
  onEditEvent: (event: AgendaEvent) => void;
  onCancelForm: () => void;
  onSave: (input: SaveAgendaEventInput) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
  onToggleTask: (event: AgendaEvent) => Promise<void>;
}

export function AgendaFormPanel({
  selectedDate,
  dayOccurrences,
  editingEvent,
  showForm,
  busy,
  onStartNew,
  onEditEvent,
  onCancelForm,
  onSave,
  onDelete,
  onToggleTask,
}: AgendaFormPanelProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isTask, setIsTask] = useState(false);
  const [dateStr, setDateStr] = useState(() => toDateKey(selectedDate));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [category, setCategory] = useState<AgendaCategory>("pessoal");
  const [color, setColor] = useState(AGENDA_CATEGORIES.pessoal.color);
  const [recurrence, setRecurrence] = useState<AgendaRecurrence>("none");
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([selectedDate.getDay()]);
  const [remindBeforeMin, setRemindBeforeMin] = useState(10);

  useEffect(() => {
    if (editingEvent) {
      const start = new Date(editingEvent.startAt);
      const end = editingEvent.endAt ? new Date(editingEvent.endAt) : null;
      setTitle(editingEvent.title);
      setDescription(editingEvent.description);
      setIsTask(editingEvent.isTask);
      setDateStr(toDateKey(start));
      setStartTime(formatTimeHHMM(start));
      setEndTime(end && !Number.isNaN(end.getTime()) ? formatTimeHHMM(end) : "");
      setCategory(editingEvent.category);
      setColor(editingEvent.color);
      setRecurrence(editingEvent.recurrence);
      setRecurrenceDays(
        editingEvent.recurrenceDays.length > 0 ? editingEvent.recurrenceDays : [start.getDay()]
      );
      setRemindBeforeMin(editingEvent.remindBeforeMin);
    } else {
      setTitle("");
      setDescription("");
      setIsTask(false);
      setDateStr(toDateKey(selectedDate));
      setStartTime("09:00");
      setEndTime("");
      setCategory("pessoal");
      setColor(AGENDA_CATEGORIES.pessoal.color);
      setRecurrence("none");
      setRecurrenceDays([selectedDate.getDay()]);
      setRemindBeforeMin(10);
    }
  }, [editingEvent, selectedDate, showForm]);

  const handleCategoryChange = (nextCat: AgendaCategory) => {
    setCategory(nextCat);
    setColor(AGENDA_CATEGORIES[nextCat].color);
  };

  const toggleWeekday = (dow: number) => {
    setRecurrenceDays((prev) => {
      if (prev.includes(dow)) {
        return prev.length > 1 ? prev.filter((d) => d !== dow) : prev;
      }
      return [...prev, dow].sort((a, b) => a - b);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const startAt = combineDateAndTime(dateStr, startTime || "09:00");
    const endAt = endTime.trim() ? combineDateAndTime(dateStr, endTime.trim()) : null;

    await onSave({
      id: editingEvent?.id,
      title,
      description,
      category,
      color,
      startAt,
      endAt,
      isTask,
      remindBeforeMin,
      recurrence,
      recurrenceDays: recurrence === "weekly" ? recurrenceDays : [],
    });
  };

  if (showForm) {
    return (
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex flex-col gap-4 rounded-3xl bg-[#161620] p-6 ring-1 ring-violet-400/25"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
            {editingEvent ? "Editar item da agenda" : "Novo compromisso ou tarefa"}
          </h3>
          <button
            type="button"
            onClick={onCancelForm}
            aria-label="Fechar formulário"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/[0.06] text-[#9898AD] transition-colors hover:bg-white/[0.12] hover:text-[#F4F4F8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tipo: Compromisso vs Tarefa */}
        <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#1E1E29] p-1">
          <button
            type="button"
            onClick={() => setIsTask(false)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
              !isTask
                ? "bg-violet-500/25 text-[#F4F4F8]"
                : "text-[#8E8EA6] hover:text-[#E4E4F0]"
            }`}
          >
            Compromisso / Rotina
          </button>
          <button
            type="button"
            onClick={() => setIsTask(true)}
            className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
              isTask
                ? "bg-emerald-500/22 text-[#F4F4F8]"
                : "text-[#8E8EA6] hover:text-[#E4E4F0]"
            }`}
          >
            Tarefa (com check)
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-medium text-[#9898AD]">Título</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Reunião de sprint, Revisar inglês..."
            className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[13px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/45"
          />
        </label>

        {/* Data e horários */}
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-3 flex flex-col gap-1 sm:col-span-1">
            <span className="text-[11px] font-medium text-[#9898AD]">Data</span>
            <input
              type="date"
              aria-label="Data do compromisso"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="tabular-nums rounded-2xl bg-[#1E1E29] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/45"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#9898AD]">Início</span>
            <input
              type="time"
              aria-label="Horário de início"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="tabular-nums rounded-2xl bg-[#1E1E29] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/45"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#9898AD]">Fim (opc.)</span>
            <input
              type="time"
              aria-label="Horário de término"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="tabular-nums rounded-2xl bg-[#1E1E29] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/45"
            />
          </label>
        </div>

        {/* Categorias e cores */}
        <div className="flex flex-col gap-2">
          <span className="text-[11.5px] font-medium text-[#9898AD]">Categoria & Cor</span>
          <div className="flex flex-wrap gap-1.5">
            {AGENDA_CATEGORY_ORDER.map((catKey) => {
              const meta = AGENDA_CATEGORIES[catKey];
              const active = category === catKey;
              return (
                <button
                  key={catKey}
                  type="button"
                  onClick={() => handleCategoryChange(catKey)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium transition-all ${
                    active
                      ? meta.badgeClass
                      : "bg-[#1E1E29] text-[#8E8EA6] hover:bg-[#262635] hover:text-[#E4E4F0]"
                  }`}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
          <div className="mt-0.5 flex items-center gap-2.5">
            {AGENDA_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-label={`Cor ${swatch}`}
                className={`h-5 w-5 cursor-pointer rounded-full transition-transform ${
                  color === swatch
                    ? "scale-115 ring-2 ring-white/85 ring-offset-2 ring-offset-[#161620]"
                    : "opacity-75 hover:opacity-100"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </div>

        {/* Recorrência */}
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
              <Repeat className="h-3.5 w-3.5" />
              <span>Recorrência / Rotina</span>
            </span>
            <select
              aria-label="Recorrência"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as AgendaRecurrence)}
              className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/45"
            >
              {RECURRENCE_ORDER.map((recKey) => (
                <option key={recKey} value={recKey}>
                  {RECURRENCE_META[recKey].label}
                </option>
              ))}
            </select>
          </label>

          {recurrence === "weekly" && (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_LABELS.map((dayLabel, idx) => {
                const selected = recurrenceDays.includes(idx);
                return (
                  <button
                    key={dayLabel}
                    type="button"
                    onClick={() => toggleWeekday(idx)}
                    className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      selected
                        ? "bg-violet-500/28 text-violet-100"
                        : "bg-[#1E1E29] text-[#808098] hover:text-[#E4E4F0]"
                    }`}
                  >
                    {dayLabel}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Alerta na Ilha Dinâmica */}
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
            <Bell className="h-3.5 w-3.5 text-amber-400" />
            <span>Alerta na Ilha Dinâmica (Luz Âmbar)</span>
          </span>
          <select
            aria-label="Antecedência do alerta"
            value={remindBeforeMin}
            onChange={(e) => setRemindBeforeMin(Number.parseInt(e.target.value, 10))}
            className="rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-amber-400/45"
          >
            {REMIND_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[11.5px] font-medium text-[#9898AD]">Descrição (opcional)</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Link da chamada, local ou notas rápidas..."
            className="resize-none rounded-2xl bg-[#1E1E29] px-3.5 py-2.5 text-[12.5px] text-[#E4E4F0] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/45"
          />
        </label>

        <div className="flex items-center justify-between gap-2 pt-1">
          {editingEvent ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onDelete(editingEvent.id)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-rose-500/14 px-3.5 py-2 text-[12px] font-medium text-rose-200 transition-colors hover:bg-rose-500/24 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Excluir</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onCancelForm}
              className="cursor-pointer rounded-full bg-white/[0.06] px-3.5 py-2 text-[12px] font-medium text-[#D4D4E4] transition-colors hover:bg-white/[0.11]"
            >
              Cancelar
            </button>
            <LiquidGlassButton
              type="submit"
              variant="amber"
              disabled={busy}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar na agenda</span>
            </LiquidGlassButton>
          </div>
        </div>
      </form>
    );
  }

  /* ================= PAINEL DE RESUMO DO DIA SELECIONADO ================= */
  const selectedLabel = selectedDate.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "short",
  });

  return (
    <aside className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8888A0]">
            Dia selecionado
          </p>
          <h3 className="mt-1 text-[16px] font-semibold capitalize tracking-[-0.02em] text-[#F4F4F8]">
            {selectedLabel}
          </h3>
        </div>
        <LiquidGlassButton
          variant="amber"
          onClick={onStartNew}
          className="inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
        >
          <CalendarPlus className="h-3.5 w-3.5" />
          <span>Adicionar</span>
        </LiquidGlassButton>
      </div>

      <div className="flex flex-col gap-2.5">
        {dayOccurrences.map((occ) => {
          const catMeta = AGENDA_CATEGORIES[occ.event.category];
          return (
            <div
              key={`${occ.event.id}_${occ.occurrenceKey}`}
              className="relative flex items-start justify-between gap-2 overflow-hidden rounded-2xl bg-[#1C1C26] p-3.5 pl-4 transition-colors hover:bg-[#222230]"
            >
              <span
                className="absolute inset-y-2.5 left-1.5 w-1 rounded-full"
                style={{ backgroundColor: occ.event.color }}
              />
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                {occ.event.isTask && (
                  <button
                    type="button"
                    onClick={() => void onToggleTask(occ.event)}
                    aria-label={`Concluir tarefa ${occ.event.title}`}
                    className="mt-0.5 shrink-0 cursor-pointer text-[#9898AD] hover:text-emerald-300"
                  >
                    {occ.event.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4" />
                    )}
                  </button>
                )}

                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-[13.5px] font-medium ${
                      occ.event.completed ? "text-[#7D7D95] line-through" : "text-[#F4F4F8]"
                    }`}
                  >
                    {occ.event.title}
                  </p>
                  <div className="tabular-nums mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[#8A8AA2]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatTimeHHMM(occ.startDate)}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                    {occ.event.recurrence !== "none" && (
                      <span className="inline-flex items-center gap-0.5 text-violet-300">
                        <Repeat className="h-3 w-3" />
                        {RECURRENCE_META[occ.event.recurrence].short}
                      </span>
                    )}
                    {occ.event.attendeesEmails && occ.event.attendeesEmails.length > 0 && (
                      <span
                        title={`Convidados: ${occ.event.attendeesEmails.join(", ")}`}
                        className="inline-flex items-center gap-1 rounded-full bg-sky-500/16 px-2 py-0.5 text-[10px] font-medium text-sky-200"
                      >
                        <Mail className="h-2.5 w-2.5" />
                        {occ.event.attendeesEmails.length}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEditEvent(occ.event)}
                  aria-label={`Editar ${occ.event.title}`}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#808098] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(occ.event.id)}
                  aria-label={`Excluir ${occ.event.title}`}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#808098] transition-colors hover:bg-rose-500/16 hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {dayOccurrences.length === 0 && (
          <div className="rounded-2xl bg-[#1A1A24] px-4 py-10 text-center text-[12.5px] text-[#84849C]">
            Nenhum compromisso ou tarefa para este dia.
          </div>
        )}
      </div>
    </aside>
  );
}
