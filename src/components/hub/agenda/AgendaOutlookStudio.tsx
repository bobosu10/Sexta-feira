import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
  MousePointerClick,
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
  computeDragSelectionRange,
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
  type DragSelectionResult,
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
  onOpenEmailTab?: () => void;
}

interface PopoverAnchor {
  minDayIdx: number;
  maxDayIdx: number;
  minHour: number;
  maxHour: number;
}

interface ActiveDragSelection {
  anchorDayIdx: number;
  anchorHour: number;
  currentDayIdx: number;
  currentHour: number;
}

interface ActiveMovingBlock {
  event: AgendaEvent;
  originDayIdx: number;
  originHour: number;
  targetDayIdx: number;
  targetHour: number;
  startX: number;
  startY: number;
  isDragging: boolean;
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
  onOpenEmailTab,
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

  // Grade temporal full-width + tema azul/violeta elétrico
  const [weekAnchor, setWeekAnchor] = useState(() => startOfLocalDay(selectedDate));
  const [showFullDayHours, setShowFullDayHours] = useState(false);

  // Popover flutuante compacto (aparece ao lado do local clicado ou arrastado)
  const [popoverOpen, setPopoverOpen] = useState(() => Boolean(editingEvent));
  const [popoverAnchor, setPopoverAnchor] = useState<PopoverAnchor>(() => ({
    minDayIdx: selectedDate.getDay(),
    maxDayIdx: selectedDate.getDay(),
    minHour: 9,
    maxHour: 9,
  }));

  // Seleção 2D por clicar, segurar e arrastar (múltiplos horários e múltiplos dias)
  const [dragSelection, setDragSelection] = useState<ActiveDragSelection | null>(null);
  const dragSelectionRef = useRef<ActiveDragSelection | null>(null);

  // Movimentação de blocos via ponteiro (evita o ícone de bloqueio 🚫 do HTML5 DnD no Tauri/WebView2)
  const [movingBlock, setMovingBlock] = useState<ActiveMovingBlock | null>(null);
  const movingBlockRef = useRef<ActiveMovingBlock | null>(null);

