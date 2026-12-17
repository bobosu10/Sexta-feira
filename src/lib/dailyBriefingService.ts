import { listAgendaEvents } from "@/lib/agendaDb";
import { expandEventsForRange, formatTimeHHMM, startOfLocalDay } from "@/lib/agendaUtils";
import { fetchOpenMeteoWeather } from "@/lib/ai/localTools";
import { getEmailInboxSummary } from "@/lib/email/emailService";
import {
  listFinanceGoals,
  listFinanceInvestments,
  listFinanceTransactions,
} from "@/lib/financeDb";
import {
  calculateCashflowSummary,
  calculatePortfolioSummary,
  formatBRL,
  getMonthKey,
} from "@/lib/financeUtils";
import { listWorkoutLogs, listWorkoutPlans } from "@/lib/workoutsDb";
import { formatShortDate } from "@/lib/workoutUtils";
import { useAuthStore } from "@/stores/authStore";
import { useWhatsAppStore } from "@/stores/whatsappStore";

export const MORNING_BRIEFING_SETTING_KEY = "morning_briefing_enabled";

export interface DailyBriefingAgendaItem {
  id: string;
  title: string;
  time: string;
  isTask: boolean;
  completed: boolean;
  color: string;
}

export interface DailyBriefingSnapshot {
  generatedAtIso: string;
  greeting: string;
  periodLabel: string;
  dateLabel: string;
  weather: {
    available: boolean;
    cityLabel: string;
    temperature: number | null;
    condition: string | null;
    minToday: number | null;
    maxToday: number | null;
    rainChance: number | null;
    fallbackText: string | null;
  };
  agenda: {
    totalToday: number;
    pendingTasksToday: number;
    nextItems: DailyBriefingAgendaItem[];
  };
  workouts: {
    totalPlans: number;
    totalLogs: number;
    suggestedPlanName: string | null;
    lastSessionTitle: string | null;
    lastSessionDate: string | null;
  };
  finance: {
    monthBalance: number;
    monthIncome: number;
    monthExpense: number;
    portfolioValue: number;
    activeGoalsCount: number;
  };
  whatsapp: {
    unreadChatsCount: number;
    unreadMessagesCount: number;
    previewSenders: string[];
  };
  /** Encaixe modular pronto para a Etapa 19 (Conexão com E-mail: Gmail, Outlook & IMAP) */
  email: {
    connected: boolean;
    unreadCount: number;
    prioritySubjects: string[];
  };
  spokenText: string;
}

export function getTimeGreeting(now = new Date()): {
  greeting: string;
  periodLabel: string;
  promptQuestion: string;
} {
  const hour = now.getHours();
  if (hour < 12) {
    return {
      greeting: "Bom dia",
      periodLabel: "Comece o dia bem informado",
      promptQuestion: "Bom dia! Quer um resumo de informações para começar o dia?",
    };
  }
  if (hour < 18) {
    return {
      greeting: "Boa tarde",
      periodLabel: "Panorama do seu dia",
      promptQuestion: "Boa tarde! Quer um resumo de informações para começar o restante do dia?",
    };
  }
  return {
    greeting: "Boa noite",
    periodLabel: "Panorama do seu dia",
    promptQuestion: "Boa noite! Quer um resumo das suas informações de hoje?",
  };
}

function buildSpokenBriefing(snapshot: Omit<DailyBriefingSnapshot, "spokenText">): string {
  const parts: string[] = [`${snapshot.greeting}! Aqui está o seu resumo de ${snapshot.dateLabel}.`];

  if (snapshot.weather.available && snapshot.weather.temperature !== null) {
    const rainNote =
      snapshot.weather.rainChance !== null && snapshot.weather.rainChance >= 35
        ? ` com ${snapshot.weather.rainChance}% de chance de chuva`
        : "";
    parts.push(
      `Em ${snapshot.weather.cityLabel}, faz ${snapshot.weather.temperature} graus, ${snapshot.weather.condition?.toLowerCase() ?? "tempo estável"}${rainNote}.`
    );
  }

  if (snapshot.agenda.totalToday === 0) {
    parts.push("Sua agenda está livre hoje.");
  } else {
    const first = snapshot.agenda.nextItems[0];
    parts.push(
      `Você tem ${snapshot.agenda.totalToday} ${snapshot.agenda.totalToday === 1 ? "item" : "itens"} na agenda hoje${
        first ? `, começando por ${first.title} às ${first.time}` : ""
      }.`
    );
  }

  if (snapshot.workouts.suggestedPlanName) {
    parts.push(`Para treinar, sua ficha sugerida é ${snapshot.workouts.suggestedPlanName}.`);
  }

  parts.push(
    `No financeiro, o saldo do mês está em ${formatBRL(snapshot.finance.monthBalance)} e a carteira soma ${formatBRL(snapshot.finance.portfolioValue)}.`
  );

  if (snapshot.whatsapp.unreadMessagesCount > 0) {
    parts.push(
      `No WhatsApp, há ${snapshot.whatsapp.unreadMessagesCount} ${
        snapshot.whatsapp.unreadMessagesCount === 1 ? "mensagem não lida" : "mensagens não lidas"
      } em ${snapshot.whatsapp.unreadChatsCount} ${
        snapshot.whatsapp.unreadChatsCount === 1 ? "conversa" : "conversas"
      }.`
    );
  }

  if (snapshot.email.connected && snapshot.email.unreadCount > 0) {
    parts.push(
      `No e-mail, existem ${snapshot.email.unreadCount} mensagens não lidas aguardando sua atenção.`
    );
  }

  return parts.join(" ");
}

