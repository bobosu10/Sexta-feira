import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookMarked,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Cpu,
  CreditCard,
  Database,
  Dumbbell,
  Keyboard,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  Pin,
  Plus,
  Power,
  Sparkles,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  Wand2,
  X,
} from "lucide-react";
import { MascotRenderer } from "@/components/mascot/MascotRenderer";
import { LiquidGlassButton } from "@/components/ui/LiquidGlassButton";
import { PaperCalendarSheet } from "@/components/ui/PaperCalendarClock";
import {
  listAgendaEvents,
  saveAgendaEvent,
  toggleAgendaTaskCompleted,
} from "@/lib/agendaDb";
import {
  combineDateAndTime,
  expandEventsForRange,
  getBrazilianSpecialDate,
  getMonthGridDates,
  startOfLocalDay,
  toDateKey,
  type AgendaEvent,
} from "@/lib/agendaUtils";
import type { DashboardCounts } from "@/lib/database";
import {
  listFinanceCards,
  listFinanceGoals,
  listFinanceTransactions,
  saveFinanceTransaction,
} from "@/lib/financeDb";
import {
  EXPENSE_CATEGORIES,
  calculateCardInvoiceSummary,
  calculateCashflowSummary,
  calculateGoalProgress,
  formatBRL,
  formatMonthShort,
  formatMonthTitle,
  getMonthKey,
  shiftMonthKey,
  type FinanceCard,
  type FinanceGoal,
  type FinanceTransaction,
} from "@/lib/financeUtils";
import {
  addQuickNote,
  deleteQuickNote,
  listQuickNotes,
  togglePinQuickNote,
  type QuickNoteItem,
} from "@/lib/quickNotesDb";
import { soundEngine } from "@/lib/soundEngine";
import { broadcastAgendaChanged, type HubTabId } from "@/lib/tauriBridge";
import { listWorkoutLogs, listWorkoutPlans } from "@/lib/workoutsDb";
import type { WorkoutLogEntry, WorkoutPlanWithExercises } from "@/lib/workoutUtils";
import { type AssistantMode, useAssistantStore } from "@/stores/assistantStore";
import { useEmailStore } from "@/stores/emailStore";
import { useSpotifyStore } from "@/stores/spotifyStore";
import { useWeatherStore } from "@/stores/weatherStore";
import { useWhatsAppStore } from "@/stores/whatsappStore";
import { RioHeroBackdrop } from "./RioHeroBackdrop";

type QuickActionKind = "task" | "expense" | "event" | "note" | null;

interface InicioBentoDashboardProps {
  counts: DashboardCounts;
  autostartEnabled: boolean;
  assistantMode: AssistantMode;
  userName?: string | null;
  onOpenCustomizer: () => void;
  onNavigate: (tab: HubTabId) => void;
  onDataChanged?: () => Promise<void> | void;
}

const MINI_WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

