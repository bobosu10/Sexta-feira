import { listAgendaEvents, saveAgendaEvent } from "@/lib/agendaDb";
import {
  combineDateAndTime,
  expandEventsForRange,
  formatTimeHHMM,
  startOfLocalDay,
  toDateKey,
  type AgendaCategory,
  type AgendaRecurrence,
} from "@/lib/agendaUtils";
import {
  getEmailInboxSummary,
  searchCachedEmails,
  sendEmailFromAccount,
} from "@/lib/email/emailService";
import {
  addGoalContribution,
  applyInvestmentContribution,
  listFinanceBankAccounts,
  listFinanceCards,
  listFinanceGoals,
  listFinanceInvestments,
  listFinanceTransactions,
  saveFinanceInvestment,
  saveFinanceTransaction,
} from "@/lib/financeDb";
import {
  calculateCardInvoiceSummary,
  calculateCashflowSummary,
  calculateGoalProgress,
  calculatePortfolioSummary,
  calculateSyncedBankBalance,
  formatBRL,
  getMonthKey,
  type AssetClass,
} from "@/lib/financeUtils";
import {
  controlHybridSpotify,
  getUnifiedSpotifyPlayback,
  likeCurrentSpotifyTrack,
  searchAndPlayOnSpotify,
  setSpotifyVolumeHybrid,
} from "@/lib/spotify/spotifyService";
import { broadcastAgendaChanged } from "@/lib/tauriBridge";
import { sendWhatsAppMessage } from "@/lib/whatsapp/whatsappService";
import { listWorkoutLogs, listWorkoutPlans, saveWorkoutPlan } from "@/lib/workoutsDb";
import {
  doesToolRequirePermission,
  formatToolPermissionPreview,
  useAiActivityStore,
} from "@/stores/aiActivityStore";
import { useWorkoutTimerStore } from "@/stores/workoutTimerStore";

export interface LocalToolDefinition {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, { type: string; description: string; enum?: string[] }>;
    required?: string[];
  };
}

export interface LocalToolResult {
  toolName: string;
  ok: boolean;
  summary: string;
  data?: unknown;
}

