import { listAgendaEvents } from "@/lib/agendaDb";
import {
  listFinanceBankAccounts,
  listFinanceCards,
  listFinanceGoals,
  listFinanceInvestments,
  listFinanceTransactions,
} from "@/lib/financeDb";
import { formatBRL } from "@/lib/financeUtils";
import type { HubTabId } from "@/lib/tauriBridge";
import { listWorkoutPlans } from "@/lib/workoutsDb";
import { executeLocalTool } from "./localTools";

export interface NoAiResponse {
  reply: string;
  actionTab?: HubTabId;
  executedTools: string[];
  /** Indica se o comando foi reconhecido (false apenas na mensagem genérica de ajuda) */
  matched?: boolean;
}

function stripAccents(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Avaliador matematico seguro (recursive-descent parser, sem eval/Function).
 * Suporta +, -, *, /, ^, %, parenteses e decimais.
 */
export function evaluateSafeMath(rawExpression: string): number | null {
  // Suporte a "15% de 240"
  const pctMatch = rawExpression.match(/(\d+(?:[.,]\d+)?)\s*%\s*de\s*(\d+(?:[.,]\d+)?)/i);
  if (pctMatch) {
    const pct = Number.parseFloat(pctMatch[1].replace(",", "."));
    const base = Number.parseFloat(pctMatch[2].replace(",", "."));
    if (Number.isFinite(pct) && Number.isFinite(base)) {
      return Number(((pct / 100) * base).toFixed(4));
    }
  }

  // Normaliza multiplicadores textuais simples
  const cleaned = rawExpression
    .replace(/,/g, ".")
    .replace(/[x×]/gi, "*")
    .replace(/÷/g, "/")
    .replace(/[^0-9+\-*/().^\s]/g, " ")
    .trim();

  if (!cleaned || !/[0-9]/.test(cleaned) || !/[+\-*/^]/.test(cleaned)) {
    return null;
  }

  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/^()]/g);
  if (!tokens || tokens.length < 3) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === "*" || peek() === "/") {
      const op = consume();
      const right = parsePower();
      if (op === "/") {
        if (right === 0) throw new Error("Divisão por zero");
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    while (peek() === "^") {
      consume();
      const exp = parseUnary();
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (tok === "(") {
      consume();
      const val = parseExpression();
      if (consume() !== ")") throw new Error("Parêntese não fechado");
      return val;
    }
    if (tok && /^\d+(?:\.\d+)?$/.test(tok)) {
      consume();
      return Number.parseFloat(tok);
    }
    throw new Error("Token inválido");
  };

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Number(result.toFixed(6));
  } catch {
    return null;
  }
}

function parseTimerSeconds(lower: string): number {
  const minMatch = lower.match(/(\d+)\s*(?:min|minuto|minutos|m\b)/);
  const secMatch = lower.match(/(\d+)\s*(?:seg|segundo|segundos|s\b)/);
  if (minMatch || secMatch) {
    const mins = minMatch ? Number.parseInt(minMatch[1], 10) : 0;
    const secs = secMatch ? Number.parseInt(secMatch[1], 10) : 0;
    return Math.max(5, mins * 60 + secs);
  }
  const plainNum = lower.match(/\d+/);
  return plainNum ? Math.max(5, Number.parseInt(plainNum[0], 10)) : 60;
}