export function InicioBentoDashboard({
  counts,
  autostartEnabled,
  assistantMode,
  userName,
  onOpenCustomizer,
  onNavigate,
  onDataChanged,
}: InicioBentoDashboardProps) {
  const muted = useAssistantStore((s) => s.muted);
  const waChats = useWhatsAppStore((s) => s.chats);
  const emailMessages = useEmailStore((s) => s.messages);
  const spotifyTrack = useSpotifyStore((s) => s.playback);
  const weatherSnapshot = useWeatherStore((s) => s.snapshot);
  const weatherIsDay = useWeatherStore((s) => s.isDay);
  const refreshWeather = useWeatherStore((s) => s.refreshWeather);

  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [transactions, setTransactions] = useState<FinanceTransaction[]>([]);
  const [cards, setCards] = useState<FinanceCard[]>([]);
  const [goals, setGoals] = useState<FinanceGoal[]>([]);
  const [plans, setPlans] = useState<WorkoutPlanWithExercises[]>([]);
  const [logs, setLogs] = useState<WorkoutLogEntry[]>([]);
  const [notes, setNotes] = useState<QuickNoteItem[]>([]);

  const [miniMonth, setMiniMonth] = useState(() => startOfLocalDay(new Date()));
  const [pulseTab, setPulseTab] = useState<"finance" | "inbox">("finance");

  // Modal/gaveta inline de Ação Rápida (+ Tarefa, + Gasto, + Compromisso, + Nota)
  const [quickAction, setQuickAction] = useState<QuickActionKind>(null);
  const [quickTitle, setQuickTitle] = useState("");
  const [quickAmount, setQuickAmount] = useState("");
  const [quickCategory, setQuickCategory] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [quickTime, setQuickTime] = useState("10:00");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickFeedback, setQuickFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(
    null
  );

  const loadBentoData = useCallback(async () => {
    const [evList, txList, cardList, goalList, planList, logList, noteList] = await Promise.all([
      listAgendaEvents().catch(() => []),
      listFinanceTransactions().catch(() => []),
      listFinanceCards().catch(() => []),
      listFinanceGoals().catch(() => []),
      listWorkoutPlans().catch(() => []),
      listWorkoutLogs().catch(() => []),
      listQuickNotes().catch(() => []),
    ]);
    setEvents(evList);
    setTransactions(txList);
    setCards(cardList);
    setGoals(goalList);
    setPlans(planList);
    setLogs(logList);
    setNotes(noteList);
  }, []);

  useEffect(() => {
    void loadBentoData();
    void refreshWeather();
  }, [loadBentoData, refreshWeather]);

  const now = new Date();
  const today = startOfLocalDay(now);
  const todayKey = toDateKey(today);
  const currentMonthKey = getMonthKey(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const firstName = userName?.trim().split(/\s+/)[0] ?? null;

  const formattedDateUpper = now
    .toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
    })
    .toUpperCase();

  // Métricas de Agenda & Tarefas
  const todayOccurrences = useMemo(
    () => expandEventsForRange(events, today, today),
    [events, todayKey]
  );

  const taskStats = useMemo(() => {
    const tasks = events.filter((e) => e.isTask);
    const overdue: AgendaEvent[] = [];
    const dueToday: AgendaEvent[] = [];
    const upcoming: AgendaEvent[] = [];
    const done: AgendaEvent[] = [];

    for (const t of tasks) {
      if (t.completed) {
        done.push(t);
        continue;
      }
      const key = toDateKey(new Date(t.startAt));
      if (key < todayKey) overdue.push(t);
      else if (key === todayKey) dueToday.push(t);
      else upcoming.push(t);
    }

    const prioritized = [...overdue, ...dueToday, ...upcoming].slice(0, 4);
    return { overdue, dueToday, upcoming, done, prioritized };
  }, [events, todayKey]);

  // Métricas Financeiras (mês atual + 6 meses mini-sparkline + próximo A pagar)
  const cashflow = useMemo(
    () => calculateCashflowSummary(transactions, currentMonthKey),
    [transactions, currentMonthKey]
  );

  const sixMonthBars = useMemo(() => {
    const months: Array<{ key: string; label: string; income: number; expense: number }> = [];
    for (let i = -5; i <= 0; i += 1) {
      const mKey = shiftMonthKey(currentMonthKey, i);
      const sum = calculateCashflowSummary(transactions, mKey);
      months.push({
        key: mKey,
        label: formatMonthShort(mKey).split("/")[0],
        income: sum.income,
        expense: sum.expense,
      });
    }
    const maxVal = Math.max(
      1,
      ...months.map((m) => Math.max(m.income, m.expense))
    );
    return { months, maxVal };
  }, [transactions, currentMonthKey]);

  const nextPendingBill = useMemo(
    () =>
      cashflow.monthlyTransactions.find((t) => t.kind === "expense" && t.status === "pending") ??
      null,
    [cashflow.monthlyTransactions]
  );

  const cardsInvoiceTotal = useMemo(
    () =>
      cards.reduce(
        (sum, c) =>
          sum + calculateCardInvoiceSummary(c, transactions, currentMonthKey).currentInvoiceTotal,
        0
      ),
    [cards, transactions, currentMonthKey]
  );

  // Métricas de Treinos
  const workoutStats = useMemo(() => {
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    const recentLogs = logs.filter((l) => Date.parse(l.performedAt) >= thirtyDaysAgo);
    const totalKm = recentLogs.reduce((s, l) => s + (l.distanceKm ?? 0), 0);
    const lastLog = logs[0] ?? null;
    const suggestedPlan =
      plans.length > 0
        ? (lastLog?.planId ? plans.find((p) => p.id !== lastLog.planId) : plans[0]) ?? plans[0]
        : null;
    return {
      recentCount: recentLogs.length,
      totalKm: Number(totalKm.toFixed(1)),
      lastLog,
      suggestedPlan,
    };
  }, [logs, plans]);

  // Mini-calendário do mês selecionado
  const miniCalendarDays = useMemo(() => {
    const dates = getMonthGridDates(miniMonth);
    const occs = expandEventsForRange(events, dates[0], dates[dates.length - 1]);
    const dayHasEvent = new Set(occs.map((o) => o.dateKey));
    const dayHasTask = new Set(occs.filter((o) => o.event.isTask).map((o) => o.dateKey));
    return { dates, dayHasEvent, dayHasTask };
  }, [miniMonth, events]);

  const unreadWaMessages = useMemo(
    () => waChats.reduce((s, c) => s + (c.unreadCount || 0), 0),
    [waChats]
  );
  const unreadEmailCount = useMemo(
    () => emailMessages.filter((m) => !m.isRead).length,
    [emailMessages]
  );

  const openQuickAction = (kind: QuickActionKind) => {
    setQuickAction((cur) => (cur === kind ? null : kind));
    setQuickTitle("");
    setQuickAmount("");
    setQuickFeedback(null);
    soundEngine.play("tick", muted);
  };

  const handleSubmitQuickAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAction) return;
    setQuickBusy(true);
    setQuickFeedback(null);
    try {
      if (quickAction === "task" || quickAction === "event") {
        const saved = await saveAgendaEvent({
          title: quickTitle,
          description: "",
          category: "pessoal",
          startAt: combineDateAndTime(todayKey, quickTime || "10:00"),
          isTask: quickAction === "task",
          remindBeforeMin: 10,
          recurrence: "none",
        });
        await broadcastAgendaChanged();
        setQuickFeedback({
          kind: "ok",
          text: `${quickAction === "task" ? "Tarefa" : "Compromisso"} "${saved.title}" salvo na Agenda.`,
        });
      } else if (quickAction === "expense") {
        const numeric = Number.parseFloat(quickAmount.replace(",", "."));
        const saved = await saveFinanceTransaction({
          kind: "expense",
          category: quickCategory,
          description: quickTitle,
          amount: numeric,
          date: todayKey,
          status: "paid",
        });
        setQuickFeedback({
          kind: "ok",
          text: `Gasto "${saved.description}" (${formatBRL(saved.amount)}) registrado no Financeiro.`,
        });
      } else if (quickAction === "note") {
        await addQuickNote(quickTitle);
        setQuickFeedback({ kind: "ok", text: "Nota rápida salva no seu painel." });
      }

      setQuickTitle("");
      setQuickAmount("");
      setQuickAction(null);
      await loadBentoData();
      if (onDataChanged) await onDataChanged();
      soundEngine.play("success", muted);
    } catch (err) {
      setQuickFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Não foi possível salvar a ação rápida.",
      });
    } finally {
      setQuickBusy(false);
    }
  };

  const handleToggleTaskQuick = async (task: AgendaEvent) => {
    try {
      await toggleAgendaTaskCompleted(task.id, !task.completed);
      await broadcastAgendaChanged();
      await loadBentoData();
      if (onDataChanged) await onDataChanged();
      soundEngine.play(task.completed ? "tick" : "success", muted);
    } catch (err) {
      setQuickFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Erro ao atualizar tarefa.",
      });
    }
  };

  const handleTogglePinNote = async (id: string) => {
    const next = await togglePinQuickNote(id);
    setNotes(next);
    soundEngine.play("tick", muted);
  };

  const handleDeleteNote = async (id: string) => {
    const next = await deleteQuickNote(id);
    setNotes(next);
    soundEngine.play("close", muted);
  };

  const financeNegative = cashflow.balance < 0;

  return (
    <div className="flex flex-col gap-5" data-testid="inicio-bento-dashboard">
      {/* HERO BANNER EDITORIAL COM ARTE ANIMADA RIO DE JANEIRO (DIA / NOITE VIA OPEN-METEO) */}
      <section
        data-testid="inicio-hero-banner"
        className="relative flex min-h-[416px] flex-col justify-between overflow-hidden rounded-3xl bg-[#16161F] px-8 py-7 ring-1 ring-white/[0.08] shadow-[0_22px_50px_-24px_rgba(0,0,0,0.75)]"
      >
        <RioHeroBackdrop isDay={weatherIsDay} />

        {/* Topo esquerdo: Saudação, Clima/Sol, Resumo e Pílulas de Ação Rápida */}
        <div className="relative z-10 flex max-w-2xl flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-amber-200/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
                Sexta-Feira · Início · {formattedDateUpper}
              </p>
              <button
                type="button"
                data-testid="inicio-weather-pill"
                onClick={() => onNavigate("configuracoes")}
                title="Clique para ajustar sua localização exata nas Configurações"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-0.5 text-[10.5px] font-medium text-white/95 backdrop-blur-md ring-1 ring-white/15 transition-colors hover:bg-black/50"
              >
                {weatherIsDay ? (
                  <Sun className="h-3 w-3 text-amber-300" />
                ) : (
                  <Moon className="h-3 w-3 text-sky-200" />
                )}
                {weatherSnapshot ? (
                  <span className="tabular-nums">
                    {weatherSnapshot.cityLabel} · {weatherSnapshot.temperature}°C ·{" "}
                    {weatherSnapshot.condition}
                    {weatherIsDay && weatherSnapshot.sunset
                      ? ` · Pôr ${weatherSnapshot.sunset}`
                      : !weatherIsDay && weatherSnapshot.sunrise
                        ? ` · Nascer ${weatherSnapshot.sunrise}`
                        : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-2.5 w-2.5 text-amber-300" />
                    <span>{weatherIsDay ? "Dia" : "Noite"} · Definir local</span>
                  </span>
                )}
              </button>
            </div>
            <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.035em] text-[#FFFFFF] drop-shadow-[0_2px_8px_rgba(0,0,0,0.45)]">
              {greeting}
              {firstName ? (
                <>
                  , <span className="italic text-violet-200">{firstName}!</span>
                </>
              ) : (
                "!"
              )}
            </h1>
            <p className="max-w-xl text-[12px] font-medium uppercase leading-relaxed tracking-[0.04em] text-[#E1E1F0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.55)]">
              Você tem{" "}
              <strong className="text-white">
                {taskStats.dueToday.length + taskStats.overdue.length}{" "}
                {taskStats.dueToday.length + taskStats.overdue.length === 1
                  ? "tarefa pendente"
                  : "tarefas pendentes"}
              </strong>
              , <strong className="text-white">{todayOccurrences.length} na agenda hoje</strong>
              , <strong className="text-white">{plans.length} fichas de treino</strong>
              {cashflow.pendingExpense > 0 ? (
                <>
                  {" "}
                  e{" "}
                  <strong className="text-rose-200">
                    {formatBRL(cashflow.pendingExpense)} a pagar
                  </strong>{" "}
                  este mês.
                </>
              ) : (
                <> e finanças em dia.</>
              )}
            </p>

            {/* 4 Pílulas de Ação Rápida estilo ref-14 */}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {(
                [
                  { id: "task" as const, label: "+ Tarefa" },
                  { id: "expense" as const, label: "+ Gasto" },
                  { id: "event" as const, label: "+ Compromisso" },
                  { id: "note" as const, label: "+ Nota" },
                ] as const
              ).map((pill) => {
                const active = quickAction === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => openQuickAction(pill.id)}
                    className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium backdrop-blur-md transition-all ${
                      active
                        ? "bg-violet-500/40 text-white ring-1 ring-violet-300/70"
                        : "bg-black/32 text-[#F2F2FA] ring-1 ring-white/15 hover:bg-black/48 hover:text-white"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

        {/* Parte baixa do card: Mascote Sexta-Feira 2.5D + Botões Customizar e Ajustar sistema */}
        <div className="relative z-10 mt-auto flex flex-wrap items-end justify-end gap-4 pt-6">
          <div className="flex flex-col items-end gap-2.5">
            <div className="flex items-center gap-3 pr-1">
              <MascotRenderer state="idle" size={82} interactive trackPointer />
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <LiquidGlassButton
                variant="accent"
                onClick={onOpenCustomizer}
                className="inline-flex h-9 items-center gap-2 rounded-full px-4 text-[12.5px] font-medium"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Customizar Sexta-Feira</span>
              </LiquidGlassButton>

              <LiquidGlassButton
                variant="clear"
                onClick={() => onNavigate("configuracoes")}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-medium"
              >
                <span>Ajustar sistema</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </LiquidGlassButton>
            </div>
          </div>
        </div>

        {/* Barra inline de criação rápida (+ Tarefa / + Gasto / + Compromisso / + Nota) */}
        {quickAction && (
          <form
            onSubmit={(e) => void handleSubmitQuickAction(e)}
            data-testid="inicio-quick-action-form"
            className="relative z-10 mt-4 flex flex-wrap items-center gap-2.5 rounded-2xl bg-[#1E1E2A] p-3.5"
          >
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={
                quickAction === "task"
                  ? "Título da tarefa rápida..."
                  : quickAction === "expense"
                    ? "Descrição do gasto (ex.: Café, Almoço)..."
                    : quickAction === "event"
                      ? "Nome do compromisso de hoje..."
                      : "Escreva uma nota ou ideia rápida..."
              }
              aria-label="Texto da ação rápida"
              className="min-w-[200px] flex-1 rounded-xl bg-[#272736] px-3.5 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#787892] outline-none focus:ring-2 focus:ring-violet-400/45"
            />

            {quickAction === "expense" && (
              <>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="Valor R$"
                  aria-label="Valor do gasto rápido"
                  className="tabular-nums w-28 rounded-xl bg-[#272736] px-3 py-2 text-[12.5px] text-[#F4F4F8] placeholder-[#787892] outline-none"
                />
                <select
                  aria-label="Categoria do gasto rápido"
                  value={quickCategory}
                  onChange={(e) => setQuickCategory(e.target.value)}
                  className="rounded-xl bg-[#272736] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </>
            )}

            {(quickAction === "task" || quickAction === "event") && (
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                aria-label="Horário da ação rápida"
                className="tabular-nums rounded-xl bg-[#272736] px-3 py-2 text-[12px] text-[#F4F4F8] outline-none"
              />
            )}

            <LiquidGlassButton
              type="submit"
              variant="accent"
              disabled={quickBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Salvar</span>
            </LiquidGlassButton>

            <button
              type="button"
              onClick={() => setQuickAction(null)}
              aria-label="Fechar ação rápida"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#8E8EA6] hover:bg-white/[0.08] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </form>
        )}

        {quickFeedback && (
          <div
            role="status"
            className={`relative z-10 mt-3 rounded-2xl px-3.5 py-2 text-[12px] ${
              quickFeedback.kind === "ok"
                ? "bg-emerald-500/14 text-emerald-200"
                : "bg-rose-500/14 text-rose-200"
            }`}
          >
            {quickFeedback.text}
          </div>
        )}
      </section>

      {/* LINHA 1 DO BENTO GRID: Financeiro (5) + Treinos (4) + Mini-Calendário (3) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card Expressivo: Financeiro */}
        <button
          type="button"
          onClick={() => onNavigate("financeiro")}
          className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl p-6 text-left transition-transform duration-200 hover:scale-[1.008] active:scale-[0.995] lg:col-span-5"
          style={{
            background: financeNegative
              ? "linear-gradient(145deg, #5C1A24 0%, #3A131C 58%, #211018 100%)"
              : "linear-gradient(145deg, #2D1B5E 0%, #1C173A 55%, #141422 100%)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[18px] font-semibold tracking-[-0.025em] text-white">
                Financeiro
              </span>
              <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-white/60">
                {formatMonthTitle(currentMonthKey)}
              </p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/80 transition-colors group-hover:bg-white/20">
              <ArrowUpRight className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-5 grid grid-cols-12 items-end gap-3">
            <div className="col-span-6">
              <p className="tabular-nums text-[28px] font-semibold leading-none tracking-[-0.03em] text-white">
                {formatBRL(cashflow.balance)}
              </p>
              <p className="mt-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-white/55">
                Saldo do mês
              </p>

              <div className="mt-4 flex items-center gap-4">
                <div>
                  <p className="tabular-nums text-[12px] font-semibold text-emerald-200">
                    {formatBRL(cashflow.income)}
                  </p>
                  <p className="text-[9.5px] uppercase tracking-[0.06em] text-white/50">
                    Entradas
                  </p>
                </div>
                <div>
                  <p className="tabular-nums text-[12px] font-semibold text-rose-200">
                    {formatBRL(cashflow.expense)}
                  </p>
                  <p className="text-[9.5px] uppercase tracking-[0.06em] text-white/50">Saídas</p>
                </div>
              </div>
            </div>

            {/* Mini gráfico de barras dos últimos 6 meses */}
            <div className="col-span-6 flex h-24 items-end justify-between gap-1.5 px-1">
              {sixMonthBars.months.map((m) => {
                const incPct = Math.max(8, Math.round((m.income / sixMonthBars.maxVal) * 100));
                const expPct = Math.max(8, Math.round((m.expense / sixMonthBars.maxVal) * 100));
                return (
                  <div key={m.key} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-16 w-full items-end justify-center gap-0.5">
                      <div
                        className="w-1.5 rounded-t-full bg-emerald-300/85"
                        style={{ height: `${m.income > 0 ? incPct : 6}%` }}
                      />
                      <div
                        className="w-1.5 rounded-t-full bg-rose-300/80"
                        style={{ height: `${m.expense > 0 ? expPct : 6}%` }}
                      />
                    </div>
                    <span className="text-[9px] capitalize text-white/55">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-[11px] text-white/75">
            <span className="truncate">
              {nextPendingBill
                ? `A pagar: ${nextPendingBill.description} · ${formatBRL(nextPendingBill.amount)}`
                : cardsInvoiceTotal > 0
                  ? `Faturas no mês: ${formatBRL(cardsInvoiceTotal)}`
                  : `${counts.financeInvestments} ativo(s) · ${goals.length} meta(s)`}
            </span>
            <TrendingUp className="h-3.5 w-3.5 shrink-0 text-white/60" />
          </div>
        </button>

        {/* Card Expressivo: Treinos & Consistência (inspirado no card verde de ref-14) */}
        <button
          type="button"
          onClick={() => onNavigate("treinos")}
          className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl p-6 text-left transition-transform duration-200 hover:scale-[1.008] active:scale-[0.995] lg:col-span-4"
          style={{
            background: "linear-gradient(145deg, #123D2B 0%, #102B22 58%, #101A19 100%)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[18px] font-semibold tracking-[-0.025em] text-white">
                Treinos
              </span>
              <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-emerald-200/65">
                Últimos 30 dias
              </p>
            </div>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-emerald-200 transition-colors group-hover:bg-white/20">
              <Dumbbell className="h-4 w-4" />
            </span>
          </div>

          <div className="mt-4 flex items-baseline gap-2">
            <span className="tabular-nums text-[34px] font-semibold leading-none tracking-[-0.03em] text-white">
              {workoutStats.recentCount}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-200/75">
              {workoutStats.recentCount === 1 ? "sessão concluída" : "sessões concluídas"}
            </span>
          </div>

          {/* Mini curva sparkline orgânica */}
          <svg viewBox="0 0 220 42" className="my-2 h-10 w-full" aria-hidden="true">
            <path
              d="M2 34 C 35 32, 52 14, 78 24 C 104 34, 128 8, 155 18 C 178 26, 198 10, 218 12"
              fill="none"
              stroke="rgba(110, 231, 183, 0.75)"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <p className="tabular-nums text-[14px] font-semibold text-white">{plans.length}</p>
              <p className="text-[9px] uppercase tracking-[0.06em] text-emerald-200/60">Fichas</p>
            </div>
            <div>
              <p className="tabular-nums text-[14px] font-semibold text-white">{logs.length}</p>
              <p className="text-[9px] uppercase tracking-[0.06em] text-emerald-200/60">Total</p>
            </div>
            <div>
              <p className="tabular-nums text-[14px] font-semibold text-white">
                {workoutStats.totalKm} km
              </p>
              <p className="text-[9px] uppercase tracking-[0.06em] text-emerald-200/60">Corrida</p>
            </div>
          </div>

          <div className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-emerald-100/80">
            ★{" "}
            {workoutStats.suggestedPlan
              ? `Sugestão de hoje: ${workoutStats.suggestedPlan.name}`
              : "Crie sua primeira ficha de academia ou corrida"}
          </div>
        </button>

        {/* Card Mini-Calendário Lateral em folha física de papel (mesmo design da Agenda) */}
        <section className="lg:col-span-3">
          <PaperCalendarSheet
            compact
            testId="inicio-paper-mini-calendar"
            headerTitle={`${miniMonth
              .toLocaleDateString("pt-BR", { month: "short" })
              .replace(".", "")
              .toUpperCase()} · ${miniMonth.getFullYear()}`}
            headerRight={
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Mês anterior no mini-calendário"
                  onClick={() =>
                    setMiniMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                  }
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/15 text-white/90 transition-colors hover:bg-black/30 hover:text-white"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Próximo mês no mini-calendário"
                  onClick={() =>
                    setMiniMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                  }
                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/15 text-white/90 transition-colors hover:bg-black/30 hover:text-white"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            }
          >
            <div>
              <div className="grid grid-cols-7 gap-1 border-b border-[#E4DFD6] pb-1.5 text-center text-[9.5px] font-bold uppercase tracking-[0.08em]">
                {MINI_WEEKDAYS.map((d, i) => (
                  <span
                    key={`${d}-${i}`}
                    className={i === 0 || i === 6 ? "text-[#C61D1D]" : "text-[#5E5B6B]"}
                  >
                    {d}
                  </span>
                ))}
              </div>

              <div className="mt-1.5 grid grid-cols-7 gap-1">
                {miniCalendarDays.dates.slice(0, 35).map((date) => {
                  const key = toDateKey(date);
                  const inMonth = date.getMonth() === miniMonth.getMonth();
                  const isToday = key === todayKey;
                  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                  const hasEv = miniCalendarDays.dayHasEvent.has(key);
                  const holiday = getBrazilianSpecialDate(date);
                  const isHoliday = holiday?.kind === "holiday";

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onNavigate("agenda")}
                      title={holiday ? `${date.getDate()} · ${holiday.label}` : undefined}
                      style={{ fontFamily: 'Georgia, "Times New Roman", Cambria, serif' }}
                      className={`relative flex h-7 w-full cursor-pointer flex-col items-center justify-center rounded-lg text-[11.5px] font-bold transition-colors ${
                        isToday
                          ? "bg-[#DC2626] text-white shadow-sm"
                          : isHoliday && inMonth
                            ? "border border-rose-300/70 bg-[#FDF1EE] text-[#C61D1D] hover:bg-[#FCE6E1]"
                            : inMonth
                              ? isWeekend
                                ? "text-[#C61D1D] hover:bg-[#EAE2D3]/70"
                                : "text-[#17171F] hover:bg-[#EAE2D3]/70"
                              : "text-[#ABA497]/75 hover:bg-[#EAE2D3]/40"
                      }`}
                    >
                      <span className="tabular-nums leading-none">{date.getDate()}</span>
                      {(hasEv || holiday) && !isToday && (
                        <span
                          className={`mt-0.5 h-1 w-1 rounded-full ${
                            holiday ? "bg-[#DC2626]" : "bg-violet-600"
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate("agenda")}
              className="mt-2.5 flex w-full cursor-pointer items-center justify-between rounded-xl border border-[#DFD6C7] bg-[#F4EEE2]/90 px-3 py-1.5 text-[11.5px] text-[#4C4959] transition-colors hover:border-[#C7BCAE] hover:bg-[#ECE4D4]"
            >
              <span>
                <strong className="font-semibold text-[#17171F]">Hoje</strong> ·{" "}
                {todayOccurrences.length} {todayOccurrences.length === 1 ? "item" : "itens"}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#C61D1D]" />
            </button>
          </PaperCalendarSheet>
        </section>
      </section>

      {/* LINHA 2 DO BENTO GRID: Tarefas (5) + Metas/Pulso Vivo (4) + Notas Rápidas (3) */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Card Tarefas com 4 contadores (estilo ref-14) */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <CalendarIcon className="h-4 w-4 text-amber-300" />
              <span>Tarefas</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("agenda")}
              className="cursor-pointer rounded-full bg-[#222230] px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#C8C8DC] hover:bg-[#2B2B3D] hover:text-white"
            >
              Ver todas
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Atrasadas", count: taskStats.overdue.length, dot: "bg-rose-400" },
              { label: "Hoje", count: taskStats.dueToday.length, dot: "bg-amber-400" },
              { label: "Pendentes", count: taskStats.upcoming.length, dot: "bg-violet-400" },
              { label: "Feitas", count: taskStats.done.length, dot: "bg-emerald-400" },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl bg-[#1C1C26] px-2.5 py-2.5">
                <p className="tabular-nums text-[20px] font-semibold leading-none text-[#F4F4F8]">
                  {item.count}
                </p>
                <p className="mt-1.5 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.05em] text-[#8E8EA6]">
                  <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                  <span className="truncate">{item.label}</span>
                </p>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            {taskStats.prioritized.map((task) => {
              const isOverdue = toDateKey(new Date(task.startAt)) < todayKey;
              return (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#1C1C26] px-3.5 py-2.5 transition-colors hover:bg-[#222230]"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleTaskQuick(task)}
                    aria-label={`Concluir tarefa ${task.title}`}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[#84849C]" />
                    )}
                    <span className="truncate text-[12.5px] font-medium text-[#ECECF6]">
                      {task.title}
                    </span>
                  </button>
                  {isOverdue && (
                    <span className="shrink-0 rounded-full bg-rose-500/16 px-2 py-0.5 text-[9.5px] font-semibold uppercase text-rose-300">
                      Atrasada
                    </span>
                  )}
                </div>
              );
            })}

            {taskStats.prioritized.length === 0 && (
              <p className="rounded-2xl bg-[#1A1A24] py-6 text-center text-[12px] text-[#84849C]">
                Nenhuma tarefa pendente. Use <strong>+ Tarefa</strong> acima para começar!
              </p>
            )}
          </div>
        </section>

        {/* Card Metas & Pulso Vivo (Metas/Cartões + WhatsApp/E-mail/Spotify) */}
        <section className="flex flex-col gap-4 rounded-3xl bg-[#15151E] p-6 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[16px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <Sparkles className="h-4 w-4 text-violet-300" />
              <span>Pulso Vivo</span>
            </h3>

            <div className="inline-flex rounded-full bg-[#1E1E29] p-0.5">
              <button
                type="button"
                onClick={() => setPulseTab("finance")}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  pulseTab === "finance"
                    ? "bg-violet-500/26 text-violet-100"
                    : "text-[#8E8EA6] hover:text-white"
                }`}
              >
                Metas & Cartões
              </button>
              <button
                type="button"
                onClick={() => setPulseTab("inbox")}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  pulseTab === "inbox"
                    ? "bg-violet-500/26 text-violet-100"
                    : "text-[#8E8EA6] hover:text-white"
                }`}
              >
                Inbox & Som
              </button>
            </div>
          </div>

          {pulseTab === "finance" ? (
            <div className="flex flex-col gap-2.5">
              {goals.slice(0, 2).map((g) => {
                const { pct } = calculateGoalProgress(g);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onNavigate("financeiro")}
                    className="flex cursor-pointer flex-col gap-2 rounded-2xl bg-[#1C1C26] p-3.5 text-left transition-colors hover:bg-[#232331]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] font-semibold text-[#F4F4F8]">
                        <Target className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                        <span className="truncate">{g.title}</span>
                      </span>
                      <span className="tabular-nums text-[11px] font-semibold text-violet-200">
                        {Math.round(pct)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="tabular-nums text-[10.5px] text-[#8E8EA6]">
                      {formatBRL(g.currentAmount)} de {formatBRL(g.targetAmount)}
                    </p>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onNavigate("financeiro")}
                className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#1C1C26] px-3.5 py-3 text-left transition-colors hover:bg-[#232331]"
              >
                <span className="flex items-center gap-2 text-[12px] font-medium text-[#D8D8E8]">
                  <CreditCard className="h-4 w-4 text-sky-300" />
                  <span>
                    {cards.length} {cards.length === 1 ? "cartão ativo" : "cartões ativos"}
                  </span>
                </span>
                <span className="tabular-nums text-[12.5px] font-semibold text-[#F4F4F8]">
                  {formatBRL(cardsInvoiceTotal)}
                </span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => onNavigate("whatsapp")}
                className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#1C1C26] px-3.5 py-3 text-left hover:bg-[#232331]"
              >
                <span className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#ECECF6]">
                  <MessageCircle className="h-4 w-4 text-[#25D366]" />
                  <span>WhatsApp</span>
                </span>
                <span className="tabular-nums rounded-full bg-[#25D366]/16 px-2.5 py-0.5 text-[11px] font-semibold text-[#6EE7A0]">
                  {unreadWaMessages > 0 ? `${unreadWaMessages} não lidas` : "Em dia"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("email")}
                className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#1C1C26] px-3.5 py-3 text-left hover:bg-[#232331]"
              >
                <span className="flex items-center gap-2.5 text-[12.5px] font-medium text-[#ECECF6]">
                  <Mail className="h-4 w-4 text-sky-300" />
                  <span>E-mail</span>
                </span>
                <span className="tabular-nums rounded-full bg-sky-500/16 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200">
                  {unreadEmailCount > 0 ? `${unreadEmailCount} não lidos` : "Em dia"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("spotify")}
                className="flex cursor-pointer items-center justify-between rounded-2xl bg-[#1C1C26] px-3.5 py-3 text-left hover:bg-[#232331]"
              >
                <span className="flex min-w-0 items-center gap-2.5 text-[12.5px] font-medium text-[#ECECF6]">
                  <Music2 className="h-4 w-4 shrink-0 text-[#1DB954]" />
                  <span className="truncate">
                    {spotifyTrack?.available
                      ? `${spotifyTrack.title} · ${spotifyTrack.artist}`
                      : "Spotify em repouso"}
                  </span>
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#8E8EA6]" />
              </button>
            </div>
          )}
        </section>

        {/* Card Notas Rápidas / Segundo Cérebro (inspirado em ref-14) */}
        <section className="flex flex-col gap-3.5 rounded-3xl bg-[#15151E] p-6 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-[15.5px] font-semibold tracking-[-0.02em] text-[#F4F4F8]">
              <BookMarked className="h-4 w-4 text-violet-300" />
              <span>Notas Rápidas</span>
            </h3>
            <button
              type="button"
              onClick={() => openQuickAction("note")}
              aria-label="Adicionar nota rápida"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#222230] text-[#D8D8E8] hover:bg-violet-500/24 hover:text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-[#1C1C26] px-3 py-2">
              <p className="tabular-nums text-[18px] font-semibold leading-none text-[#F4F4F8]">
                {notes.length}
              </p>
              <p className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#8E8EA6]">
                Guardadas
              </p>
            </div>
            <div className="rounded-2xl bg-[#1C1C26] px-3 py-2">
              <p className="tabular-nums text-[18px] font-semibold leading-none text-[#F4F4F8]">
                {notes.filter((n) => n.pinned).length}
              </p>
              <p className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.06em] text-[#8E8EA6]">
                Fixadas
              </p>
            </div>
          </div>

          <div className="flex max-h-[155px] flex-col gap-1.5 overflow-y-auto pr-0.5">
            {notes.slice(0, 5).map((note) => (
              <div
                key={note.id}
                className="flex items-start justify-between gap-2 rounded-xl bg-[#1C1C26] px-3 py-2 text-[11.5px]"
              >
                <span className="line-clamp-2 min-w-0 flex-1 text-[#DCDCEB]">{note.text}</span>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleTogglePinNote(note.id)}
                    aria-label={note.pinned ? "Desafixar nota" : "Fixar nota"}
                    className={`cursor-pointer p-0.5 ${
                      note.pinned ? "text-amber-300" : "text-[#6E6E86] hover:text-white"
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteNote(note.id)}
                    aria-label="Excluir nota"
                    className="cursor-pointer p-0.5 text-[#6E6E86] hover:text-rose-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}

            {notes.length === 0 && (
              <p className="rounded-xl bg-[#1A1A24] py-4 text-center text-[11.5px] text-[#808098]">
                Capture ideias rápidas clicando em <strong>+ Nota</strong>.
              </p>
            )}
          </div>
        </section>
      </section>

      {/* Barra de status 24/7 */}
      <section className="grid grid-cols-1 gap-3 rounded-3xl bg-[#15151E] p-4 sm:grid-cols-2 lg:grid-cols-4">
        <BentoStatusItem
          icon={Database}
          label="Banco SQLite"
          value={counts.engine === "sqlite" ? "Conectado (21 tabelas · DPAPI)" : "Modo Preview"}
          ok={counts.engine === "sqlite"}
        />
        <BentoStatusItem
          icon={Power}
          label="Iniciar com Windows"
          value={autostartEnabled ? "Ativado" : "Desativado"}
          ok={autostartEnabled}
        />
        <BentoStatusItem
          icon={assistantMode === "cloud-ai" ? Sparkles : Cpu}
          label="Modo Inteligência"
          value={assistantMode === "cloud-ai" ? "IA na Nuvem" : "Sem IA (Alexa)"}
          ok
        />
        <BentoStatusItem icon={Keyboard} label="Atalho Global" value="Ctrl + Shift + Espaço" ok />
      </section>
    </div>
  );
}

function BentoStatusItem({
  icon: Icon,
  label,
  value,
  ok,
}: {
  icon: typeof Database;
  label: string;
  value: string;
  ok: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl px-2.5 py-1.5">
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
          ok ? "bg-violet-500/15 text-violet-300" : "bg-white/[0.05] text-[#808098]"
        }`}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#7B7B93]">{label}</p>
        <p className="truncate text-[12.5px] font-medium text-[#E4E4F0]">{value}</p>
      </div>
    </div>
  );
}
