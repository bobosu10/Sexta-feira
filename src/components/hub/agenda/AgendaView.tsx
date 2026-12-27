import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  BellRing,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { PaperCalendarClock } from "@/components/ui/PaperCalendarClock";
import {
  deleteAgendaEvent,
  listAgendaEvents,
  rescheduleAgendaEventSlot,
  saveAgendaEvent,
  toggleAgendaTaskCompleted,
} from "@/lib/agendaDb";
import {
  addDays,
  buildEventInviteEmailContent,
  buildGmailInviteComposeUrl,
  expandEventsForRange,
  getWeekDates,
  startOfLocalDay,
  type AgendaCategory,
  type AgendaEvent,
  type AgendaViewMode,
} from "@/lib/agendaUtils";
import { listEmailAccounts } from "@/lib/email/emailDb";
import { sendEmailFromAccount } from "@/lib/email/emailService";
import { soundEngine } from "@/lib/soundEngine";
import {
  broadcastAgendaAlert,
  broadcastAgendaChanged,
  openExternalUrl,
} from "@/lib/tauriBridge";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAssistantStore } from "@/stores/assistantStore";
import { AgendaCalendar } from "./AgendaCalendar";
import { AgendaFormPanel } from "./AgendaFormPanel";
import {
  AgendaOutlookStudio,
  type SaveAgendaStudioPayload,
} from "./AgendaOutlookStudio";

interface AgendaViewProps {
  onDataChanged?: () => Promise<void> | void;
  onOpenEmailTab?: () => void;
}