export async function runNoAiCommand(
  input: string,
  options: { weatherCity?: string } = {}
): Promise<NoAiResponse> {
  const text = input.trim();
  const lower = text.toLowerCase();
  const normalized = stripAccents(lower);

  // 1. Atalhos de abertura do Hub
  if (/^(?:abrir\s+)?treinos?$/i.test(lower) || lower.includes("abrir treinos")) {
    return { reply: "Abrindo módulo de Treinos no Hub.", actionTab: "treinos", executedTools: [] };
  }
  if (/^(?:abrir\s+)?agenda$/i.test(lower) || lower.includes("abrir agenda")) {
    return { reply: "Abrindo sua Agenda no Hub.", actionTab: "agenda", executedTools: [] };
  }
  if (/^(?:abrir\s+)?financeiro$/i.test(lower) || lower.includes("abrir financeiro")) {
    return { reply: "Abrindo Investimentos & Financeiro no Hub.", actionTab: "financeiro", executedTools: [] };
  }
  if (/^(?:abrir\s+)?spotify$/i.test(lower) || lower.includes("abrir spotify")) {
    return { reply: "Abrindo painel do Spotify no Hub.", actionTab: "spotify", executedTools: [] };
  }
  if (/^(?:abrir\s+)?whatsapp$/i.test(lower) || lower.includes("abrir whatsapp")) {
    return { reply: "Abrindo painel do WhatsApp no Hub.", actionTab: "whatsapp", executedTools: [] };
  }
  if (lower.includes("abrir configurações") || lower.includes("abrir configuracoes")) {
    return { reply: "Abrindo Configurações do sistema.", actionTab: "configuracoes", executedTools: [] };
  }
  if (/^(?:abrir\s+)?hub$/i.test(lower) || lower.includes("abrir hub")) {
    return { reply: "Abrindo o Hub em tela cheia.", actionTab: "inicio", executedTools: [] };
  }

  // 1.4 Comandos de WhatsApp ("mandar whatsapp para João: já estou saindo")
  const waMatch = text.match(
    /(?:mandar|enviar|manda|envia)\s+(?:um\s+|uma\s+)?(?:mensagem\s+(?:no\s+)?)?whatsapp\s+(?:para|pro|pra)\s+([^:]+?)(?::|\s+dizendo\s+|\s+falando\s+)(.+)$/i
  );
  if (waMatch) {
    const recipient = waMatch[1].trim();
    const message = waMatch[2].trim();
    const res = await executeLocalTool("send_whatsapp_message", { recipient, message });
    return { reply: res.summary, executedTools: ["send_whatsapp_message"] };
  }

  // 1.5 Comandos de música / Spotify (funciona com Windows SMTC sem login e Spotify Web API)
  const asksNowPlaying =
    /(?:o\s+que|que)\s+(?:esta|ta)\s+tocando/.test(normalized) ||
    /(?:esta|ta)\s+tocando\s+(?:o\s+que|qual|agora|no\s+spotify)/.test(normalized) ||
    /(?:qual|que)\s+(?:e\s+)?(?:a\s+|o\s+)?(?:musica|faixa|som)\b/.test(normalized) ||
    /(?:nome|titulo)\s+(?:da\s+|dessa\s+|desta\s+)?(?:musica|faixa)/.test(normalized) ||
    /(?:quem\s+(?:canta|toca)|qual\s+(?:o\s+)?(?:artista|cantor|banda))/.test(normalized) ||
    normalized.includes("musica atual") ||
    normalized.includes("tocando agora");

  if (asksNowPlaying) {
    const res = await executeLocalTool("control_spotify", { action: "status" });
    return { reply: res.summary, executedTools: ["control_spotify"], matched: true };
  }

  if (
    lower === "pause" ||
    /^(?:pausar|pausa|parar)\s*(?:a\s+)?(?:música|musica|spotify|som)?$/i.test(lower)
  ) {
    const res = await executeLocalTool("control_spotify", { action: "pause" });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  if (
    lower === "play" ||
    /^(?:continuar|retomar|despausar)\s*(?:a\s+)?(?:música|musica|spotify)?$/i.test(lower) ||
    /^(?:tocar|play)\s*(?:a\s+)?(?:música|musica|spotify)$/i.test(lower)
  ) {
    const res = await executeLocalTool("control_spotify", { action: "play" });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  if (
    /^(?:próxima|proxima|pular|avançar|avancar|passar)(?:\s+(?:a\s+)?(?:música|musica|faixa|som))?$/i.test(
      lower
    ) ||
    lower.includes("próxima música") ||
    lower.includes("proxima musica") ||
    lower.includes("pular música") ||
    lower.includes("pular musica")
  ) {
    const res = await executeLocalTool("control_spotify", { action: "next" });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  if (
    /^(?:anterior|voltar)(?:\s+(?:a\s+)?(?:música|musica|faixa))?$/i.test(lower) ||
    lower.includes("música anterior") ||
    lower.includes("musica anterior")
  ) {
    const res = await executeLocalTool("control_spotify", { action: "previous" });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  if (/^(?:curtir|favoritar|salvar)\s*(?:esta\s+|essa\s+|a\s+)?(?:música|musica|faixa)$/i.test(lower)) {
    const res = await executeLocalTool("control_spotify", { action: "like_current" });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  const volumeMatch = lower.match(
    /(?:volume|som)\s*(?:do\s+spotify\s*)?(?:em|para|no)?\s*(\d{1,3})\s*%?/i
  );
  if (volumeMatch) {
    const volume = Number.parseInt(volumeMatch[1], 10);
    const res = await executeLocalTool("control_spotify", { action: "set_volume", volume });
    return { reply: res.summary, executedTools: ["control_spotify"] };
  }

  const playQueryMatch = text.match(/^(?:tocar|colocar|pôr|por|ouvir)\s+(.+)$/i);
  if (playQueryMatch) {
    const rawQuery = playQueryMatch[1].replace(/\s+no\s+spotify$/i, "").trim();
    if (rawQuery) {
      const res = await executeLocalTool("control_spotify", {
        action: "search_and_play",
        query: rawQuery,
      });
      return { reply: res.summary, executedTools: ["control_spotify"] };
    }
  }

  // 2. Hora e Data
  if (lower.includes("hora") || lower.includes("horas")) {
    const now = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return { reply: `Agora são ${now}.`, executedTools: [] };
  }
  if (lower.includes("que dia") || lower === "data" || lower.includes("data de hoje")) {
    const today = new Date().toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    return { reply: `Hoje é ${today}.`, executedTools: [] };
  }

  // 3a. Definir localização exata do usuário via chat/voz ("minha localização é Rio de Janeiro", "moro em Curitiba", "definir cidade para ...")
  const setLocationMatch = text.match(
    /(?:minha\s+localiza[cç][aã]o\s+(?:[eé]|fica\s+em)|estou\s+em|moro\s+em|(?:definir|mudar|alterar|atualizar)\s+(?:minha\s+)?(?:localiza[cç][aã]o|cidade(?:\s+do\s+clima)?)\s+(?:para|em))\s+([a-zA-ZÀ-ÿ0-9,\s-]{2,60})/i
  );
  if (setLocationMatch) {
    const location = setLocationMatch[1].replace(/[?!.]+$/, "").trim();
    if (location) {
      const res = await executeLocalTool("set_user_location", { location });
      return { reply: res.summary, executedTools: ["set_user_location"] };
    }
  }

  // 3b. Clima (Open-Meteo gratuito)
  if (
    lower.includes("clima") ||
    lower.includes("tempo") ||
    lower.includes("previsão") ||
    lower.includes("previsao") ||
    lower.includes("temperatura")
  ) {
    const cityMatch = text.match(/(?:em|no|na|de|para)\s+([a-zA-ZÀ-ÿ\s-]{2,40})/i);
    const city = cityMatch ? cityMatch[1].replace(/[?!.]+$/, "").trim() : options.weatherCity;
    const res = await executeLocalTool("get_weather", { city }, { defaultCity: options.weatherCity });
    return { reply: res.summary, executedTools: ["get_weather"] };
  }

  // 4. Timers e Cronometro
  if (
    lower.startsWith("descanso") ||
    lower.startsWith("timer") ||
    lower.startsWith("temporizador") ||
    lower.includes("iniciar timer")
  ) {
    const seconds = parseTimerSeconds(lower);
    const res = await executeLocalTool("start_island_timer", {
      mode: "rest",
      seconds,
      label: `Timer ${seconds}s`,
    });
    return { reply: res.summary, executedTools: ["start_island_timer"] };
  }
  if (lower.includes("cronometro") || lower.includes("cronômetro")) {
    const res = await executeLocalTool("start_island_timer", {
      mode: "stopwatch",
      label: "Cronômetro ao vivo",
    });
    return { reply: res.summary, executedTools: ["start_island_timer"] };
  }

  // 5. Resumo do dia (Agenda + Financeiro + Treinos)
  if (
    lower.includes("resumo do dia") ||
    lower.includes("meu dia") ||
    lower.includes("resumo de hoje")
  ) {
    const res = await executeLocalTool("get_daily_summary", {});
    return { reply: res.summary, executedTools: ["get_daily_summary"] };
  }

  // 6. Agendar evento rapido ("agendar Dentista às 15:30")
  const agendaMatch = text.match(
    /^(?:agendar|lembrete|marcar)\s+(.+?)(?:\s+(?:às|as|para)\s+(\d{1,2}(?::\d{2})?))?$/i
  );
  if (agendaMatch) {
    const title = agendaMatch[1].trim();
    const rawTime = agendaMatch[2];
    const time = rawTime
      ? rawTime.includes(":")
        ? rawTime.padStart(5, "0")
        : `${rawTime.padStart(2, "0")}:00`
      : "09:00";
    const res = await executeLocalTool("schedule_agenda_event", { title, time });
    return { reply: res.summary, executedTools: ["schedule_agenda_event"] };
  }

  // 7. Registrar gasto ou receita rapido ("gastei 45 com almoço" / "recebi 500 freelance")
  const expenseMatch = text.match(
    /^(?:gastei|registrar gasto|despesa)\s+(?:r\$\s*)?(\d+(?:[.,]\d+)?)\s*(?:com|em|no|na|de)?\s*(.+)$/i
  );
  if (expenseMatch) {
    const amount = Number.parseFloat(expenseMatch[1].replace(",", "."));
    const description = expenseMatch[2].trim();
    const res = await executeLocalTool("register_finance_transaction", {
      kind: "expense",
      amount,
      description,
    });
    return { reply: res.summary, executedTools: ["register_finance_transaction"] };
  }

  const incomeMatch = text.match(
    /^(?:recebi|registrar receita|receita)\s+(?:r\$\s*)?(\d+(?:[.,]\d+)?)\s*(?:de|com|por)?\s*(.+)$/i
  );
  if (incomeMatch) {
    const amount = Number.parseFloat(incomeMatch[1].replace(",", "."));
    const description = incomeMatch[2].trim();
    const res = await executeLocalTool("register_finance_transaction", {
      kind: "income",
      amount,
      description,
    });
    return { reply: res.summary, executedTools: ["register_finance_transaction"] };
  }

  // 7b. Consultas e ações avançadas do Financeiro (Cartões, Faturas, Metas e Bancos)
  const goalContribMatch = text.match(
    /^(?:aportar|guardar|depositar)\s+(?:r\$\s*)?(\d+(?:[.,]\d+)?)\s+(?:na\s+meta|para\s+a\s+meta|para|em)\s+(.+)$/i
  );
  if (goalContribMatch) {
    const amount = Number.parseFloat(goalContribMatch[1].replace(",", "."));
    const goalTitle = goalContribMatch[2].trim();
    const res = await executeLocalTool("contribute_finance_goal", {
      goal_title: goalTitle,
      amount,
    });
    return { reply: res.summary, executedTools: ["contribute_finance_goal"] };
  }

  if (
    /(?:faturas?|meus\s+cartoes|limite\s+(?:do|dos)\s+cart)/.test(normalized)
  ) {
    const res = await executeLocalTool("get_finance_overview", { focus: "cards" });
    return { reply: res.summary, executedTools: ["get_finance_overview"] };
  }

  if (/(?:minhas\s+metas|como\s+estao\s+(?:as\s+)?(?:minhas\s+)?metas|progresso\s+das\s+metas)/.test(normalized)) {
    const res = await executeLocalTool("get_finance_overview", { focus: "goals" });
    return { reply: res.summary, executedTools: ["get_finance_overview"] };
  }

  if (/(?:saldo\s+(?:dos?\s+)?bancos?|saldo\s+bancario|contas\s+bancarias)/.test(normalized)) {
    const res = await executeLocalTool("get_finance_overview", { focus: "banks" });
    return { reply: res.summary, executedTools: ["get_finance_overview"] };
  }

  if (/(?:resumo\s+financeiro|contas\s+a\s+pagar|meu\s+financeiro|como\s+esta\s+meu\s+financeiro)/.test(normalized)) {
    const res = await executeLocalTool("get_finance_overview", { focus: "all" });
    return { reply: res.summary, executedTools: ["get_finance_overview"] };
  }

  // 8. Criar ficha de treino ("criar treino Peito e Tríceps")
  const workoutMatch = text.match(/^criar treino\s+(.+)$/i);
  if (workoutMatch) {
    const name = workoutMatch[1].trim();
    const isRun = /corrida|rodagem|longão|longao|tiros/i.test(name);
    const res = await executeLocalTool("create_workout_plan", {
      name,
      type: isRun ? "running" : "gym",
    });
    return { reply: res.summary, executedTools: ["create_workout_plan"] };
  }

  // 8b. Comandos de E-mail ("meus emails", "buscar email <termo>", "enviar email para ...")
  if (/^(?:abrir\s+)?(?:e-?mail|caixa de entrada)$/i.test(normalized)) {
    return {
      reply: "Abrindo a aba E-mail no Hub.",
      actionTab: "email",
      executedTools: [],
    };
  }

  if (
    /(?:meus\s+e-?mails?|e-?mails?\s+nao\s+lidos?|resum(?:ir|o)\s+(?:dos?\s+)?(?:meus\s+)?(?:e-?mails?|caixa de entrada)|tenho\s+e-?mails?)/i.test(
      normalized
    )
  ) {
    const res = await executeLocalTool("get_email_summary", {});
    return { reply: res.summary, executedTools: ["get_email_summary"] };
  }

  const emailSearchMatch = text.match(
    /^(?:buscar|pesquisar|procurar)\s+e-?mails?\s+(?:sobre\s+|de\s+)?(.+)$/i
  );
  if (emailSearchMatch) {
    const query = emailSearchMatch[1].trim();
    const res = await executeLocalTool("search_emails", { query });
    return { reply: res.summary, executedTools: ["search_emails"] };
  }

  const emailSendMatch = text.match(
    /^(?:enviar|mandar)\s+e-?mail\s+para\s+([^\s]+@[^\s]+)\s+assunto\s+(.+?)\s+(?:mensagem|texto|corpo)\s+(.+)$/i
  );
  if (emailSendMatch) {
    const res = await executeLocalTool("send_email", {
      to: emailSendMatch[1].trim(),
      subject: emailSendMatch[2].trim(),
      body: emailSendMatch[3].trim(),
    });
    return { reply: res.summary, executedTools: ["send_email"] };
  }

  // 9. Busca rapida nos dados locais ("buscar <termo>")
  const searchMatch = text.match(/^(?:buscar|pesquisar|procurar)\s+(.+)$/i);
  if (searchMatch) {
    const query = searchMatch[1].trim().toLowerCase();
    const [plans, events, txs, invs, cards, goals, banks] = await Promise.all([
      listWorkoutPlans(),
      listAgendaEvents(),
      listFinanceTransactions(),
      listFinanceInvestments(),
      listFinanceCards(),
      listFinanceGoals(),
      listFinanceBankAccounts(),
    ]);
    const hits: string[] = [];
    for (const p of plans) {
      if (p.name.toLowerCase().includes(query)) hits.push(`Treino: ${p.name}`);
    }
    for (const e of events) {
      if (e.title.toLowerCase().includes(query)) hits.push(`Agenda: ${e.title}`);
    }
    for (const t of txs) {
      if (t.description.toLowerCase().includes(query) || t.category.toLowerCase().includes(query)) {
        hits.push(`Financeiro: ${t.description} (${formatBRL(t.amount)})`);
      }
    }
    for (const i of invs) {
      if (i.symbol.toLowerCase().includes(query) || i.name.toLowerCase().includes(query)) {
        hits.push(`Ativo: ${i.symbol}`);
      }
    }
    for (const c of cards) {
      if (c.name.toLowerCase().includes(query) || c.holderName.toLowerCase().includes(query)) {
        hits.push(`Cartão: ${c.name} (vence dia ${c.dueDay})`);
      }
    }
    for (const g of goals) {
      if (g.title.toLowerCase().includes(query)) {
        hits.push(`Meta: ${g.title} (${formatBRL(g.currentAmount)}/${formatBRL(g.targetAmount)})`);
      }
    }
    for (const b of banks) {
      if (b.institutionName.toLowerCase().includes(query) || b.accountName.toLowerCase().includes(query)) {
        hits.push(`Banco: ${b.institutionName} (${formatBRL(b.balance)})`);
      }
    }
    if (hits.length === 0) {
      return {
        reply: `Nada encontrado localmente para "${searchMatch[1].trim()}".`,
        executedTools: [],
      };
    }
    return {
      reply: `Encontrei ${hits.length} resultado(s): ${hits.slice(0, 4).join(" · ")}.`,
      executedTools: [],
    };
  }

  // 10. Calculos matematicos seguros
  const mathResult = evaluateSafeMath(text);
  if (mathResult !== null) {
    return {
      reply: `Resultado: ${mathResult.toLocaleString("pt-BR", { maximumFractionDigits: 4 })}.`,
      executedTools: [],
    };
  }

  // 11. Saudacoes e ajuda
  if (/^(?:oi|olá|ola|bom dia|boa tarde|boa noite|e ai|e aí)/i.test(lower)) {
    return {
      reply:
        "Oi! Posso controlar seu Spotify, ver o clima, horas, calcular, iniciar timers, agendar eventos ou registrar gastos.",
      executedTools: [],
    };
  }

  return {
    reply:
      'Modo Sem IA: tente "qual música está tocando", "tocar <música>", "pausar música", "próxima música", "clima", "que horas são", "15% de 240", "timer 60s", "resumo do dia" ou "gastei 45 almoço".',
    executedTools: [],
    matched: false,
  };
}