export const LOCAL_TOOL_DEFINITIONS: LocalToolDefinition[] = [
  {
    name: "get_daily_summary",
    description:
      "Consulta o resumo completo do dia do usuário: compromissos e tarefas de hoje na Agenda, saldo financeiro do mês, patrimônio investido e fichas/sessões de treino.",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "schedule_agenda_event",
    description: "Cria um novo compromisso, tarefa ou rotina recorrente na Agenda local.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "Título curto do compromisso ou tarefa." },
        date: { type: "string", description: "Data no formato YYYY-MM-DD (padrão: hoje)." },
        time: { type: "string", description: "Horário de início HH:mm (padrão: 09:00)." },
        category: {
          type: "string",
          description: "Categoria do item.",
          enum: ["pessoal", "trabalho", "saude", "estudos", "financas"],
        },
        is_task: { type: "boolean", description: "Se verdadeiro, cria como tarefa marcável." },
        recurrence: {
          type: "string",
          description: "Frequência de recorrência.",
          enum: ["none", "daily", "weekdays", "weekly", "monthly"],
        },
        remind_before_min: {
          type: "number",
          description: "Minutos de antecedência para alerta na Ilha (padrão: 10).",
        },
        description: { type: "string", description: "Notas opcionais." },
      },
      required: ["title"],
    },
  },
  {
    name: "register_finance_transaction",
    description: "Registra uma receita ou despesa no módulo Financeiro local.",
    parameters: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          description: "Tipo de movimentação: income (receita) ou expense (despesa).",
          enum: ["income", "expense"],
        },
        amount: { type: "number", description: "Valor em reais (positivo)." },
        description: { type: "string", description: "Descrição do lançamento." },
        category: { type: "string", description: "Categoria (ex.: Alimentação, Moradia, Salário)." },
        date: { type: "string", description: "Data YYYY-MM-DD (padrão: hoje)." },
      },
      required: ["kind", "amount", "description"],
    },
  },
  {
    name: "register_investment_contribution",
    description:
      "Adiciona um novo ativo ou aplica um aporte em ativo existente na carteira de investimentos (recalculando o preço médio).",
    parameters: {
      type: "object",
      properties: {
        symbol: { type: "string", description: "Código/ticker do ativo (ex.: PETR4, MXRF11, BTC)." },
        name: { type: "string", description: "Nome amigável do ativo." },
        asset_class: {
          type: "string",
          description: "Classe do ativo.",
          enum: ["renda_fixa", "acoes", "fiis", "etfs", "cripto"],
        },
        quantity: { type: "number", description: "Quantidade comprada." },
        price: { type: "number", description: "Preço unitário pago em reais." },
      },
      required: ["symbol", "quantity", "price"],
    },
  },
  {
    name: "get_finance_overview",
    description:
      "Consulta o panorama financeiro completo do usuário: saldo do mês, contas a pagar, cartões de crédito com fatura atual e limite livre, saldos bancários sincronizados, metas pessoais (progresso e quanto guardar por mês) e carteira de investimentos.",
    parameters: {
      type: "object",
      properties: {
        focus: {
          type: "string",
          description: "Foco opcional da consulta.",
          enum: ["all", "cards", "goals", "banks"],
        },
      },
    },
  },
  {
    name: "contribute_finance_goal",
    description:
      "Registra um aporte financeiro em uma meta pessoal existente (ex.: Reserva de Emergência, Viagem, Casa).",
    parameters: {
      type: "object",
      properties: {
        goal_title: { type: "string", description: "Nome ou trecho do nome da meta pessoal." },
        amount: { type: "number", description: "Valor do aporte em reais (positivo)." },
        note: { type: "string", description: "Observação opcional sobre o aporte." },
      },
      required: ["goal_title", "amount"],
    },
  },
  {
    name: "create_workout_plan",
    description: "Cria uma nova ficha de musculação ou corrida no módulo de Treinos.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "Nome da ficha (ex.: Treino A — Peito)." },
        type: {
          type: "string",
          description: "Modalidade do treino.",
          enum: ["gym", "running"],
        },
        notes: { type: "string", description: "Observações ou estrutura do treino." },
      },
      required: ["name", "type"],
    },
  },
  {
    name: "start_island_timer",
    description: "Inicia um timer regressivo de descanso ou cronômetro ao vivo na Ilha Dinâmica.",
    parameters: {
      type: "object",
      properties: {
        mode: {
          type: "string",
          description: "rest (regressivo) ou stopwatch (cronômetro).",
          enum: ["rest", "stopwatch"],
        },
        seconds: { type: "number", description: "Duração em segundos (para mode=rest)." },
        label: { type: "string", description: "Rótulo exibido na Ilha." },
      },
      required: ["mode"],
    },
  },
  {
    name: "get_weather",
    description: "Consulta o clima atual e previsão via Open-Meteo (gratuito, sem chave de API).",
    parameters: {
      type: "object",
      properties: {
        city: { type: "string", description: "Nome da cidade (ex.: São Paulo, Curitiba)." },
      },
    },
  },
  {
    name: "control_spotify",
    description:
      "Controla o Spotify: consultar música atual, tocar, pausar, pular para próxima ou voltar faixa (funciona sem login via Windows SMTC), além de buscar e tocar músicas/playlists, curtir faixa atual e ajustar volume via Spotify Web API.",
    parameters: {
      type: "object",
      properties: {
        action: {
          type: "string",
          description: "Ação a executar no Spotify.",
          enum: [
            "status",
            "play",
            "pause",
            "toggle",
            "next",
            "previous",
            "search_and_play",
            "set_volume",
            "like_current",
          ],
        },
        query: {
          type: "string",
          description: "Nome da música, artista ou playlist (para action=search_and_play).",
        },
        volume: {
          type: "number",
          description: "Volume de 0 a 100 (para action=set_volume).",
        },
      },
      required: ["action"],
    },
  },
  {
    name: "send_whatsapp_message",
    description:
      "Envia uma mensagem no WhatsApp para um contato salvo ou número (DDD + telefone) usando o modo configurado (App Desktop, Web ou Bridge API).",
    parameters: {
      type: "object",
      properties: {
        recipient: {
          type: "string",
          description: "Nome do contato salvo no WhatsApp ou telefone com DDD.",
        },
        message: {
          type: "string",
          description: "Texto da mensagem a ser enviada.",
        },
      },
      required: ["recipient", "message"],
    },
  },
  {
    name: "get_email_summary",
    description:
      "Consulta o resumo da caixa de entrada de E-mail conectada (total de não lidos, e-mails prioritários e assuntos recentes).",
    parameters: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "search_emails",
    description:
      "Busca e-mails sincronizados no cache local por remetente, assunto ou trecho da mensagem.",
    parameters: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Termo de busca (remetente, assunto ou palavra-chave).",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "send_email",
    description:
      "Envia um e-mail usando a conta conectada (Gmail, Outlook ou IMAP/SMTP). Exige aprovação do usuário.",
    parameters: {
      type: "object",
      properties: {
        to: { type: "string", description: "Endereço de e-mail do destinatário." },
        subject: { type: "string", description: "Assunto do e-mail." },
        body: { type: "string", description: "Texto da mensagem a enviar." },
      },
      required: ["to", "subject", "body"],
    },
  },
];

