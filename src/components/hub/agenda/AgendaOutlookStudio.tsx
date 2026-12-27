import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  GripVertical,
  Mail,
  Palette,
  Plus,
  Repeat,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import type { SaveAgendaEventInput } from "@/lib/agendaDb";
import {
  addDays,
  addMinutesToTimeHHMM,
  AGENDA_CATEGORIES,
  AGENDA_CATEGORY_ORDER,
  AGENDA_COLOR_SWATCHES,
  combineDateAndTime,
  expandEventsForRange,
  formatTimeHHMM,
  getEventDurationMinutes,
  getWeekDates,
  parseAttendeeEmails,
  RECURRENCE_META,
  RECURRENCE_ORDER,
  REMIND_OPTIONS,
  startOfLocalDay,
  toDateKey,
  WEEKDAY_LABELS,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaOccurrence,
  type AgendaRecurrence,
} from "@/lib/agendaUtils";
import { listEmailAccounts, type EmailAccount } from "@/lib/email/emailDb";
import { isValidEmailAddress } from "@/lib/email/emailService";
import { soundEngine } from "@/lib/soundEngine";
import { useAssistantStore } from "@/stores/assistantStore";

export interface SaveAgendaStudioPayload {
  input: SaveAgendaEventInput;
  sendInvites: boolean;
}

interface AgendaOutlookStudioProps {
  selectedDate: Date;
  events: AgendaEvent[];
  editingEvent: AgendaEvent | null;
  busy: boolean;
  feedback?: { kind: "ok" | "error"; text: string } | null;
  onBack: () => void;
  onSelectEditEvent: (event: AgendaEvent) => void;
  onResetToNew: (date?: Date) => void;
  onSave: (payload: SaveAgendaStudioPayload) => Promise<void>;
  onDelete: (eventId: string) => Promise<void>;
  onMoveEventSlot: (
    event: AgendaEvent,
    targetDateKey: string,
    targetTimeHHMM: string
  ) => Promise<void>;
}

const HOUR_ROW_HEIGHT = 56; // px por hora na grade temporal

const DURATION_PRESETS = [
  { label: "30m", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "1h30", minutes: 90 },
  { label: "2h", minutes: 120 },
] as const;