export async function buildDailyBriefing(options?: {
  weatherCity?: string;
  includeWeather?: boolean;
  now?: Date;
}): Promise<DailyBriefingSnapshot> {
  const now = options?.now ?? new Date();
  const today = startOfLocalDay(now);
  const monthKey = getMonthKey(now);
  const city = options?.weatherCity?.trim() || "São Paulo";
  const includeWeather = options?.includeWeather ?? true;

  const { greeting, periodLabel } = getTimeGreeting(now);
  const authName = useAuthStore.getState().user?.name?.trim().split(/\s+/)[0] ?? null;
  const personalizedGreeting = authName ? `${greeting}, ${authName}` : greeting;
  const dateLabel = now.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  });

  const [events, plans, logs, transactions, investments, goals, emailSummary, weatherResult] =
    await Promise.all([
      listAgendaEvents().catch(() => []),
      listWorkoutPlans().catch(() => []),
      listWorkoutLogs().catch(() => []),
      listFinanceTransactions().catch(() => []),
      listFinanceInvestments().catch(() => []),
      listFinanceGoals().catch(() => []),
      getEmailInboxSummary().catch(() => ({
        connected: false,
        accountEmail: null,
        totalCount: 0,
        unreadCount: 0,
        importantUnreadCount: 0,
        prioritySubjects: [],
        recentUnread: [],
      })),
      includeWeather
        ? Promise.race([
            fetchOpenMeteoWeather(city).catch(() => null),
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4500)),
          ])
        : Promise.resolve(null),
    ]);

  const todayOccs = expandEventsForRange(events, today, today);
  const pendingTasksToday = todayOccs.filter((o) => o.event.isTask && !o.event.completed).length;

  const cashflow = calculateCashflowSummary(transactions, monthKey);
  const portfolio = calculatePortfolioSummary(investments);

  // Sugere a próxima ficha de treino (alternando em relação à última sessão registrada, se houver)
  const lastLog = logs[0] ?? null;
  let suggestedPlanName: string | null = null;
  if (plans.length > 0) {
    const nextDifferent = lastLog?.planId
      ? plans.find((p) => p.id !== lastLog.planId) ?? plans[0]
      : plans[0];
    suggestedPlanName = nextDifferent.name;
  }

  const waChats = useWhatsAppStore.getState().chats;
  const unreadChats = waChats.filter((c) => c.unreadCount > 0);
  const unreadMessagesCount = unreadChats.reduce((sum, c) => sum + c.unreadCount, 0);

  const baseSnapshot: Omit<DailyBriefingSnapshot, "spokenText"> = {
    generatedAtIso: now.toISOString(),
    greeting: personalizedGreeting,
    periodLabel,
    dateLabel,
    weather: weatherResult
      ? {
          available: true,
          cityLabel: weatherResult.cityLabel,
          temperature: weatherResult.temperature,
          condition: weatherResult.condition,
          minToday: weatherResult.minToday,
          maxToday: weatherResult.maxToday,
          rainChance: weatherResult.rainChance,
          fallbackText: null,
        }
      : {
          available: false,
          cityLabel: city,
          temperature: null,
          condition: null,
          minToday: null,
          maxToday: null,
          rainChance: null,
          fallbackText: "Clima indisponível offline",
        },
    agenda: {
      totalToday: todayOccs.length,
      pendingTasksToday,
      nextItems: todayOccs.slice(0, 3).map((occ) => ({
        id: `${occ.event.id}_${occ.occurrenceKey}`,
        title: occ.event.title,
        time: formatTimeHHMM(occ.startDate),
        isTask: occ.event.isTask,
        completed: occ.event.completed,
        color: occ.event.color,
      })),
    },
    workouts: {
      totalPlans: plans.length,
      totalLogs: logs.length,
      suggestedPlanName,
      lastSessionTitle: lastLog?.title ?? null,
      lastSessionDate: lastLog ? formatShortDate(lastLog.performedAt) : null,
    },
    finance: {
      monthBalance: cashflow.balance,
      monthIncome: cashflow.income,
      monthExpense: cashflow.expense,
      portfolioValue: portfolio.totalValue,
      activeGoalsCount: goals.length,
    },
    whatsapp: {
      unreadChatsCount: unreadChats.length,
      unreadMessagesCount,
      previewSenders: unreadChats.slice(0, 3).map((c) => c.name),
    },
    email: {
      connected: emailSummary.connected,
      unreadCount: emailSummary.unreadCount,
      prioritySubjects: emailSummary.prioritySubjects,
    },
  };

  return {
    ...baseSnapshot,
    spokenText: buildSpokenBriefing(baseSnapshot),
  };
}