const WMO_WEATHER_DESCRIPTIONS: Record<number, string> = {
  0: "Céu limpo",
  1: "Predominantemente limpo",
  2: "Parcialmente nublado",
  3: "Nublado",
  45: "Neblina",
  48: "Nevoeiro",
  51: "Garoa leve",
  53: "Garoa moderada",
  55: "Garoa intensa",
  61: "Chuva fraca",
  63: "Chuva moderada",
  65: "Chuva forte",
  80: "Pancadas de chuva leves",
  81: "Pancadas de chuva moderadas",
  82: "Pancadas fortes",
  95: "Tempestade",
  96: "Tempestade com granizo",
  99: "Tempestade severa",
};

export async function fetchOpenMeteoWeather(city: string): Promise<{
  cityLabel: string;
  temperature: number;
  apparentTemperature: number;
  windSpeed: number;
  condition: string;
  maxToday: number | null;
  minToday: number | null;
  rainChance: number | null;
}> {
  const safeCity = city.trim() || "São Paulo";
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(safeCity)}&count=1&language=pt&format=json`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error("Não foi possível consultar o serviço de geolocalização Open-Meteo.");
  }
  const geoJson = (await geoRes.json()) as {
    results?: Array<{ name: string; admin1?: string; latitude: number; longitude: number }>;
  };
  const place = geoJson.results?.[0];
  if (!place) {
    throw new Error(`Cidade "${safeCity}" não encontrada no Open-Meteo.`);
  }

  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
    `&timezone=auto&forecast_days=2`;

  const weatherRes = await fetch(forecastUrl);
  if (!weatherRes.ok) {
    throw new Error("Não foi possível obter a previsão do tempo no Open-Meteo.");
  }
  const weatherJson = (await weatherRes.json()) as {
    current?: {
      temperature_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
    };
  };

  const curr = weatherJson.current;
  if (!curr) {
    throw new Error("Dados climáticos indisponíveis no momento.");
  }

  return {
    cityLabel: place.admin1 ? `${place.name}, ${place.admin1}` : place.name,
    temperature: Math.round(curr.temperature_2m),
    apparentTemperature: Math.round(curr.apparent_temperature),
    windSpeed: Math.round(curr.wind_speed_10m),
    condition: WMO_WEATHER_DESCRIPTIONS[curr.weather_code] ?? "Tempo variável",
    maxToday:
      typeof weatherJson.daily?.temperature_2m_max?.[0] === "number"
        ? Math.round(weatherJson.daily.temperature_2m_max[0])
        : null,
    minToday:
      typeof weatherJson.daily?.temperature_2m_min?.[0] === "number"
        ? Math.round(weatherJson.daily.temperature_2m_min[0])
        : null,
    rainChance:
      typeof weatherJson.daily?.precipitation_probability_max?.[0] === "number"
        ? Math.round(weatherJson.daily.precipitation_probability_max[0])
        : null,
  };
}

export async function executeLocalTool(
  toolName: string,
  args: Record<string, unknown>,
  context: { defaultCity?: string; providerLabel?: string } = {}
): Promise<LocalToolResult> {
  const activityStore = useAiActivityStore.getState();
  const preview = formatToolPermissionPreview(toolName, args);

  if (activityStore.permissionGateEnabled && doesToolRequirePermission(toolName, args)) {
    const decision = await activityStore.requestToolPermission({
      toolName,
      title: preview.title,
      commandPreview: preview.commandPreview,
      providerLabel: context.providerLabel ?? "Sexta-Feira",
    });

    if (decision === "deny") {
      return {
        toolName,
        ok: false,
        summary: `Ação negada pelo usuário (${preview.commandPreview}).`,
      };
    }
  }

  const stepId = activityStore.addStep(preview.title, "running", preview.commandPreview);

  const finalize = (result: LocalToolResult): LocalToolResult => {
    useAiActivityStore
      .getState()
      .updateStep(stepId, result.ok ? "done" : "error", result.summary);
    return result;
  };

  try {
    switch (toolName) {
      case "get_daily_summary": {
        const now = new Date();
        const today = startOfLocalDay(now);
        const monthKey = getMonthKey(now);

        const [events, transactions, investments, cards, goals, bankAccounts, plans, logs] =
          await Promise.all([
            listAgendaEvents(),
            listFinanceTransactions(),
            listFinanceInvestments(),
            listFinanceCards(),
            listFinanceGoals(),
            listFinanceBankAccounts(),
            listWorkoutPlans(),
            listWorkoutLogs(),
          ]);

        const todayOccs = expandEventsForRange(events, today, today);
        const cashflow = calculateCashflowSummary(transactions, monthKey);
        const portfolio = calculatePortfolioSummary(investments);
        const cardsInvoiceTotal = cards.reduce(
          (sum, c) => sum + calculateCardInvoiceSummary(c, transactions, monthKey).currentInvoiceTotal,
          0
        );
        const bankBalance = calculateSyncedBankBalance(bankAccounts);

        const agendaText =
          todayOccs.length > 0
            ? `${todayOccs.length} item(ns) hoje (próximo: ${todayOccs[0].event.title} às ${formatTimeHHMM(todayOccs[0].startDate)})`
            : "agenda livre hoje";

        const extraFinParts: string[] = [];
        if (cardsInvoiceTotal > 0) extraFinParts.push(`faturas ${formatBRL(cardsInvoiceTotal)}`);
        if (bankAccounts.length > 0) extraFinParts.push(`bancos ${formatBRL(bankBalance)}`);
        if (goals.length > 0) extraFinParts.push(`${goals.length} meta(s)`);
        const extraFin = extraFinParts.length > 0 ? ` · ${extraFinParts.join(" · ")}` : "";

        const financeText = `saldo do mês ${formatBRL(cashflow.balance)} · carteira ${formatBRL(portfolio.totalValue)}${extraFin}`;
        const workoutText = `${plans.length} ficha(s), ${logs.length} sessão(ões) registradas`;

        return finalize({
          toolName,
          ok: true,
          summary: `Resumo de hoje: ${agendaText}; ${financeText}; Treinos: ${workoutText}.`,
          data: {
            todayEvents: todayOccs.map((o) => ({
              title: o.event.title,
              time: formatTimeHHMM(o.startDate),
              completed: o.event.completed,
            })),
            monthIncome: cashflow.income,
            monthExpense: cashflow.expense,
            monthPendingExpense: cashflow.pendingExpense,
            monthBalance: cashflow.balance,
            cardsInvoiceTotal,
            bankBalance,
            goalsCount: goals.length,
            portfolioValue: portfolio.totalValue,
            workoutPlansCount: plans.length,
            workoutLogsCount: logs.length,
          },
        });
      }

      case "schedule_agenda_event": {
        const title = String(args.title ?? "").trim();
        const date = String(args.date ?? toDateKey(new Date())).trim() || toDateKey(new Date());
        const time = String(args.time ?? "09:00").trim() || "09:00";
        const category = (args.category as AgendaCategory) ?? "pessoal";
        const recurrence = (args.recurrence as AgendaRecurrence) ?? "none";
        const isTask = Boolean(args.is_task);
        const remindBeforeMin =
          typeof args.remind_before_min === "number" ? args.remind_before_min : 10;

        const saved = await saveAgendaEvent({
          title,
          description: typeof args.description === "string" ? args.description : "",
          category,
          startAt: combineDateAndTime(date, time),
          isTask,
          remindBeforeMin,
          recurrence,
        });
        await broadcastAgendaChanged();

        return finalize({
          toolName,
          ok: true,
          summary: `Agendado: "${saved.title}" em ${date} às ${time}.`,
          data: saved,
        });
      }

      case "register_finance_transaction": {
        const kind = args.kind === "income" ? "income" : "expense";
        const amount = Number(args.amount);
        const description = String(args.description ?? "").trim();
        const category =
          typeof args.category === "string" && args.category.trim()
            ? args.category.trim()
            : kind === "income"
              ? "Outros"
              : "Outros";
        const date =
          typeof args.date === "string" && args.date.trim()
            ? args.date.trim()
            : toDateKey(new Date());

        const saved = await saveFinanceTransaction({
          kind,
          amount,
          description,
          category,
          date,
        });
        return finalize({
          toolName,
          ok: true,
          summary: `${kind === "income" ? "Receita" : "Despesa"} registrada: ${saved.description} (${formatBRL(saved.amount)}).`,
          data: saved,
        });
      }

      case "register_investment_contribution": {
        const symbol = String(args.symbol ?? "").trim().toUpperCase();
        const quantity = Number(args.quantity);
        const price = Number(args.price);
        const assetClass = (args.asset_class as AssetClass) ?? "acoes";
        const name = typeof args.name === "string" ? args.name : symbol;

        const existingList = await listFinanceInvestments();
        const existing = existingList.find((i) => i.symbol === symbol);

        const saved = existing
          ? await applyInvestmentContribution(existing, quantity, price)
          : await saveFinanceInvestment({
              symbol,
              name,
              assetClass,
              quantity,
              avgPrice: price,
              currentPrice: price,
            });

        return finalize({
          toolName,
          ok: true,
          summary: `Aporte registrado em ${saved.symbol}: ${saved.quantity} un. · PM ${formatBRL(saved.avgPrice)}.`,
          data: saved,
        });
      }

      case "get_finance_overview": {
        const focus = String(args.focus ?? "all").trim().toLowerCase();
        const monthKey = getMonthKey(new Date());
        const [transactions, investments, cards, goals, bankAccounts] = await Promise.all([
          listFinanceTransactions(),
          listFinanceInvestments(),
          listFinanceCards(),
          listFinanceGoals(),
          listFinanceBankAccounts(),
        ]);

        const cashflow = calculateCashflowSummary(transactions, monthKey);
        const portfolio = calculatePortfolioSummary(investments);
        const cardSummaries = cards.map((c) => calculateCardInvoiceSummary(c, transactions, monthKey));
        const totalInvoice = cardSummaries.reduce((s, c) => s + c.currentInvoiceTotal, 0);
        const bankBalance = calculateSyncedBankBalance(bankAccounts);

        const goalItems = goals.map((g) => {
          const prog = calculateGoalProgress(g);
          return {
            title: g.title,
            current: g.currentAmount,
            target: g.targetAmount,
            pct: Math.round(prog.pct),
            recommendedMonthly: prog.recommendedMonthlyAmount,
          };
        });

        let summaryText = "";
        if (focus === "cards") {
          if (cardSummaries.length === 0) {
            summaryText = "Nenhum cartão cadastrado ainda. Cadastre seus cartões na aba Financeiro.";
          } else {
            const list = cardSummaries
              .map(
                (cs) =>
                  `${cs.card.name}: fatura ${formatBRL(cs.currentInvoiceTotal)} (limite livre ${formatBRL(cs.availableLimit)}, vence dia ${cs.card.dueDay})`
              )
              .join(" · ");
            summaryText = `Cartões (${cardSummaries.length}): ${list}. Total em faturas do mês: ${formatBRL(totalInvoice)}.`;
          }
        } else if (focus === "goals") {
          if (goalItems.length === 0) {
            summaryText = "Você ainda não criou metas pessoais no Financeiro.";
          } else {
            const list = goalItems
              .map(
                (g) =>
                  `${g.title}: ${g.pct}% (${formatBRL(g.current)}/${formatBRL(g.target)})${
                    g.recommendedMonthly ? ` · guardar ${formatBRL(g.recommendedMonthly)}/mês` : ""
                  }`
              )
              .join(" · ");
            summaryText = `Metas pessoais (${goalItems.length}): ${list}.`;
          }
        } else if (focus === "banks") {
          if (bankAccounts.length === 0) {
            summaryText =
              "Nenhuma conta bancária sincronizada ainda. Importe um extrato OFX/CSV ou conecte o Open Finance na aba Financeiro.";
          } else {
            const list = bankAccounts
              .map((a) => `${a.institutionName} (${a.accountName}): ${formatBRL(a.balance)}`)
              .join(" · ");
            summaryText = `Contas bancárias (${bankAccounts.length}): ${list}. Saldo total: ${formatBRL(bankBalance)}.`;
          }
        } else {
          summaryText = `Financeiro do mês: saldo ${formatBRL(cashflow.balance)} (entradas ${formatBRL(cashflow.income)}, saídas ${formatBRL(cashflow.expense)}, a pagar ${formatBRL(cashflow.pendingExpense)}), faturas de cartões ${formatBRL(totalInvoice)}, contas bancárias ${formatBRL(bankBalance)}, carteira ${formatBRL(portfolio.totalValue)} e ${goals.length} meta(s).`;
        }

        return finalize({
          toolName,
          ok: true,
          summary: summaryText,
          data: {
            monthBalance: cashflow.balance,
            monthIncome: cashflow.income,
            monthExpense: cashflow.expense,
            pendingExpense: cashflow.pendingExpense,
            cards: cardSummaries.map((cs) => ({
              name: cs.card.name,
              invoiceTotal: cs.currentInvoiceTotal,
              availableLimit: cs.availableLimit,
              dueDay: cs.card.dueDay,
            })),
            bankAccounts: bankAccounts.map((a) => ({
              institution: a.institutionName,
              accountName: a.accountName,
              balance: a.balance,
            })),
            bankBalance,
            goals: goalItems,
            portfolioValue: portfolio.totalValue,
          },
        });
      }

      case "contribute_finance_goal": {
        const queryTitle = String(args.goal_title ?? "").trim().toLowerCase();
        const amount = Number(args.amount);
        const note = typeof args.note === "string" ? args.note : "";
        if (!queryTitle || !Number.isFinite(amount) || amount <= 0) {
          return finalize({
            toolName,
            ok: false,
            summary: "Informe o nome da meta e um valor de aporte maior que zero.",
          });
        }
        const goals = await listFinanceGoals();
        const targetGoal = goals.find((g) => g.title.toLowerCase().includes(queryTitle));
        if (!targetGoal) {
          return finalize({
            toolName,
            ok: false,
            summary: `Não encontrei nenhuma meta com "${String(args.goal_title)}".`,
          });
        }
        const updated = await addGoalContribution(targetGoal, amount, note);
        const { pct } = calculateGoalProgress(updated);
        return finalize({
          toolName,
          ok: true,
          summary: `Aporte de ${formatBRL(amount)} registrado na meta "${updated.title}" (${Math.round(pct)}% concluída · ${formatBRL(updated.currentAmount)} de ${formatBRL(updated.targetAmount)}).`,
          data: updated,
        });
      }

      case "create_workout_plan": {
        const name = String(args.name ?? "").trim();
        const type = args.type === "running" ? "running" : "gym";
        const notes = typeof args.notes === "string" ? args.notes : "";
        const saved = await saveWorkoutPlan({ name, type, notes, exercises: [] });
        return finalize({
          toolName,
          ok: true,
          summary: `Ficha de treino "${saved.name}" criada.`,
          data: saved,
        });
      }

      case "start_island_timer": {
        const mode = args.mode === "stopwatch" ? "stopwatch" : "rest";
        const label = typeof args.label === "string" && args.label.trim() ? args.label.trim() : undefined;
        if (mode === "stopwatch") {
          useWorkoutTimerStore.getState().startStopwatch(label ?? "Cronômetro");
          return finalize({
            toolName,
            ok: true,
            summary: `Cronômetro "${label ?? "Cronômetro"}" iniciado na Ilha Dinâmica.`,
          });
        }
        const seconds = Math.max(5, Math.round(Number(args.seconds) || 60));
        useWorkoutTimerStore.getState().startRestTimer(seconds, label ?? `Timer ${seconds}s`);
        return finalize({
          toolName,
          ok: true,
          summary: `Timer regressivo de ${seconds}s iniciado na Ilha Dinâmica.`,
        });
      }

      case "get_weather": {
        const city =
          typeof args.city === "string" && args.city.trim()
            ? args.city.trim()
            : context.defaultCity || "São Paulo";
        const w = await fetchOpenMeteoWeather(city);
        const range =
          w.minToday != null && w.maxToday != null ? ` (${w.minToday}°–${w.maxToday}°C)` : "";
        const rain = w.rainChance != null ? ` · chuva ${w.rainChance}%` : "";
        return finalize({
          toolName,
          ok: true,
          summary: `${w.cityLabel}: ${w.temperature}°C, ${w.condition.toLowerCase()}${range}, sensação ${w.apparentTemperature}°C${rain}.`,
          data: w,
        });
      }

      case "control_spotify": {
        const action = String(args.action ?? "status").trim().toLowerCase();

        if (action === "status") {
          const pb = await getUnifiedSpotifyPlayback();
          if (!pb.available) {
            return finalize({
              toolName,
              ok: true,
              summary: "Nenhuma música tocando no Spotify no momento.",
              data: pb,
            });
          }
          const stateLabel = pb.isPlaying ? "Tocando agora" : "Pausado";
          const artistPart = pb.artist ? ` — ${pb.artist}` : "";
          return finalize({
            toolName,
            ok: true,
            summary: `${stateLabel}: "${pb.title}"${artistPart} (${pb.sourceAppLabel}).`,
            data: pb,
          });
        }

        if (
          action === "play" ||
          action === "pause" ||
          action === "toggle" ||
          action === "next" ||
          action === "previous"
        ) {
          const res = await controlHybridSpotify(action);
          return finalize({
            toolName,
            ok: true,
            summary: res.summary,
            data: res,
          });
        }

        if (action === "search_and_play") {
          const query = String(args.query ?? "").trim();
          if (!query) {
            return finalize({
              toolName,
              ok: false,
              summary: "Informe o nome da música, artista ou playlist para tocar.",
            });
          }
          const summary = await searchAndPlayOnSpotify(query);
          return finalize({ toolName, ok: true, summary });
        }

        if (action === "set_volume") {
          const vol = Number(args.volume);
          if (!Number.isFinite(vol)) {
            return finalize({
              toolName,
              ok: false,
              summary: "Informe um valor de volume entre 0 e 100.",
            });
          }
          const summary = await setSpotifyVolumeHybrid(vol);
          return finalize({ toolName, ok: true, summary });
        }

        if (action === "like_current") {
          const summary = await likeCurrentSpotifyTrack();
          return finalize({ toolName, ok: true, summary });
        }

        return finalize({
          toolName,
          ok: false,
          summary: `Ação do Spotify desconhecida: ${action}`,
        });
      }

      case "send_whatsapp_message": {
        const recipient = String(args.recipient ?? "").trim();
        const message = String(args.message ?? "").trim();
        if (!recipient || !message) {
          return finalize({
            toolName,
            ok: false,
            summary: "Informe o destinatário (nome ou número) e o texto da mensagem.",
          });
        }
        const res = await sendWhatsAppMessage({ recipient, message });
        return finalize({
          toolName,
          ok: true,
          summary: res.summary,
          data: res.message,
        });
      }

      case "get_email_summary": {
        const summary = await getEmailInboxSummary();
        if (!summary.connected) {
          return finalize({
            toolName,
            ok: true,
            summary:
              "Nenhuma conta de e-mail conectada ainda. Abra a aba E-mail no Hub para conectar Gmail, Outlook ou IMAP.",
            data: summary,
          });
        }
        const topLine =
          summary.prioritySubjects.length > 0
            ? ` Destaques: ${summary.prioritySubjects.join(" · ")}.`
            : "";
        return finalize({
          toolName,
          ok: true,
          summary: `Conta ${summary.accountEmail}: ${summary.unreadCount} e-mail(s) não lido(s) (${summary.importantUnreadCount} prioritário(s)) de ${summary.totalCount} em cache.${topLine}`,
          data: summary,
        });
      }

      case "search_emails": {
        const query = String(args.query ?? "").trim();
        const hits = await searchCachedEmails(query, 5);
        if (hits.length === 0) {
          return finalize({
            toolName,
            ok: true,
            summary: `Nenhum e-mail encontrado no cache local para "${query}".`,
            data: [],
          });
        }
        const preview = hits
          .map((m) => `${m.senderName}: "${m.subject}"${m.isRead ? "" : " (não lido)"}`)
          .join(" · ");
        return finalize({
          toolName,
          ok: true,
          summary: `Encontrei ${hits.length} e-mail(s) para "${query}": ${preview}.`,
          data: hits,
        });
      }

      case "send_email": {
        const to = String(args.to ?? "").trim();
        const subject = String(args.subject ?? "").trim();
        const body = String(args.body ?? "").trim();
        if (!to || !subject || !body) {
          return finalize({
            toolName,
            ok: false,
            summary: "Informe destinatário, assunto e mensagem para enviar o e-mail.",
          });
        }
        const res = await sendEmailFromAccount({ to, subject, body });
        return finalize({
          toolName,
          ok: res.ok,
          summary: res.message,
          data: res,
        });
      }

      default:
        return finalize({
          toolName,
          ok: false,
          summary: `Ferramenta desconhecida: ${toolName}`,
        });
    }
  } catch (err) {
    return finalize({
      toolName,
      ok: false,
      summary: err instanceof Error ? err.message : `Falha ao executar ${toolName}.`,
    });
  }
}
