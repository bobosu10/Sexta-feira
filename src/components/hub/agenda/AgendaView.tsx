import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  deleteAgendaEvent,
  listAgendaEvents,
  saveAgendaEvent,
  toggleAgendaTaskCompleted,
  type SaveAgendaEventInput,
} from "@/lib/agendaDb";
import {
  addDays,
  expandEventsForRange,
  getWeekDates,
  startOfLocalDay,
  type AgendaEvent,
  type AgendaViewMode,
} from "@/lib/agendaUtils";
import { soundEngine } from "@/lib/soundEngine";
import { broadcastAgendaAlert, broadcastAgendaChanged } from "@/lib/tauriBridge";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAssistantStore } from "@/stores/assistantStore";
import { AgendaCalendar } from "./AgendaCalendar";
import { AgendaFormPanel } from "./AgendaFormPanel";

interface AgendaViewProps {
  onDataChanged?: () => Promise<void> | void;
}

export function AgendaView({ onDataChanged }: AgendaViewProps) {
  const muted = useAssistantStore((s) => s.muted);
  const setActiveAlert = useAgendaAlertStore((s) => s.setActiveAlert);

  const [viewMode, setViewMode] = useState<AgendaViewMode>("month");
  const [anchorDate, setAnchorDate] = useState(() => startOfLocalDay(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => startOfLocalDay(new Date()));
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const loadEvents = useCallback(async () => {
    try {
      const list = await listAgendaEvents();
      setEvents(list);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao carregar agenda local.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const notifySync = useCallback(async () => {
    await loadEvents();
    await broadcastAgendaChanged();
    if (onDataChanged) await onDataChanged();
  }, [loadEvents, onDataChanged]);

  const handleNavigatePeriod = (direction: -1 | 1) => {
    setAnchorDate((prev) => {
      if (viewMode === "month") {
        return new Date(prev.getFullYear(), prev.getMonth() + direction, 1);
      }
      if (viewMode === "week") {
        return addDays(prev, direction * 7);
      }
      const next = addDays(prev, direction);
      setSelectedDate(next);
      return next;
    });
    soundEngine.play("tick", muted);
  };

  const handleGoToday = () => {
    const today = startOfLocalDay(new Date());
    setAnchorDate(today);
    setSelectedDate(today);
    soundEngine.play("tick", muted);
  };

  const handleSelectDate = (date: Date) => {
    const normalized = startOfLocalDay(date);
    setSelectedDate(normalized);
    setAnchorDate(normalized);
    setShowForm(false);
    setEditingEvent(null);
  };

  const handleStartNew = () => {
    setEditingEvent(null);
    setShowForm(true);
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleEditEvent = (event: AgendaEvent) => {
    setEditingEvent(event);
    setShowForm(true);
    setFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleSave = async (input: SaveAgendaEventInput) => {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await saveAgendaEvent(input);
      setShowForm(false);
      setEditingEvent(null);
      await notifySync();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `"${saved.title}" salvo na agenda e sincronizado com os alertas da Ilha.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar item da agenda.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (eventId: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await deleteAgendaEvent(eventId);
      setShowForm(false);
      setEditingEvent(null);
      await notifySync();
      soundEngine.play("close", muted);
      setFeedback({ kind: "ok", text: "Item removido da agenda." });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao remover item da agenda.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleTask = async (event: AgendaEvent) => {
    setFeedback(null);
    try {
      await toggleAgendaTaskCompleted(event.id, !event.completed);
      await notifySync();
      soundEngine.play(event.completed ? "tick" : "success", muted);
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao atualizar tarefa.",
      });
    }
  };

  const handleTestIslandAlert = async () => {
    const now = new Date();
    const soon = new Date(now.getTime() + 10 * 60_000);
    const sample = {
      eventId: "preview_alert",
      occurrenceKey: `preview_${now.getTime()}`,
      title: "Lembrete de teste · Sexta-Feira",
      category: "pessoal" as const,
      color: "#F59E0B",
      startAt: soon.toISOString(),
      remindBeforeMin: 10,
      minutesUntilStart: 10,
      triggeredAtMs: now.getTime(),
      isTest: true,
    };

    setActiveAlert(sample);
    await broadcastAgendaAlert(sample);
    soundEngine.play("alert", muted);
    setFeedback({
      kind: "ok",
      text: "Alerta animado (luz Âmbar + som) disparado na Ilha Dinâmica!",
    });
  };

  const dayOccurrences = useMemo(
    () => expandEventsForRange(events, selectedDate, selectedDate),
    [events, selectedDate]
  );

  const pendingTasksCount = useMemo(
    () => events.filter((e) => e.isTask && !e.completed).length,
    [events]
  );

  const periodLabel = useMemo(() => {
    if (viewMode === "month") {
      return anchorDate.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
    }
    if (viewMode === "week") {
      const days = getWeekDates(anchorDate);
      const first = days[0].toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
      const last = days[6].toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
      return `${first} – ${last}`;
    }
    return selectedDate.toLocaleDateString("pt-BR", {
      weekday: "short",
      day: "2-digit",
      month: "long",
    });
  }, [viewMode, anchorDate, selectedDate]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Cabecalho */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#F4F4F8]">
            Agenda & Calendário
          </h2>
          <p className="mt-1 text-[13px] text-[#8E8EA6]">
            Compromissos, tarefas e rotinas recorrentes com alertas automáticos em luz Âmbar na Ilha
            Dinâmica.
          </p>
        </div>

        <span className="tabular-nums rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[12px] font-medium text-amber-300">
          {events.length} {events.length === 1 ? "item" : "itens"} · {pendingTasksCount}{" "}
          {pendingTasksCount === 1 ? "tarefa pendente" : "tarefas pendentes"}
        </span>
      </div>

      {/* Barra de controles: navegacao, visoes e acoes */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-white/[0.08] bg-[#111119] p-0.5">
            <button
              type="button"
              onClick={() => handleNavigatePeriod(-1)}
              aria-label="Período anterior"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              className="rounded-lg px-3 py-1 text-[12px] font-medium text-[#E4E4F0] hover:bg-white/[0.07]"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleNavigatePeriod(1)}
              aria-label="Próximo período"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#9898AD] hover:bg-white/[0.07] hover:text-[#F4F4F8]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <span className="ml-1 text-[14.5px] font-semibold capitalize text-[#F4F4F8]">
            {periodLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor Mensal / Semanal / Diaria */}
          <div
            role="tablist"
            aria-label="Visões do calendário"
            className="inline-flex rounded-xl border border-white/[0.08] bg-[#111119] p-0.5"
          >
            {(
              [
                { id: "month" as AgendaViewMode, label: "Mensal" },
                { id: "week" as AgendaViewMode, label: "Semanal" },
                { id: "day" as AgendaViewMode, label: "Diária" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={viewMode === opt.id}
                onClick={() => {
                  setViewMode(opt.id);
                  soundEngine.play("tick", muted);
                }}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  viewMode === opt.id
                    ? "bg-violet-500/22 text-[#F4F4F8]"
                    : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void handleTestIslandAlert()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 text-[12px] font-medium text-amber-200 transition-colors hover:bg-amber-500/20 active:scale-95"
          >
            <BellRing className="h-3.5 w-3.5" />
            <span>Testar alerta na Ilha</span>
          </button>

          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-[12px] font-semibold text-[#140F04] transition-opacity hover:opacity-90 active:scale-95"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>Novo item</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl border px-3.5 py-2 text-[12.5px] ${
            feedback.kind === "ok"
              ? "border-amber-400/35 bg-amber-500/10 text-amber-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="h-80 animate-pulse rounded-2xl border border-white/[0.06] bg-[#111119]" />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="xl:col-span-8">
            <AgendaCalendar
              viewMode={viewMode}
              anchorDate={anchorDate}
              selectedDate={selectedDate}
              events={events}
              onSelectDate={handleSelectDate}
              onSelectEvent={handleEditEvent}
              onToggleTask={(ev) => void handleToggleTask(ev)}
            />
          </div>

          <div className="xl:col-span-4">
            <AgendaFormPanel
              selectedDate={selectedDate}
              dayOccurrences={dayOccurrences}
              editingEvent={editingEvent}
              showForm={showForm}
              busy={busy}
              onStartNew={handleStartNew}
              onEditEvent={handleEditEvent}
              onCancelForm={() => {
                setShowForm(false);
                setEditingEvent(null);
              }}
              onSave={handleSave}
              onDelete={handleDelete}
              onToggleTask={handleToggleTask}
            />
          </div>
        </div>
      )}
    </div>
  );
}