export function AgendaView({ onDataChanged, onOpenEmailTab }: AgendaViewProps) {
  const muted = useAssistantStore((s) => s.muted);
  const setActiveAlert = useAgendaAlertStore((s) => s.setActiveAlert);

  const [viewMode, setViewMode] = useState<AgendaViewMode>("month");
  const [categoryFilter, setCategoryFilter] = useState<AgendaCategory | null>(null);
  const [anchorDate, setAnchorDate] = useState(() => startOfLocalDay(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => startOfLocalDay(new Date()));
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AgendaEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
    gmailComposeUrl?: string;
    suggestEmailSetup?: boolean;
  } | null>(null);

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
      if (viewMode === "month" || viewMode === "list") {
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

  const handleQuickCreateDate = (date: Date) => {
    const normalized = startOfLocalDay(date);
    setSelectedDate(normalized);
    setAnchorDate(normalized);
    setEditingEvent(null);
    setShowForm(true);
    setFeedback(null);
    soundEngine.play("open", muted);
  };

  const handleStartNew = () => {
    setEditingEvent(null);
    setShowForm(true);
    setFeedback(null);
    soundEngine.play("open", muted);
  };

  const handleEditEvent = (event: AgendaEvent) => {
    setEditingEvent(event);
    setShowForm(true);
    setFeedback(null);
    soundEngine.play("open", muted);
  };

  const handleCloseStudio = () => {
    setShowForm(false);
    setEditingEvent(null);
    soundEngine.play("close", muted);
  };

  const handleSaveFromStudio = async ({ input, sendInvites }: SaveAgendaStudioPayload) => {
    setBusy(true);
    setFeedback(null);
    try {
      const saved = await saveAgendaEvent(input);
      let inviteNote = "";
      let gmailComposeUrl: string | undefined;
      let suggestEmailSetup = false;

      if (sendInvites && saved.attendeesEmails && saved.attendeesEmails.length > 0) {
        const accounts = await listEmailAccounts().catch(() => []);
        const sender = accounts[0] ?? null;

        if (!sender) {
          gmailComposeUrl = buildGmailInviteComposeUrl(saved);
          suggestEmailSetup = true;
          try {
            await openExternalUrl(gmailComposeUrl);
            inviteNote = ` Nenhuma conta conectada na aba E-mail para envio automático — abri o convite pronto no Gmail Web para ${saved.attendeesEmails.join(", ")}.`;
          } catch {
            inviteNote = ` Nenhuma conta conectada na aba E-mail para envio automático. Clique abaixo para abrir o convite pronto no Gmail Web ou conectar sua conta.`;
          }
        } else {
          const { subject, body } = buildEventInviteEmailContent(saved);
          let sentCount = 0;
          const failed: Array<{ email: string; reason: string }> = [];

          for (const recipient of saved.attendeesEmails) {
            try {
              await sendEmailFromAccount({
                account: sender,
                to: recipient,
                subject,
                body,
              });
              sentCount += 1;
            } catch (sendErr) {
              failed.push({
                email: recipient,
                reason: sendErr instanceof Error ? sendErr.message : "erro desconhecido",
              });
            }
          }

          if (sentCount > 0 && failed.length === 0) {
            inviteNote = ` Convite enviado por e-mail para ${sentCount} ${
              sentCount === 1 ? "pessoa" : "pessoas"
            } via ${sender.emailAddress}.`;
          } else if (sentCount > 0) {
            gmailComposeUrl = buildGmailInviteComposeUrl(saved);
            inviteNote = ` ${sentCount} convite(s) enviado(s); falha para ${failed
              .map((f) => `${f.email} (${f.reason})`)
              .join(", ")}.`;
          } else {
            gmailComposeUrl = buildGmailInviteComposeUrl(saved);
            suggestEmailSetup = true;
            inviteNote = ` Não foi possível enviar o convite automaticamente (${failed[0]?.reason ?? "erro SMTP/OAuth"}). Você pode abrir o convite pronto no Gmail Web abaixo.`;
          }
        }
      }

      setShowForm(false);
      setEditingEvent(null);
      await notifySync();
      soundEngine.play("success", muted);
      setFeedback({
        kind: "ok",
        text: `"${saved.title}" salvo na agenda e sincronizado com os alertas da Ilha.${inviteNote}`,
        gmailComposeUrl,
        suggestEmailSetup,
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

  const handleMoveEventSlot = async (
    event: AgendaEvent,
    targetDateKey: string,
    targetTimeHHMM: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const moved = await rescheduleAgendaEventSlot(event, targetDateKey, targetTimeHHMM);
      if (editingEvent?.id === moved.id) {
        setEditingEvent(moved);
      }
      await notifySync();
      soundEngine.play("success", muted);
      const movedDate = new Date(moved.startAt);
      const dayLabel = movedDate.toLocaleDateString("pt-BR", {
        weekday: "short",
        day: "2-digit",
        month: "2-digit",
      });
      setFeedback({
        kind: "ok",
        text: `"${moved.title}" movido para ${dayLabel} às ${targetTimeHHMM} e salvo no SQLite.`,
      });
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao mover bloco de horário.",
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
    if (viewMode === "month" || viewMode === "list") {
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
    <div style={{ perspective: 1400 }} className="mx-auto w-full max-w-[1440px]">
      <AnimatePresence mode="wait" initial={false}>
        {showForm ? (
          <motion.div
            key="agenda-outlook-studio"
            data-testid="agenda-outlook-studio-panel"
            initial={{ opacity: 0, x: 96, rotateY: 26, rotateZ: 2.8, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, rotateZ: 0, scale: 1 }}
            exit={{ opacity: 0, x: 96, rotateY: 26, rotateZ: 2.8, scale: 0.94 }}
            transition={{ duration: 0.34, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "right center" }}
          >
            <AgendaOutlookStudio
              selectedDate={selectedDate}
              events={events}
              editingEvent={editingEvent}
              busy={busy}
              feedback={feedback}
              onBack={handleCloseStudio}
              onSelectEditEvent={(ev) => {
                setEditingEvent(ev);
                setFeedback(null);
                soundEngine.play("tick", muted);
              }}
              onResetToNew={(date) => {
                setEditingEvent(null);
                if (date) setSelectedDate(startOfLocalDay(date));
                setFeedback(null);
                soundEngine.play("tick", muted);
              }}
              onSave={handleSaveFromStudio}
              onDelete={handleDelete}
              onMoveEventSlot={handleMoveEventSlot}
              onOpenEmailTab={onOpenEmailTab}
            />
          </motion.div>
        ) : (
          <motion.div
            key="agenda-overview"
            data-testid="agenda-overview-panel"
            initial={{ opacity: 0, x: -96, rotateY: -26, rotateZ: -2.8, scale: 0.94 }}
            animate={{ opacity: 1, x: 0, rotateY: 0, rotateZ: 0, scale: 1 }}
            exit={{ opacity: 0, x: -96, rotateY: -26, rotateZ: -2.8, scale: 0.94 }}
            transition={{ duration: 0.34, ease: [0.23, 1, 0.32, 1] }}
            style={{ transformOrigin: "left center" }}
            className="flex flex-col gap-6"
          >
            {/* Banner Hero da Agenda com Calendário Físico de Papel + Relógio Digital Empilhado */}
            <section className="relative overflow-hidden rounded-3xl bg-[#16161F] p-6">
              <div
                className="pointer-events-none absolute -top-20 right-12 h-48 w-80 rounded-full blur-3xl"
                style={{ background: "rgba(220, 38, 38, 0.16)" }}
              />
              <div
                className="pointer-events-none absolute -bottom-24 left-12 h-40 w-64 rounded-full blur-3xl"
                style={{ background: "rgba(139, 92, 246, 0.12)" }}
              />

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-5">
                  <PaperCalendarClock variant="hero" date={selectedDate} />
                  <div className="max-w-md">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-rose-300/90">
                      Folha Física & Lembretes · Sexta-Feira
                    </p>
                    <h2 className="mt-0.5 text-2xl font-semibold tracking-[-0.03em] text-[#F4F4F8]">
                      Agenda & Calendário
                    </h2>
                    <p className="mt-1 text-[13px] text-[#9494AA]">
                      Compromissos, tarefas e rotinas recorrentes com alertas automáticos em luz
                      Âmbar na Ilha Dinâmica.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="tabular-nums inline-flex items-center gap-2 rounded-full bg-rose-500/14 px-4 py-2 text-[12.5px] font-medium text-rose-200">
                    <span className="h-2 w-2 rounded-full bg-rose-400" />
                    {events.length} {events.length === 1 ? "item" : "itens"} · {pendingTasksCount}{" "}
                    {pendingTasksCount === 1 ? "tarefa pendente" : "tarefas pendentes"}
                  </span>
                </div>
              </div>
            </section>

            {/* Barra de controles: navegação, visões e ações Liquid Glass */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-full bg-[#15151E] p-1">
                  <button
                    type="button"
                    onClick={() => handleNavigatePeriod(-1)}
                    aria-label="Período anterior"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleGoToday}
                    className="cursor-pointer rounded-full px-3.5 py-1 text-[12px] font-medium text-[#E4E4F0] transition-colors hover:bg-white/[0.08]"
                  >
                    Hoje
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigatePeriod(1)}
                    aria-label="Próximo período"
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#9898AD] transition-colors hover:bg-white/[0.08] hover:text-[#F4F4F8]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <span className="text-[16px] font-semibold capitalize tracking-[-0.02em] text-[#F4F4F8]">
                  {periodLabel}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {/* Seletor Mensal / Semanal / Diária */}
                <div
                  role="tablist"
                  aria-label="Visões do calendário"
                  className="inline-flex rounded-full bg-[#15151E] p-1"
                >
                  {(
                    [
                      { id: "month" as AgendaViewMode, label: "Mensal" },
                      { id: "week" as AgendaViewMode, label: "Semanal" },
                      { id: "day" as AgendaViewMode, label: "Diária" },
                      { id: "list" as AgendaViewMode, label: "Lista" },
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
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all duration-150 ${
                        viewMode === opt.id
                          ? "bg-white/[0.12] text-[#F4F4F8] shadow-sm"
                          : "text-[#8E8EA6] hover:text-[#E4E4F0]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <LiquidGlassButton
                  variant="clear"
                  onClick={() => void handleTestIslandAlert()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium"
                >
                  <BellRing className="h-3.5 w-3.5 text-amber-300" />
                  <span>Testar alerta na Ilha</span>
                </LiquidGlassButton>

                <LiquidGlassButton
                  variant="amber"
                  onClick={handleStartNew}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Novo item</span>
                </LiquidGlassButton>
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-[12.5px] ${
                  feedback.kind === "ok"
                    ? "bg-amber-500/12 text-amber-200"
                    : "bg-rose-500/12 text-rose-200"
                }`}
              >
                <span>{feedback.text}</span>
                {(feedback.gmailComposeUrl || (feedback.suggestEmailSetup && onOpenEmailTab)) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {feedback.gmailComposeUrl && (
                      <button
                        type="button"
                        onClick={() => void openExternalUrl(feedback.gmailComposeUrl!)}
                        className="cursor-pointer rounded-full bg-white/15 px-3 py-1 text-[11.5px] font-semibold text-white transition-colors hover:bg-white/25"
                      >
                        Abrir convite no Gmail Web
                      </button>
                    )}
                    {feedback.suggestEmailSetup && onOpenEmailTab && (
                      <button
                        type="button"
                        onClick={onOpenEmailTab}
                        className="cursor-pointer rounded-full bg-sky-500/25 px-3 py-1 text-[11.5px] font-semibold text-sky-100 transition-colors hover:bg-sky-500/35"
                      >
                        Conectar na aba E-mail
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {loading ? (
              <div className="h-80 animate-pulse rounded-3xl bg-[#15151E]" />
            ) : (
              <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
                <div className="xl:col-span-8">
                  <motion.div
                    key={viewMode}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <AgendaCalendar
                      viewMode={viewMode}
                      anchorDate={anchorDate}
                      selectedDate={selectedDate}
                      events={events}
                      categoryFilter={categoryFilter}
                      onChangeCategoryFilter={setCategoryFilter}
                      onSelectDate={handleSelectDate}
                      onQuickCreateDate={handleQuickCreateDate}
                      onSelectEvent={handleEditEvent}
                      onToggleTask={(ev) => void handleToggleTask(ev)}
                    />
                  </motion.div>
                </div>

                <div className="xl:col-span-4">
                  <AgendaFormPanel
                    selectedDate={selectedDate}
                    dayOccurrences={dayOccurrences}
                    editingEvent={editingEvent}
                    showForm={false}
                    busy={busy}
                    onStartNew={handleStartNew}
                    onEditEvent={handleEditEvent}
                    onCancelForm={handleCloseStudio}
                    onSave={(input) => handleSaveFromStudio({ input, sendInvites: false })}
                    onDelete={handleDelete}
                    onToggleTask={handleToggleTask}
                  />
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