export function AgendaOutlookStudio({
  selectedDate,
  events,
  editingEvent,
  busy,
  feedback = null,
  onBack,
  onSelectEditEvent,
  onResetToNew,
  onSave,
  onDelete,
  onMoveEventSlot,
}: AgendaOutlookStudioProps) {
  const muted = useAssistantStore((s) => s.muted);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isTask, setIsTask] = useState(false);
  const [dateStr, setDateStr] = useState(() => toDateKey(selectedDate));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [category, setCategory] = useState<AgendaCategory>("pessoal");
  const [color, setColor] = useState(AGENDA_CATEGORIES.pessoal.color);
  const [recurrence, setRecurrence] = useState<AgendaRecurrence>("none");
  const [recurrenceDays, setRecurrenceDays] = useState<number[]>([selectedDate.getDay()]);
  const [remindBeforeMin, setRemindBeforeMin] = useState(10);

  // Convidados por e-mail
  const [attendees, setAttendees] = useState<string[]>([]);
  const [attendeeInput, setAttendeeInput] = useState("");
  const [attendeeError, setAttendeeError] = useState<string | null>(null);
  const [sendInvites, setSendInvites] = useState(true);
  const [connectedEmailAccount, setConnectedEmailAccount] = useState<EmailAccount | null>(null);

  // Estado da grade temporal estilo Outlook (ref-19 / ref-20)
  const [weekAnchor, setWeekAnchor] = useState(() => startOfLocalDay(selectedDate));
  const [showFullDayHours, setShowFullDayHours] = useState(false);
  const [draggingEventId, setDraggingEventId] = useState<string | null>(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void listEmailAccounts()
      .then((accounts) => {
        if (mounted) {
          setConnectedEmailAccount(accounts[0] ?? null);
        }
      })
      .catch(() => {
        if (mounted) setConnectedEmailAccount(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (editingEvent) {
      const start = new Date(editingEvent.startAt);
      const end = editingEvent.endAt ? new Date(editingEvent.endAt) : null;
      const startHHMM = formatTimeHHMM(start);
      setTitle(editingEvent.title);
      setDescription(editingEvent.description);
      setIsTask(editingEvent.isTask);
      setDateStr(toDateKey(start));
      setStartTime(startHHMM);
      setEndTime(
        end && !Number.isNaN(end.getTime())
          ? formatTimeHHMM(end)
          : addMinutesToTimeHHMM(startHHMM, 60)
      );
      setCategory(editingEvent.category);
      setColor(editingEvent.color);
      setRecurrence(editingEvent.recurrence);
      setRecurrenceDays(
        editingEvent.recurrenceDays.length > 0 ? editingEvent.recurrenceDays : [start.getDay()]
      );
      setRemindBeforeMin(editingEvent.remindBeforeMin);
      setAttendees(parseAttendeeEmails(editingEvent.attendeesEmails));
      setAttendeeInput("");
      setAttendeeError(null);
      setWeekAnchor(startOfLocalDay(start));
    } else {
      setTitle("");
      setDescription("");
      setIsTask(false);
      setDateStr(toDateKey(selectedDate));
      setStartTime("09:00");
      setEndTime("10:00");
      setCategory("pessoal");
      setColor(AGENDA_CATEGORIES.pessoal.color);
      setRecurrence("none");
      setRecurrenceDays([selectedDate.getDay()]);
      setRemindBeforeMin(10);
      setAttendees([]);
      setAttendeeInput("");
      setAttendeeError(null);
      setWeekAnchor(startOfLocalDay(selectedDate));
    }
  }, [editingEvent, selectedDate]);

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);
  const todayKey = toDateKey(new Date());

  const startHour = showFullDayHours ? 0 : 6;
  const endHour = showFullDayHours ? 23 : 22;
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  const weekOccurrencesByDay = useMemo(() => {
    const occs = expandEventsForRange(events, weekDates[0], weekDates[6]);
    const map = new Map<string, AgendaOccurrence[]>();
    for (const occ of occs) {
      const bucket = map.get(occ.dateKey) ?? [];
      bucket.push(occ);
      map.set(occ.dateKey, bucket);
    }
    return map;
  }, [events, weekDates]);

  const weekRangeLabel = useMemo(() => {
    const first = weekDates[0].toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
    const last = weekDates[6].toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    return `${first} – ${last}`;
  }, [weekDates]);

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

  const handleAddAttendee = () => {
    const raw = attendeeInput.trim();
    if (!raw) return;

    const pieces = raw
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const invalid = pieces.filter((item) => !isValidEmailAddress(item));
    if (invalid.length > 0) {
      setAttendeeError(`E-mail inválido: ${invalid[0]}`);
      return;
    }

    setAttendees((prev) => {
      const merged = new Set(prev);
      for (const email of pieces) merged.add(email);
      return Array.from(merged);
    });
    setAttendeeInput("");
    setAttendeeError(null);
    soundEngine.play("tick", muted);
  };

  const handleRemoveAttendee = (email: string) => {
    setAttendees((prev) => prev.filter((item) => item !== email));
    soundEngine.play("tick", muted);
  };

  const handleApplyDuration = (minutes: number) => {
    setEndTime(addMinutesToTimeHHMM(startTime || "09:00", minutes));
    soundEngine.play("tick", muted);
  };

  const handleClickEmptySlot = (dayKey: string, hour: number) => {
    const startHHMM = `${String(hour).padStart(2, "0")}:00`;
    setDateStr(dayKey);
    setStartTime(startHHMM);
    setEndTime(addMinutesToTimeHHMM(startHHMM, 60));
    soundEngine.play("tick", muted);
  };

  const handleDropOnSlot = async (
    e: React.DragEvent,
    targetDateKey: string,
    targetHour: number
  ) => {
    e.preventDefault();
    const droppedId = e.dataTransfer?.getData("text/plain") || draggingEventId;
    setDragOverSlotKey(null);
    setDraggingEventId(null);

    if (!droppedId) return;
    const targetEvent = events.find((ev) => ev.id === droppedId);
    if (!targetEvent) return;

    const targetTimeHHMM = `${String(targetHour).padStart(2, "0")}:00`;
    await onMoveEventSlot(targetEvent, targetDateKey, targetTimeHHMM);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Se o usuário digitou um e-mail válido no campo sem apertar Enter, inclui automaticamente
    let finalAttendees = [...attendees];
    const pendingEmail = attendeeInput.trim();
    if (pendingEmail) {
      const parsedPending = parseAttendeeEmails(pendingEmail);
      if (parsedPending.length > 0) {
        finalAttendees = Array.from(new Set([...finalAttendees, ...parsedPending]));
        setAttendees(finalAttendees);
        setAttendeeInput("");
        setAttendeeError(null);
      } else {
        setAttendeeError(`E-mail inválido: ${pendingEmail}`);
        return;
      }
    }

    const startAt = combineDateAndTime(dateStr, startTime || "09:00");
    const endAt = endTime.trim() ? combineDateAndTime(dateStr, endTime.trim()) : null;

    await onSave({
      input: {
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
        attendeesEmails: finalAttendees,
      },
      sendInvites: sendInvites && finalAttendees.length > 0,
    });
  };

  // Posição do preview ao vivo na grade temporal
  const livePreviewGeometry = useMemo(() => {
    const [hStr, mStr] = (startTime || "09:00").split(":");
    const startTotalMin = (Number(hStr) || 0) * 60 + (Number(mStr) || 0);
    const [ehStr, emStr] = (endTime || addMinutesToTimeHHMM(startTime || "09:00", 60)).split(":");
    const endTotalMin = (Number(ehStr) || 0) * 60 + (Number(emStr) || 0);
    const durationMin = Math.max(30, endTotalMin - startTotalMin);
    const topPx = ((startTotalMin - startHour * 60) / 60) * HOUR_ROW_HEIGHT;
    const heightPx = Math.max(34, (durationMin / 60) * HOUR_ROW_HEIGHT - 4);
    return { topPx, heightPx };
  }, [startTime, endTime, startHour]);

  const isRoutine = recurrence !== "none";

  return (
    <div
      data-testid="agenda-outlook-studio"
      className="flex flex-col gap-5"
    >
      {/* Barra superior do Agenda Studio estilo Outlook */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#131822] via-[#151824] to-[#121D1A] p-5 ring-1 ring-white/[0.08]">
        <div
          className="pointer-events-none absolute -top-20 right-16 h-44 w-72 rounded-full blur-3xl"
          style={{ background: "rgba(16, 185, 129, 0.16)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-12 h-40 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(139, 92, 246, 0.14)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onBack}
              data-testid="outlook-studio-back-button"
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white/[0.08] px-4 text-[12.5px] font-medium text-[#F4F4F8] backdrop-blur-md transition-colors hover:bg-white/[0.15] active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar para a Agenda</span>
            </button>

            <div>
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-emerald-300/90">
                <Sparkles className="h-3 w-3" />
                <span>Agenda Studio · Estilo Outlook</span>
              </p>
              <h2 className="text-[20px] font-semibold tracking-[-0.025em] text-[#F4F4F8]">
                {editingEvent ? `Editando: ${editingEvent.title}` : "Agendar & Organizar Blocos"}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {editingEvent && (
              <button
                type="button"
                onClick={() => onResetToNew(selectedDate)}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/[0.07] px-3 text-[12px] font-medium text-[#D8D8EA] transition-colors hover:bg-white/[0.13] hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Criar outro</span>
              </button>
            )}

            <div className="inline-flex items-center rounded-full bg-black/30 p-1 ring-1 ring-white/[0.08]">
              <button
                type="button"
                aria-label="Semana anterior no Studio"
                onClick={() => {
                  setWeekAnchor((prev) => addDays(prev, -7));
                  soundEngine.play("tick", muted);
                }}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekAnchor(startOfLocalDay(new Date()));
                  soundEngine.play("tick", muted);
                }}
                className="cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium text-[#E4E4F0] transition-colors hover:bg-white/[0.08]"
              >
                Hoje
              </button>
              <button
                type="button"
                aria-label="Próxima semana no Studio"
                onClick={() => {
                  setWeekAnchor((prev) => addDays(prev, 7));
                  soundEngine.play("tick", muted);
                }}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <span className="tabular-nums text-[12.5px] font-medium capitalize text-[#C8C8DC]">
              {weekRangeLabel}
            </span>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-[12.5px] ${
            feedback.kind === "ok"
              ? "bg-emerald-500/14 text-emerald-200 ring-1 ring-emerald-400/25"
              : "bg-rose-500/14 text-rose-200 ring-1 ring-rose-400/25"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Grid principal: Composer completo à esquerda (5) + Grade Temporal Arrastável à direita (7) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* ================= COMPOSER COMPLETO ESTILO OUTLOOK ================= */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          data-testid="outlook-event-form"
          className="flex flex-col gap-4 rounded-3xl bg-[#14151E] p-6 ring-1 ring-white/[0.08] xl:col-span-5"
        >
          {/* Tipo: Compromisso vs Tarefa */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full bg-[#1C1D28] p-1">
            <button
              type="button"
              onClick={() => setIsTask(false)}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors ${
                !isTask
                  ? "bg-violet-500/28 text-[#F4F4F8] shadow-sm"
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
                  ? "bg-emerald-500/25 text-[#F4F4F8] shadow-sm"
                  : "text-[#8E8EA6] hover:text-[#E4E4F0]"
              }`}
            >
              Tarefa (com check)
            </button>
          </div>

          {/* Título */}
          <label className="flex flex-col gap-1.5">
            <span className="text-[11.5px] font-medium text-[#9898AD]">Título do evento</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Reunião de sprint, Deep work, Revisar inglês..."
              className="rounded-2xl bg-[#1D1E2A] px-3.5 py-2.5 text-[13.5px] font-medium text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-emerald-400/45"
            />
          </label>

          {/* Período de tempo + pílulas de duração */}
          <div className="flex flex-col gap-2 rounded-2xl bg-[#1A1B26] p-3.5 ring-1 ring-white/[0.05]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#B2B2C8]">
                <CalendarClock className="h-3.5 w-3.5 text-emerald-400" />
                <span>Período de tempo</span>
              </span>
              <div className="flex items-center gap-1">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleApplyDuration(preset.minutes)}
                    className="cursor-pointer rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] font-medium text-[#C8C8DC] transition-colors hover:bg-emerald-500/22 hover:text-emerald-200"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="col-span-3 flex flex-col gap-1 sm:col-span-1">
                <span className="text-[10.5px] text-[#8E8EA6]">Data</span>
                <input
                  type="date"
                  aria-label="Data do compromisso"
                  value={dateStr}
                  onChange={(e) => {
                    setDateStr(e.target.value);
                    const parsed = new Date(`${e.target.value}T12:00:00`);
                    if (!Number.isNaN(parsed.getTime())) {
                      setWeekAnchor(startOfLocalDay(parsed));
                    }
                  }}
                  className="tabular-nums rounded-xl bg-[#222332] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/45"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] text-[#8E8EA6]">Início</span>
                <input
                  type="time"
                  aria-label="Horário de início"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="tabular-nums rounded-xl bg-[#222332] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/45"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10.5px] text-[#8E8EA6]">Término</span>
                <input
                  type="time"
                  aria-label="Horário de término"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="tabular-nums rounded-xl bg-[#222332] px-2.5 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-emerald-400/45"
                />
              </label>
            </div>
          </div>

          {/* Convidados / Pessoas para notificar por e-mail */}
          <div className="flex flex-col gap-2 rounded-2xl bg-[#1A1B26] p-3.5 ring-1 ring-white/[0.05]">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#B2B2C8]">
                <Mail className="h-3.5 w-3.5 text-sky-400" />
                <span>Notificar pessoas por e-mail</span>
              </span>
              {attendees.length > 0 && (
                <span className="tabular-nums rounded-full bg-sky-500/18 px-2 py-0.5 text-[10.5px] font-semibold text-sky-200">
                  {attendees.length} {attendees.length === 1 ? "convidado" : "convidados"}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="email"
                value={attendeeInput}
                onChange={(e) => {
                  setAttendeeInput(e.target.value);
                  setAttendeeError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault();
                    handleAddAttendee();
                  }
                }}
                placeholder="Ex.: equipe@empresa.com (Enter para adicionar)"
                aria-label="E-mail do convidado"
                className="min-w-0 flex-1 rounded-xl bg-[#222332] px-3 py-2 text-[12px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-sky-400/45"
              />
              <button
                type="button"
                onClick={handleAddAttendee}
                data-testid="outlook-add-attendee-btn"
                className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-sky-500/20 px-3 text-[11.5px] font-medium text-sky-200 transition-colors hover:bg-sky-500/32 hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar</span>
              </button>
            </div>

            {attendeeError && (
              <p className="text-[11px] text-rose-300">{attendeeError}</p>
            )}

            {attendees.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5" data-testid="outlook-attendees-list">
                {attendees.map((email) => (
                  <span
                    key={email}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/16 px-2.5 py-1 text-[11px] font-medium text-sky-100 ring-1 ring-sky-400/30"
                  >
                    <span>{email}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAttendee(email)}
                      aria-label={`Remover convidado ${email}`}
                      className="cursor-pointer rounded-full text-sky-300 transition-colors hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <label className="mt-0.5 flex cursor-pointer items-center gap-2 text-[11.5px] text-[#A2A2BA]">
              <input
                type="checkbox"
                checked={sendInvites}
                onChange={(e) => setSendInvites(e.target.checked)}
                className="h-3.5 w-3.5 accent-sky-400"
              />
              <span>
                Enviar notificação por e-mail ao salvar{" "}
                {connectedEmailAccount ? (
                  <strong className="text-sky-200">({connectedEmailAccount.emailAddress})</strong>
                ) : (
                  <span className="text-[#787892]">(conecte uma conta na aba E-mail para envio automático)</span>
                )}
              </span>
            </label>
          </div>

          {/* Evento único vs Rotineiro / Recorrente */}
          <div className="flex flex-col gap-2.5 rounded-2xl bg-[#1A1B26] p-3.5 ring-1 ring-white/[0.05]">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#B2B2C8]">
              <Repeat className="h-3.5 w-3.5 text-violet-400" />
              <span>Frequência (Único ou Rotineiro)</span>
            </span>

            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#222332] p-1">
              <button
                type="button"
                onClick={() => setRecurrence("none")}
                data-testid="outlook-mode-single"
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  !isRoutine
                    ? "bg-white/[0.12] text-white shadow-sm"
                    : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                }`}
              >
                Evento único
              </button>
              <button
                type="button"
                onClick={() => {
                  if (recurrence === "none") setRecurrence("daily");
                }}
                data-testid="outlook-mode-routine"
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  isRoutine
                    ? "bg-violet-500/28 text-violet-100 shadow-sm"
                    : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                }`}
              >
                Rotineiro / Recorrente
              </button>
            </div>

            <select
              aria-label="Recorrência"
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as AgendaRecurrence)}
              className="rounded-xl bg-[#222332] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-violet-400/45"
            >
              {RECURRENCE_ORDER.map((recKey) => (
                <option key={recKey} value={recKey}>
                  {RECURRENCE_META[recKey].label}
                </option>
              ))}
            </select>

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
                          ? "bg-violet-500/32 text-violet-100"
                          : "bg-[#222332] text-[#808098] hover:text-[#E4E4F0]"
                      }`}
                    >
                      {dayLabel}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Categoria, Cor customizável & Alerta */}
          <div className="flex flex-col gap-2.5 rounded-2xl bg-[#1A1B26] p-3.5 ring-1 ring-white/[0.05]">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#B2B2C8]">
              <Palette className="h-3.5 w-3.5 text-amber-400" />
              <span>Categoria & Cor do bloco</span>
            </span>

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
                        : "bg-[#222332] text-[#8E8EA6] hover:bg-[#2A2B3D] hover:text-[#E4E4F0]"
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              {AGENDA_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Cor ${swatch}`}
                  className={`h-5 w-5 cursor-pointer rounded-full transition-transform ${
                    color.toLowerCase() === swatch.toLowerCase()
                      ? "scale-115 ring-2 ring-white/85 ring-offset-2 ring-offset-[#1A1B26]"
                      : "opacity-75 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
              <label
                title="Escolher qualquer cor personalizada"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#222332] px-2.5 py-1 text-[10.5px] font-medium text-[#B8B8CE] hover:bg-[#2B2C3E]"
              >
                <input
                  type="color"
                  aria-label="Cor personalizada do evento"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="h-3.5 w-3.5 cursor-pointer border-0 bg-transparent p-0"
                />
                <span>Outra</span>
              </label>
            </div>
          </div>

          {/* Alerta na Ilha + Notas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#9898AD]">
                <Bell className="h-3.5 w-3.5 text-amber-400" />
                <span>Alerta na Ilha</span>
              </span>
              <select
                aria-label="Antecedência do alerta"
                value={remindBeforeMin}
                onChange={(e) => setRemindBeforeMin(Number(e.target.value))}
                className="rounded-2xl bg-[#1D1E2A] px-3 py-2.5 text-[12px] text-[#F4F4F8] outline-none focus:ring-2 focus:ring-amber-400/45"
              >
                {REMIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11.5px] font-medium text-[#9898AD]">Notas / Local</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Link da reunião, sala ou observações..."
                className="rounded-2xl bg-[#1D1E2A] px-3 py-2.5 text-[12px] text-[#F4F4F8] placeholder-[#68687F] outline-none focus:ring-2 focus:ring-violet-400/45"
              />
            </label>
          </div>

          {/* Ações finais */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <LiquidGlassButton
              type="submit"
              variant="amber"
              disabled={busy || !title.trim()}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-[13px] font-semibold"
            >
              {sendInvites && attendees.length > 0 ? (
                <Send className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>
                {busy
                  ? "Salvando..."
                  : sendInvites && attendees.length > 0
                    ? `Salvar na agenda & Notificar (${attendees.length})`
                    : "Salvar na agenda"}
              </span>
            </LiquidGlassButton>

            {editingEvent && (
              <LiquidGlassButton
                type="button"
                variant="danger"
                disabled={busy}
                onClick={() => void onDelete(editingEvent.id)}
                aria-label={`Excluir ${editingEvent.title}`}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Excluir</span>
              </LiquidGlassButton>
            )}
          </div>
        </form>

        {/* ================= GRADE TEMPORAL SEMANAL ESTILO OUTLOOK + REF-19 (BLOCOS ARRASTÁVEIS) ================= */}
        <section
          data-testid="outlook-draggable-grid"
          className="flex flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-[#0E1512] via-[#101319] to-[#0D1412] ring-1 ring-emerald-400/18 xl:col-span-7"
        >
          {/* Cabeçalho da grade + instrução de arraste */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-white/[0.02] px-4 py-3">
            <div className="flex items-center gap-2 text-[12px] text-emerald-200/90">
              <GripVertical className="h-4 w-4 text-emerald-400" />
              <span>
                <strong>Arraste qualquer bloco</strong> para outra faixa de horário ou dia · Clique
                num espaço livre para agendar
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowFullDayHours((v) => !v);
                soundEngine.play("tick", muted);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#C8C8DC] transition-colors hover:bg-white/[0.12] hover:text-white"
            >
              {showFullDayHours ? (
                <>
                  <ChevronUp className="h-3 w-3" />
                  <span>06h–22h</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3 w-3" />
                  <span>Todos os horários</span>
                </>
              )}
            </button>
          </div>

          {/* Cabeçalho das 7 colunas (Dom–Sáb) */}
          <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-white/[0.07] bg-black/25">
            <div className="flex items-center justify-center py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7A8482]">
              <Clock className="h-3.5 w-3.5" />
            </div>
            {weekDates.map((d) => {
              const key = toDateKey(d);
              const isToday = key === todayKey;
              const isFormDay = key === dateStr;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDateStr(key)}
                  className={`flex cursor-pointer flex-col items-center justify-center border-l border-white/[0.05] py-2 transition-colors ${
                    isFormDay
                      ? "bg-emerald-500/12"
                      : "hover:bg-white/[0.03]"
                  }`}
                >
                  <span
                    className={`text-[10px] font-semibold uppercase tracking-[0.08em] ${
                      isToday ? "text-emerald-300" : "text-[#848A99]"
                    }`}
                  >
                    {WEEKDAY_LABELS[d.getDay()]}
                  </span>
                  <span
                    className={`tabular-nums mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-full text-[12.5px] font-bold ${
                      isToday
                        ? "bg-emerald-500 text-[#07150F] shadow-[0_0_12px_rgba(16,185,129,0.55)]"
                        : isFormDay
                          ? "bg-white/15 text-white"
                          : "text-[#D4D4E4]"
                    }`}
                  >
                    {d.getDate()}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Corpo rolável com faixas horárias + blocos arrastáveis */}
          <div className="max-h-[580px] overflow-y-auto">
            <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
              {/* Coluna de rótulos de hora */}
              <div className="bg-black/15">
                {hours.map((hour) => (
                  <div
                    key={hour}
                    style={{ height: HOUR_ROW_HEIGHT }}
                    className="tabular-nums flex items-start justify-end border-b border-white/[0.04] pr-2 pt-1 text-[10.5px] font-medium text-[#7C8583]"
                  >
                    {String(hour).padStart(2, "0")}:00
                  </div>
                ))}
              </div>

              {/* 7 colunas de dias */}
              {weekDates.map((dayDate) => {
                const dayKey = toDateKey(dayDate);
                const dayOccs = weekOccurrencesByDay.get(dayKey) ?? [];
                const isFormDay = dayKey === dateStr;

                return (
                  <div
                    key={dayKey}
                    className={`relative border-l border-white/[0.05] ${
                      isFormDay ? "bg-emerald-500/[0.03]" : ""
                    }`}
                  >
                    {/* Células de destino (Drop Zones + Clique para agendar) */}
                    {hours.map((hour) => {
                      const hourStr = String(hour).padStart(2, "0");
                      const slotKey = `${dayKey}-${hourStr}`;
                      const isDragOver = dragOverSlotKey === slotKey;

                      return (
                        <div
                          key={slotKey}
                          data-testid={`outlook-slot-${slotKey}`}
                          onClick={() => handleClickEmptySlot(dayKey, hour)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverSlotKey !== slotKey) {
                              setDragOverSlotKey(slotKey);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSlotKey === slotKey) {
                              setDragOverSlotKey(null);
                            }
                          }}
                          onDrop={(e) => void handleDropOnSlot(e, dayKey, hour)}
                          style={{ height: HOUR_ROW_HEIGHT }}
                          className={`cursor-pointer border-b border-white/[0.05] transition-colors ${
                            isDragOver
                              ? "bg-emerald-400/20 ring-2 ring-inset ring-emerald-400/75"
                              : "hover:bg-white/[0.03]"
                          }`}
                        />
                      );
                    })}

                    {/* Preview fantasma ao vivo do item que está sendo criado/editado */}
                    {isFormDay &&
                      livePreviewGeometry.topPx >= 0 &&
                      livePreviewGeometry.topPx < hours.length * HOUR_ROW_HEIGHT && (
                        <div
                          aria-hidden="true"
                          style={{
                            top: livePreviewGeometry.topPx + 2,
                            height: livePreviewGeometry.heightPx,
                            borderColor: `${color}CC`,
                            backgroundColor: `${color}1C`,
                            boxShadow: `0 0 20px -6px ${color}88`,
                          }}
                          className="pointer-events-none absolute inset-x-1 z-10 overflow-hidden rounded-xl border border-dashed px-2 py-1"
                        >
                          <p className="truncate text-[10.5px] font-semibold text-white">
                            {title.trim() || "Novo bloco"}
                          </p>
                          <p className="tabular-nums text-[9.5px] text-white/80">
                            {startTime}
                            {endTime ? `–${endTime}` : ""}
                          </p>
                        </div>
                      )}

                    {/* Blocos reais de eventos arrastáveis (estilo ref-19 com borda luminosa) */}
                    {dayOccs.map((occ) => {
                      const ev = occ.event;
                      const evStartMin = occ.startDate.getHours() * 60 + occ.startDate.getMinutes();
                      const durationMin = getEventDurationMinutes(ev, 60);
                      const topPx = ((evStartMin - startHour * 60) / 60) * HOUR_ROW_HEIGHT;
                      const heightPx = Math.max(36, (durationMin / 60) * HOUR_ROW_HEIGHT - 4);

                      if (topPx + heightPx < 0 || topPx > hours.length * HOUR_ROW_HEIGHT) {
                        return null;
                      }

                      const isSelected = editingEvent?.id === ev.id;
                      const isDragging = draggingEventId === ev.id;
                      const attendeesCount = ev.attendeesEmails?.length ?? 0;

                      return (
                        <div
                          key={occ.occurrenceKey}
                          draggable
                          data-testid={`outlook-event-block-${ev.id}`}
                          onDragStart={(e) => {
                            e.dataTransfer?.setData("text/plain", ev.id);
                            if (e.dataTransfer) {
                              e.dataTransfer.effectAllowed = "move";
                            }
                            setDraggingEventId(ev.id);
                            soundEngine.play("tick", muted);
                          }}
                          onDragEnd={() => {
                            setDraggingEventId(null);
                            setDragOverSlotKey(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEditEvent(ev);
                          }}
                          title={`${ev.title} (${formatTimeHHMM(occ.startDate)}) — Arraste para mover ou clique para editar`}
                          style={{
                            top: Math.max(2, topPx + 2),
                            height: heightPx,
                            backgroundColor: `${ev.color}28`,
                            borderColor: isSelected ? "#FFFFFF" : `${ev.color}B8`,
                            boxShadow: isDragging
                              ? `0 0 28px 0 ${ev.color}CC`
                              : `0 0 18px -6px ${ev.color}80`,
                          }}
                          className={`group absolute inset-x-1 z-20 flex cursor-grab flex-col justify-between overflow-hidden rounded-xl border px-2 py-1 text-left backdrop-blur-sm transition-all active:cursor-grabbing ${
                            isDragging ? "scale-[1.02] opacity-80" : "hover:brightness-115"
                          } ${ev.completed ? "opacity-55" : ""}`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <p className="truncate text-[11px] font-semibold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                              {ev.title}
                            </p>
                            <GripVertical className="h-3 w-3 shrink-0 text-white/60 opacity-70 group-hover:opacity-100" />
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[9.5px] text-white/85">
                            <span className="tabular-nums truncate">
                              {formatTimeHHMM(occ.startDate)}
                              {occ.endDate ? `–${formatTimeHHMM(occ.endDate)}` : ""}
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              {ev.recurrence !== "none" && (
                                <Repeat className="h-2.5 w-2.5 text-white/90" />
                              )}
                              {attendeesCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-black/30 px-1 text-[8.5px] font-semibold">
                                  <Mail className="h-2.5 w-2.5" />
                                  {attendeesCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