  const weekDates = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);
  const todayKey = toDateKey(new Date());

  const startHour = showFullDayHours ? 0 : 6;
  const endHour = showFullDayHours ? 23 : 22;
  const hours = useMemo(
    () => Array.from({ length: endHour - startHour + 1 }, (_, i) => startHour + i),
    [startHour, endHour]
  );

  useEffect(() => {
    let mounted = true;
    void listEmailAccounts()
      .then((accounts) => {
        if (mounted) setConnectedEmailAccount(accounts[0] ?? null);
      })
      .catch(() => {
        if (mounted) setConnectedEmailAccount(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Sincroniza quando um evento existente é aberto para edição
  useEffect(() => {
    if (editingEvent) {
      const start = new Date(editingEvent.startAt);
      const end = editingEvent.endAt ? new Date(editingEvent.endAt) : null;
      const startHHMM = formatTimeHHMM(start);
      const endHHMM =
        end && !Number.isNaN(end.getTime())
          ? formatTimeHHMM(end)
          : addMinutesToTimeHHMM(startHHMM, 60);

      setTitle(editingEvent.title);
      setDescription(editingEvent.description);
      setIsTask(editingEvent.isTask);
      setDateStr(toDateKey(start));
      setStartTime(startHHMM);
      setEndTime(endHHMM);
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

      const evHour = Math.max(0, Math.min(23, start.getHours()));
      const durHours = Math.max(1, Math.ceil(getEventDurationMinutes(editingEvent, 60) / 60));
      setPopoverAnchor({
        minDayIdx: start.getDay(),
        maxDayIdx: start.getDay(),
        minHour: evHour,
        maxHour: Math.min(23, evHour + durHours - 1),
      });
      setPopoverOpen(true);
    }
  }, [editingEvent]);

  // Fecha o popover com Escape
  useEffect(() => {
    if (!popoverOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPopoverOpen(false);
        if (editingEvent) onResetToNew(selectedDate);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [popoverOpen, editingEvent, onResetToNew, selectedDate]);

  const applySelectionToComposer = useCallback(
    (sel: DragSelectionResult) => {
      if (editingEvent) {
        onResetToNew(weekDates[sel.minDayIdx]);
      }
      setTitle("");
      setDescription("");
      setIsTask(false);
      setDateStr(sel.startDateKey);
      setStartTime(sel.startTime);
      setEndTime(sel.endTime);
      setCategory("pessoal");
      setColor(AGENDA_CATEGORIES.pessoal.color);
      setRemindBeforeMin(10);
      setAttendees([]);
      setAttendeeInput("");
      setAttendeeError(null);

      if (sel.isMultiDay) {
        setRecurrence("weekly");
        setRecurrenceDays(sel.weekdays);
      } else {
        setRecurrence("none");
        setRecurrenceDays(sel.weekdays);
      }

      setPopoverAnchor({
        minDayIdx: sel.minDayIdx,
        maxDayIdx: sel.maxDayIdx,
        minHour: sel.minHour,
        maxHour: sel.maxHour,
      });
      setPopoverOpen(true);
      soundEngine.play("tick", muted);
    },
    [editingEvent, muted, onResetToNew, weekDates]
  );

  // Finaliza seleção 2D ao soltar o mouse em qualquer lugar da janela
  useEffect(() => {
    if (!dragSelection) return;
    const handleWindowMouseUp = () => {
      const current = dragSelectionRef.current;
      dragSelectionRef.current = null;
      setDragSelection(null);
      if (!current) return;

      const resolved = computeDragSelectionRange(
        weekDates,
        current.anchorDayIdx,
        current.anchorHour,
        current.currentDayIdx,
        current.currentHour
      );
      applySelectionToComposer(resolved);
    };

    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => window.removeEventListener("mouseup", handleWindowMouseUp);
  }, [dragSelection, weekDates, applySelectionToComposer]);

  // Movimentação fluida de blocos existentes via mouse (sem HTML5 draggable -> zero 🚫 no WebView2)
  useEffect(() => {
    if (!movingBlock) return;

    const handleWindowMouseMove = (e: MouseEvent) => {
      const cur = movingBlockRef.current;
      if (!cur) return;

      const movedEnough =
        cur.isDragging || Math.hypot(e.clientX - cur.startX, e.clientY - cur.startY) >= 6;

      if (!movedEnough) return;

      if (!cur.isDragging) {
        document.body.style.cursor = "grabbing";
        setPopoverOpen(false);
        soundEngine.play("tick", muted);
      }

      let nextDayIdx = cur.targetDayIdx;
      let nextHour = cur.targetHour;

      if (typeof document.elementFromPoint === "function") {
        const el = document.elementFromPoint(e.clientX, e.clientY);
        const slotEl = el?.closest?.("[data-slot-day][data-slot-hour]") as HTMLElement | null;
        if (slotEl) {
          const parsedDay = Number(slotEl.dataset.slotDay);
          const parsedHour = Number(slotEl.dataset.slotHour);
          if (Number.isInteger(parsedDay) && Number.isInteger(parsedHour)) {
            nextDayIdx = parsedDay;
            nextHour = parsedHour;
          }
        }
      }

      const next: ActiveMovingBlock = {
        ...cur,
        isDragging: true,
        targetDayIdx: nextDayIdx,
        targetHour: nextHour,
      };
      movingBlockRef.current = next;
      setMovingBlock(next);
    };

    const handleWindowMouseUp = () => {
      document.body.style.cursor = "";
      const cur = movingBlockRef.current;
      movingBlockRef.current = null;
      setMovingBlock(null);
      if (!cur) return;

      if (!cur.isDragging) {
        // Foi apenas um clique no bloco -> abre o popover de edição ao lado
        onSelectEditEvent(cur.event);
        return;
      }

      if (cur.targetDayIdx !== cur.originDayIdx || cur.targetHour !== cur.originHour) {
        const targetDate = weekDates[cur.targetDayIdx];
        if (targetDate) {
          const targetDateKey = toDateKey(targetDate);
          const targetTimeHHMM = `${String(cur.targetHour).padStart(2, "0")}:00`;
          void onMoveEventSlot(cur.event, targetDateKey, targetTimeHHMM);
        }
      }
    };

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
    return () => {
      document.body.style.cursor = "";
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);
    };
  }, [movingBlock, muted, onMoveEventSlot, onSelectEditEvent, weekDates]);

  const liveDragSelection = useMemo(() => {
    if (!dragSelection) return null;
    return computeDragSelectionRange(
      weekDates,
      dragSelection.anchorDayIdx,
      dragSelection.anchorHour,
      dragSelection.currentDayIdx,
      dragSelection.currentHour
    );
  }, [dragSelection, weekDates]);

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

  const handleSlotMouseDown = (
    e: React.MouseEvent,
    dayIdx: number,
    hour: number
  ) => {
    if (e.button !== 0 || movingBlockRef.current) return;
    e.preventDefault();
    const initial: ActiveDragSelection = {
      anchorDayIdx: dayIdx,
      anchorHour: hour,
      currentDayIdx: dayIdx,
      currentHour: hour,
    };
    dragSelectionRef.current = initial;
    setDragSelection(initial);
  };

  const handleSlotMouseEnter = (dayIdx: number, hour: number) => {
    if (movingBlockRef.current) {
      const cur = movingBlockRef.current;
      if (
        cur.isDragging ||
        dayIdx !== cur.originDayIdx ||
        hour !== cur.originHour
      ) {
        if (!cur.isDragging) {
          document.body.style.cursor = "grabbing";
          setPopoverOpen(false);
          soundEngine.play("tick", muted);
        }
        const next: ActiveMovingBlock = {
          ...cur,
          isDragging: true,
          targetDayIdx: dayIdx,
          targetHour: hour,
        };
        movingBlockRef.current = next;
        setMovingBlock(next);
      }
      return;
    }

    if (!dragSelectionRef.current) return;
    const next: ActiveDragSelection = {
      ...dragSelectionRef.current,
      currentDayIdx: dayIdx,
      currentHour: hour,
    };
    dragSelectionRef.current = next;
    setDragSelection(next);
  };

  const handleBlockMouseDown = (
    e: React.MouseEvent,
    ev: AgendaEvent,
    dayIdx: number,
    hour: number
  ) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const initial: ActiveMovingBlock = {
      event: ev,
      originDayIdx: dayIdx,
      originHour: hour,
      targetDayIdx: dayIdx,
      targetHour: hour,
      startX: e.clientX,
      startY: e.clientY,
      isDragging: false,
    };
    movingBlockRef.current = initial;
    setMovingBlock(initial);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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

  // Posição inteligente do popover compacto ao lado da área clicada/arrastada
  const popoverStyle = useMemo(() => {
    const placeOnLeft = popoverAnchor.maxDayIdx >= 4;
    const clampedRow = Math.max(0, popoverAnchor.minHour - startHour);
    const totalGridHeight = hours.length * HOUR_ROW_HEIGHT;
    const estimatedPopoverHeight = 460;
    const topPx = Math.max(
      12,
      Math.min(clampedRow * HOUR_ROW_HEIGHT + 8, Math.max(12, totalGridHeight - estimatedPopoverHeight))
    );

    if (placeOnLeft) {
      const rightCols = 7 - popoverAnchor.minDayIdx;
      return {
        top: topPx,
        right: `calc((100% - 56px) * ${rightCols / 7} + 12px)`,
      } as const;
    }

    const leftCols = popoverAnchor.maxDayIdx + 1;
    return {
      top: topPx,
      left: `calc(56px + (100% - 56px) * ${leftCols / 7} + 12px)`,
    } as const;
  }, [popoverAnchor, startHour, hours.length]);

  // Geometria de preview ao vivo na grade enquanto o popover está aberto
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
      className="flex flex-col gap-4"
    >
      {/* Barra superior compacta com tema azul/violeta elétrico (nebulosa) */}
      <section
        className="relative overflow-hidden rounded-3xl px-5 py-4 ring-1 ring-white/20 shadow-[0_18px_46px_-18px_rgba(46,64,235,0.62)]"
        style={{
          background:
            "linear-gradient(125deg, #2F47EA 0%, #4E55F8 44%, #6C5DF7 78%, #3A4CE6 100%)",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 left-1/4 h-44 w-72 rounded-full opacity-55 blur-3xl"
          style={{ background: "radial-gradient(circle, #8273FF 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 right-1/5 h-44 w-72 rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, #3558FF 0%, transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3.5">
            <button
              type="button"
              onClick={onBack}
              data-testid="outlook-studio-back-button"
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-[#131A5C]/45 px-4 text-[12.5px] font-medium text-white backdrop-blur-md ring-1 ring-white/22 transition-colors hover:bg-[#131A5C]/65 active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar para a Agenda</span>
            </button>

            <div>
              <p className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-indigo-100/90">
                <Sparkles className="h-3 w-3" />
                <span>Agenda Studio · Estilo Outlook</span>
              </p>
              <h2 className="text-[19px] font-semibold tracking-[-0.025em] text-white">
                {editingEvent
                  ? `Editando: ${editingEvent.title}`
                  : "Clique ou arraste na grade para agendar"}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center rounded-full bg-[#121954]/45 p-1 backdrop-blur-md ring-1 ring-white/18">
              <button
                type="button"
                aria-label="Semana anterior no Studio"
                onClick={() => {
                  setWeekAnchor((prev) => addDays(prev, -7));
                  soundEngine.play("tick", muted);
                }}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-indigo-100 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setWeekAnchor(startOfLocalDay(new Date()));
                  soundEngine.play("tick", muted);
                }}
                className="cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-white/15"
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
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-indigo-100 transition-colors hover:bg-white/15 hover:text-white"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <span className="tabular-nums rounded-full bg-[#121954]/35 px-3 py-1.5 text-[12px] font-medium capitalize text-white/95 backdrop-blur-md ring-1 ring-white/15">
              {weekRangeLabel}
            </span>

            <button
              type="button"
              onClick={() => {
                setShowFullDayHours((v) => !v);
                soundEngine.play("tick", muted);
              }}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-[#121954]/45 px-3 text-[11.5px] font-medium text-indigo-50 backdrop-blur-md ring-1 ring-white/18 transition-colors hover:bg-[#121954]/65"
            >
              {showFullDayHours ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  <span>06h–22h</span>
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  <span>24 horas</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-2.5 text-[12.5px] backdrop-blur-md ${
            feedback.kind === "ok"
              ? "bg-[#3C4EE8]/35 text-white ring-1 ring-indigo-300/45"
              : "bg-rose-500/20 text-rose-100 ring-1 ring-rose-400/35"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* ================= GRADE TEMPORAL FULL-WIDTH COM TEMA NEBULOSA AZUL/VIOLETA ================= */}
      <section
        data-testid="outlook-draggable-grid"
        data-theme="cobalt-violet-nebula"
        className="relative flex w-full flex-col overflow-hidden rounded-3xl ring-1 ring-white/22 shadow-[0_26px_65px_-22px_rgba(48,66,245,0.65)]"
        style={{
          background:
            "linear-gradient(145deg, #2D46EB 0%, #4E54F8 36%, #6B5CF7 68%, #3B52F2 100%)",
        }}
      >
        {/* Textura atmosférica de nuvens azul-violeta inspirada na paleta enviada */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-16 h-80 w-96 rounded-full opacity-55 blur-3xl"
          style={{ background: "radial-gradient(circle, #3B5BFF 0%, transparent 72%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/3 left-1/2 h-96 w-[28rem] -translate-x-1/2 rounded-full opacity-55 blur-3xl"
          style={{ background: "radial-gradient(circle, #7968FF 0%, transparent 70%)" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-0 h-80 w-96 rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, #434CEB 0%, transparent 72%)" }}
        />

        {/* Dica discreta no topo da grade */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-[#11174E]/35 px-4 py-2.5 backdrop-blur-md">
          <div className="flex items-center gap-2 text-[12px] text-indigo-50/95">
            <MousePointerClick className="h-3.5 w-3.5 text-white" />
            <span>
              <strong>Clique</strong> num horário para criar ·{" "}
              <strong>Segure e arraste</strong> para envolver vários horários ou dias ·{" "}
              <strong>Arraste blocos</strong> para mover
            </span>
          </div>
          {liveDragSelection && (
            <span
              data-testid="outlook-drag-selection-badge"
              className="tabular-nums rounded-full bg-white/22 px-3 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/40 backdrop-blur-md"
            >
              {liveDragSelection.startTime}–{liveDragSelection.endTime} ·{" "}
              {liveDragSelection.dayIndices.length}{" "}
              {liveDragSelection.dayIndices.length === 1 ? "dia" : "dias"}
            </span>
          )}
          {movingBlock?.isDragging && (
            <span
              data-testid="outlook-moving-block-badge"
              className="tabular-nums rounded-full bg-white/24 px-3 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/45 backdrop-blur-md"
            >
              Movendo “{movingBlock.event.title}” →{" "}
              {WEEKDAY_LABELS[weekDates[movingBlock.targetDayIdx]?.getDay() ?? 0]} ·{" "}
              {String(movingBlock.targetHour).padStart(2, "0")}:00
            </span>
          )}
        </div>

        {/* Cabeçalho das 7 colunas (Dom–Sáb) */}
        <div className="relative z-10 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-white/18 bg-[#121956]/42 backdrop-blur-md">
          <div className="flex items-center justify-center py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-indigo-100/80">
            <Clock className="h-3.5 w-3.5" />
          </div>
          {weekDates.map((d, idx) => {
            const key = toDateKey(d);
            const isToday = key === todayKey;
            const inDragCols =
              liveDragSelection !== null &&
              idx >= liveDragSelection.minDayIdx &&
              idx <= liveDragSelection.maxDayIdx;

            return (
              <div
                key={key}
                className={`flex flex-col items-center justify-center border-l border-white/12 py-2.5 transition-colors ${
                  inDragCols ? "bg-white/18" : ""
                }`}
              >
                <span
                  className={`text-[10.5px] font-semibold uppercase tracking-[0.09em] ${
                    isToday || inDragCols ? "text-white" : "text-indigo-100/80"
                  }`}
                >
                  {WEEKDAY_LABELS[d.getDay()]}
                </span>
                <span
                  className={`tabular-nums mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-bold ${
                    isToday
                      ? "bg-white text-[#3446D8] shadow-[0_4px_14px_rgba(255,255,255,0.45)]"
                      : "text-white/95"
                  }`}
                >
                  {d.getDate()}
                </span>
              </div>
            );
          })}
        </div>

        {/* Corpo rolável full-width com seleção 2D + blocos arrastáveis + popover flutuante ao lado */}
        <div
          className={`relative z-10 max-h-[640px] overflow-y-auto bg-[#12184E]/28 backdrop-blur-[2px] ${
            dragSelection || movingBlock?.isDragging ? "select-none" : ""
          }`}
        >
          <div className="relative grid grid-cols-[56px_repeat(7,minmax(0,1fr))]">
            {/* Coluna de horários */}
            <div className="bg-[#10164A]/32">
              {hours.map((hour) => (
                <div
                  key={hour}
                  style={{ height: HOUR_ROW_HEIGHT }}
                  className="tabular-nums flex items-start justify-end border-b border-white/10 pr-2 pt-1.5 text-[10.5px] font-semibold text-indigo-100/85"
                >
                  {String(hour).padStart(2, "0")}:00
                </div>
              ))}
            </div>

            {/* 7 colunas de dias */}
            {weekDates.map((dayDate, dayIdx) => {
              const dayKey = toDateKey(dayDate);
              const dayOccs = weekOccurrencesByDay.get(dayKey) ?? [];

              const isEditingSameSpot =
                editingEvent !== null &&
                toDateKey(new Date(editingEvent.startAt)) === dateStr &&
                formatTimeHHMM(new Date(editingEvent.startAt)) === startTime;

              const showPreviewInColumn =
                popoverOpen &&
                !liveDragSelection &&
                !movingBlock?.isDragging &&
                !isEditingSameSpot &&
                (recurrence === "weekly"
                  ? recurrenceDays.includes(dayDate.getDay())
                  : dayKey === dateStr);

              const movingGhostInThisColumn =
                movingBlock?.isDragging && movingBlock.targetDayIdx === dayIdx
                  ? movingBlock
                  : null;

              return (
                <div
                  key={dayKey}
                  className="relative border-l border-white/12"
                >
                  {/* Células clicáveis / arrastáveis para seleção 2D e destino de blocos movidos */}
                  {hours.map((hour) => {
                    const hourStr = String(hour).padStart(2, "0");
                    const slotKey = `${dayKey}-${hourStr}`;
                    const isMoveTarget =
                      movingBlock?.isDragging === true &&
                      movingBlock.targetDayIdx === dayIdx &&
                      movingBlock.targetHour === hour;

                    const isInsideDragSelect =
                      liveDragSelection !== null &&
                      dayIdx >= liveDragSelection.minDayIdx &&
                      dayIdx <= liveDragSelection.maxDayIdx &&
                      hour >= liveDragSelection.minHour &&
                      hour <= liveDragSelection.maxHour;

                    return (
                      <div
                        key={slotKey}
                        data-testid={`outlook-slot-${slotKey}`}
                        data-slot-day={dayIdx}
                        data-slot-hour={hour}
                        data-selected={isInsideDragSelect ? "true" : "false"}
                        onMouseDown={(e) => handleSlotMouseDown(e, dayIdx, hour)}
                        onMouseEnter={() => handleSlotMouseEnter(dayIdx, hour)}
                        style={{ height: HOUR_ROW_HEIGHT }}
                        className={`border-b border-white/10 transition-colors ${
                          movingBlock?.isDragging ? "cursor-grabbing" : "cursor-crosshair"
                        } ${
                          isMoveTarget
                            ? "bg-white/28 ring-2 ring-inset ring-white/85"
                            : isInsideDragSelect
                              ? "bg-white/24 ring-1 ring-inset ring-white/55"
                              : "hover:bg-white/[0.08]"
                        }`}
                      />
                    );
                  })}

                  {/* Silhueta ao vivo do bloco sendo arrastado para este horário */}
                  {movingGhostInThisColumn &&
                    (() => {
                      const durMin = getEventDurationMinutes(movingGhostInThisColumn.event, 60);
                      const targetTop =
                        ((movingGhostInThisColumn.targetHour * 60 - startHour * 60) / 60) *
                        HOUR_ROW_HEIGHT;
                      const targetHeight = Math.max(36, (durMin / 60) * HOUR_ROW_HEIGHT - 4);
                      const startLabel = `${String(movingGhostInThisColumn.targetHour).padStart(2, "0")}:00`;
                      const endLabel = addMinutesToTimeHHMM(startLabel, durMin);

                      return (
                        <div
                          aria-hidden="true"
                          data-testid="outlook-moving-block-ghost"
                          style={{
                            top: Math.max(2, targetTop + 2),
                            height: targetHeight,
                            backgroundColor: `${movingGhostInThisColumn.event.color}99`,
                            borderColor: "#FFFFFF",
                            boxShadow: "0 12px 28px rgba(10, 14, 56, 0.72)",
                          }}
                          className="pointer-events-none absolute inset-x-1.5 z-30 flex flex-col justify-between overflow-hidden rounded-xl border-2 border-dashed px-2.5 py-1 backdrop-blur-md"
                        >
                          <p className="truncate text-[11.5px] font-bold text-white">
                            {movingGhostInThisColumn.event.title}
                          </p>
                          <span className="tabular-nums text-[9.5px] font-semibold text-white">
                            Soltar: {startLabel}–{endLabel}
                          </span>
                        </div>
                      );
                    })()}

                  {/* Preview fantasma ao vivo nos dias/horários escolhidos no popover */}
                  {showPreviewInColumn &&
                    livePreviewGeometry.topPx >= 0 &&
                    livePreviewGeometry.topPx < hours.length * HOUR_ROW_HEIGHT && (
                      <div
                        aria-hidden="true"
                        style={{
                          top: livePreviewGeometry.topPx + 2,
                          height: livePreviewGeometry.heightPx,
                          borderColor: "rgba(255, 255, 255, 0.85)",
                          backgroundColor: `${color}55`,
                          boxShadow: `0 8px 24px -8px ${color}CC`,
                        }}
                        className="pointer-events-none absolute inset-x-1.5 z-10 overflow-hidden rounded-xl border border-dashed px-2 py-1 backdrop-blur-sm"
                      >
                        <p className="truncate text-[11px] font-semibold text-white">
                          {title.trim() || "Novo compromisso"}
                        </p>
                        <p className="tabular-nums text-[9.5px] text-white/90">
                          {startTime}
                          {endTime ? `–${endTime}` : ""}
                        </p>
                      </div>
                    )}

                  {/* Blocos reais de eventos arrastáveis via ponteiro (zero 🚫 no WebView2) */}
                  {dayOccs.map((occ) => {
                    const ev = occ.event;
                    const evHour = occ.startDate.getHours();
                    const evStartMin = evHour * 60 + occ.startDate.getMinutes();
                    const durationMin = getEventDurationMinutes(ev, 60);
                    const topPx = ((evStartMin - startHour * 60) / 60) * HOUR_ROW_HEIGHT;
                    const heightPx = Math.max(36, (durationMin / 60) * HOUR_ROW_HEIGHT - 4);

                    if (topPx + heightPx < 0 || topPx > hours.length * HOUR_ROW_HEIGHT) {
                      return null;
                    }

                    const isSelected = editingEvent?.id === ev.id && popoverOpen;
                    const isDraggingThis =
                      movingBlock?.isDragging === true && movingBlock.event.id === ev.id;
                    const attendeesCount = ev.attendeesEmails?.length ?? 0;

                    return (
                      <div
                        key={occ.occurrenceKey}
                        data-testid={`outlook-event-block-${ev.id}`}
                        onMouseDown={(e) => handleBlockMouseDown(e, ev, dayIdx, evHour)}
                        title={`${ev.title} (${formatTimeHHMM(occ.startDate)}) — Arraste para mover ou clique para editar`}
                        style={{
                          top: Math.max(2, topPx + 2),
                          height: heightPx,
                          backgroundColor: `${ev.color}D4`,
                          borderColor: isSelected ? "#FFFFFF" : "rgba(255,255,255,0.45)",
                          boxShadow: isDraggingThis
                            ? `0 10px 28px rgba(15, 23, 66, 0.7)`
                            : `0 6px 18px -6px rgba(14, 18, 60, 0.55)`,
                        }}
                        className={`group absolute inset-x-1.5 z-20 flex select-none flex-col justify-between overflow-hidden rounded-xl border px-2.5 py-1 text-left backdrop-blur-md transition-all ${
                          isDraggingThis
                            ? "pointer-events-none scale-[0.98] opacity-35"
                            : movingBlock?.isDragging
                              ? "pointer-events-none"
                              : "cursor-grab hover:brightness-110 active:cursor-grabbing"
                        } ${ev.completed ? "opacity-60" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-1">
                          <p className="truncate text-[11.5px] font-semibold leading-tight text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                            {ev.title}
                          </p>
                          <GripVertical className="h-3 w-3 shrink-0 text-white/75 opacity-70 group-hover:opacity-100" />
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[9.5px] text-white/95">
                          <span className="tabular-nums truncate font-medium">
                            {formatTimeHHMM(occ.startDate)}
                            {occ.endDate ? `–${formatTimeHHMM(occ.endDate)}` : ""}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            {ev.recurrence !== "none" && (
                              <Repeat className="h-2.5 w-2.5 text-white" />
                            )}
                            {attendeesCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-black/25 px-1.5 text-[8.5px] font-semibold">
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

            {/* ================= POPOVER COMPACTO FLUTUANTE AO LADO DO CLIQUE / ARRASTE ================= */}
            <AnimatePresence>
              {popoverOpen && (
                <motion.div
                  key="outlook-floating-popover"
                  data-testid="outlook-floating-composer"
                  initial={{ opacity: 0, scale: 0.94, y: -6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                  style={popoverStyle}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute z-40 w-[348px] max-w-[calc(100%-24px)] rounded-2xl bg-[#13194F]/94 p-4 text-white backdrop-blur-2xl ring-1 ring-white/25 shadow-[0_24px_64px_-12px_rgba(10,14,56,0.88)]"
                >
                  <form
                    onSubmit={(e) => void handleSubmit(e)}
                    data-testid="outlook-event-form"
                    className="flex flex-col gap-3"
                  >
                    {/* Cabeçalho compacto do popover */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="grid flex-1 grid-cols-2 gap-1 rounded-full bg-white/10 p-0.5">
                        <button
                          type="button"
                          onClick={() => setIsTask(false)}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            !isTask
                              ? "bg-white text-[#2F40C9] shadow-sm"
                              : "text-indigo-100/80 hover:text-white"
                          }`}
                        >
                          Compromisso / Rotina
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsTask(true)}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                            isTask
                              ? "bg-emerald-400 text-[#072318] shadow-sm"
                              : "text-indigo-100/80 hover:text-white"
                          }`}
                        >
                          Tarefa (com check)
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setPopoverOpen(false);
                          if (editingEvent) onResetToNew(selectedDate);
                        }}
                        aria-label="Fechar menu de customização"
                        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-indigo-100 transition-colors hover:bg-white/20 hover:text-white"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Título */}
                    <input
                      type="text"
                      autoFocus
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Ex.: Reunião de sprint, Deep work, Revisar inglês..."
                      className="rounded-xl bg-white/10 px-3 py-2 text-[13px] font-medium text-white placeholder-indigo-200/60 outline-none ring-1 ring-white/15 focus:ring-2 focus:ring-white/60"
                    />

                    {/* Período de tempo compacto */}
                    <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-indigo-100">
                          <CalendarClock className="h-3 w-3" />
                          <span>Período</span>
                        </span>
                        <div className="flex items-center gap-1">
                          {DURATION_PRESETS.map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => handleApplyDuration(preset.minutes)}
                              className="cursor-pointer rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-indigo-50 transition-colors hover:bg-white/25"
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="date"
                          aria-label="Data do compromisso"
                          value={dateStr}
                          onChange={(e) => setDateStr(e.target.value)}
                          className="tabular-nums rounded-lg bg-[#0E1342]/70 px-2 py-1.5 text-[11px] text-white outline-none ring-1 ring-white/15"
                        />
                        <input
                          type="time"
                          aria-label="Horário de início"
                          value={startTime}
                          onChange={(e) => setStartTime(e.target.value)}
                          className="tabular-nums rounded-lg bg-[#0E1342]/70 px-2 py-1.5 text-[11px] text-white outline-none ring-1 ring-white/15"
                        />
                        <input
                          type="time"
                          aria-label="Horário de término"
                          value={endTime}
                          onChange={(e) => setEndTime(e.target.value)}
                          className="tabular-nums rounded-lg bg-[#0E1342]/70 px-2 py-1.5 text-[11px] text-white outline-none ring-1 ring-white/15"
                        />
                      </div>
                    </div>

                    {/* Frequência: Único vs Rotineiro */}
                    <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-[10.5px] font-semibold text-indigo-100">
                          <Repeat className="h-3 w-3" />
                          <span>Frequência</span>
                        </span>
                        <div className="inline-flex rounded-full bg-white/10 p-0.5">
                          <button
                            type="button"
                            onClick={() => setRecurrence("none")}
                            data-testid="outlook-mode-single"
                            className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                              !isRoutine ? "bg-white text-[#2F40C9]" : "text-indigo-100/80"
                            }`}
                          >
                            Único
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (recurrence === "none") setRecurrence("daily");
                            }}
                            data-testid="outlook-mode-routine"
                            className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                              isRoutine ? "bg-white text-[#2F40C9]" : "text-indigo-100/80"
                            }`}
                          >
                            Rotineiro
                          </button>
                        </div>
                      </div>

                      <select
                        aria-label="Recorrência"
                        value={recurrence}
                        onChange={(e) => setRecurrence(e.target.value as AgendaRecurrence)}
                        className="rounded-lg bg-[#0E1342]/75 px-2.5 py-1.5 text-[11.5px] text-white outline-none ring-1 ring-white/15"
                      >
                        {RECURRENCE_ORDER.map((recKey) => (
                          <option key={recKey} value={recKey} className="bg-[#13194F] text-white">
                            {RECURRENCE_META[recKey].label}
                          </option>
                        ))}
                      </select>

                      {recurrence === "weekly" && (
                        <div className="flex flex-wrap gap-1 pt-0.5" data-testid="outlook-weekday-chips">
                          {WEEKDAY_LABELS.map((dayLabel, idx) => {
                            const selected = recurrenceDays.includes(idx);
                            return (
                              <button
                                key={dayLabel}
                                type="button"
                                onClick={() => toggleWeekday(idx)}
                                className={`cursor-pointer rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                                  selected
                                    ? "bg-white text-[#2F40C9]"
                                    : "bg-white/10 text-indigo-100/80 hover:bg-white/20"
                                }`}
                              >
                                {dayLabel}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Convidados por e-mail */}
                    <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                      <span className="flex items-center gap-1 text-[10.5px] font-semibold text-indigo-100">
                        <Mail className="h-3 w-3" />
                        <span>Notificar por e-mail</span>
                      </span>

                      <div className="flex items-center gap-1.5">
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
                          placeholder="pessoa@email.com"
                          aria-label="E-mail do convidado"
                          className="min-w-0 flex-1 rounded-lg bg-[#0E1342]/70 px-2.5 py-1.5 text-[11px] text-white placeholder-indigo-200/55 outline-none ring-1 ring-white/15"
                        />
                        <button
                          type="button"
                          onClick={handleAddAttendee}
                          data-testid="outlook-add-attendee-btn"
                          className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-white/18 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/28"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Add</span>
                        </button>
                      </div>

                      {attendeeError && (
                        <p className="text-[10.5px] text-rose-200">{attendeeError}</p>
                      )}

                      {attendees.length > 0 && (
                        <div className="flex flex-wrap gap-1" data-testid="outlook-attendees-list">
                          {attendees.map((email) => (
                            <span
                              key={email}
                              className="inline-flex items-center gap-1 rounded-full bg-white/18 px-2 py-0.5 text-[10px] font-medium text-white"
                            >
                              <span>{email}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveAttendee(email)}
                                aria-label={`Remover convidado ${email}`}
                                className="cursor-pointer text-indigo-100 hover:text-white"
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}

                      <label className="flex cursor-pointer items-center gap-1.5 text-[10.5px] text-indigo-100/90">
                        <input
                          type="checkbox"
                          checked={sendInvites}
                          onChange={(e) => setSendInvites(e.target.checked)}
                          className="h-3 w-3 accent-white"
                        />
                        <span className="truncate">
                          {connectedEmailAccount
                            ? `Enviar automático via ${connectedEmailAccount.emailAddress}`
                            : "Abrir convite pronto no Gmail Web ao salvar"}
                        </span>
                      </label>

                      {!connectedEmailAccount && (
                        <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-400/14 px-2 py-1 text-[10px] text-amber-100 ring-1 ring-amber-300/25">
                          <span>Para envio em 2º plano, conecte seu e-mail.</span>
                          {onOpenEmailTab && (
                            <button
                              type="button"
                              onClick={onOpenEmailTab}
                              className="shrink-0 cursor-pointer font-semibold underline hover:text-white"
                            >
                              Conectar
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Categoria, Cor & Alerta */}
                    <div className="flex flex-col gap-1.5 rounded-xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                      <div className="flex flex-wrap gap-1">
                        {AGENDA_CATEGORY_ORDER.map((catKey) => {
                          const meta = AGENDA_CATEGORIES[catKey];
                          const active = category === catKey;
                          return (
                            <button
                              key={catKey}
                              type="button"
                              onClick={() => handleCategoryChange(catKey)}
                              className={`cursor-pointer rounded-full px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
                                active
                                  ? "bg-white text-[#2F40C9] font-semibold"
                                  : "bg-white/10 text-indigo-100/85 hover:bg-white/20"
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1.5">
                          <Palette className="h-3 w-3 text-indigo-200" />
                          {AGENDA_COLOR_SWATCHES.map((swatch) => (
                            <button
                              key={swatch}
                              type="button"
                              onClick={() => setColor(swatch)}
                              aria-label={`Cor ${swatch}`}
                              className={`h-4 w-4 cursor-pointer rounded-full transition-transform ${
                                color.toLowerCase() === swatch.toLowerCase()
                                  ? "scale-120 ring-2 ring-white ring-offset-1 ring-offset-[#13194F]"
                                  : "opacity-80 hover:opacity-100"
                              }`}
                              style={{ backgroundColor: swatch }}
                            />
                          ))}
                          <input
                            type="color"
                            aria-label="Cor personalizada do evento"
                            value={color}
                            onChange={(e) => setColor(e.target.value)}
                            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                        <div className="flex items-center gap-1">
                          <Bell className="h-3 w-3 shrink-0 text-amber-300" />
                          <select
                            aria-label="Antecedência do alerta"
                            value={remindBeforeMin}
                            onChange={(e) => setRemindBeforeMin(Number(e.target.value))}
                            className="w-full rounded-lg bg-[#0E1342]/75 px-2 py-1 text-[10.5px] text-white outline-none ring-1 ring-white/15"
                          >
                            {REMIND_OPTIONS.map((opt) => (
                              <option
                                key={opt.value}
                                value={opt.value}
                                className="bg-[#13194F] text-white"
                              >
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <input
                          type="text"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Notas / local..."
                          className="rounded-lg bg-[#0E1342]/70 px-2 py-1 text-[10.5px] text-white placeholder-indigo-200/55 outline-none ring-1 ring-white/15"
                        />
                      </div>
                    </div>

                    {/* Botões finais */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <LiquidGlassButton
                        type="submit"
                        variant="bright"
                        disabled={busy || !title.trim()}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-[#2332B8]"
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
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            void onDelete(editingEvent.id).then(() => {
                              setPopoverOpen(false);
                            });
                          }}
                          aria-label={`Excluir ${editingEvent.title}`}
                          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-rose-500/25 text-rose-100 ring-1 ring-rose-300/35 transition-colors hover:bg-rose-500/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>
    </div>
  );
}
