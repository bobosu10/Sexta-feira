import {
  AI_PROVIDER_PRESETS,
  THINKING_LEVEL_META,
  type AiConfig,
  type AiProviderId,
} from "./aiConfig";
import {
  executeLocalTool,
  LOCAL_TOOL_DEFINITIONS,
} from "./localTools";
import { validateSafeHttpUrl } from "@/lib/security/inputGuards";
import { sanitizeSecretText } from "@/lib/security/sanitize";

export type AssistantPhase = "thinking" | "typing";

export type AiErrorKind =
  | "missing_key"
  | "auth"
  | "quota"
  | "model_not_found"
  | "network"
  | "bad_request"
  | "server"
  | "unknown";

export class AiDiagnosticError extends Error {
  readonly kind: AiErrorKind;
  readonly status?: number;
  readonly provider: AiProviderId;

  constructor(message: string, kind: AiErrorKind, provider: AiProviderId, status?: number) {
    super(message);
    this.name = "AiDiagnosticError";
    this.kind = kind;
    this.provider = provider;
    this.status = status;
  }
}

export interface AiConversationTurn {
  role: "user" | "assistant";
  content: string;
}

export interface CloudAiResponse {
  reply: string;
  executedTools: string[];
  modelUsed: string;
}

export interface AiConnectionTestResult {
  ok: boolean;
  providerLabel: string;
  model: string;
  latencyMs: number;
  message: string;
  errorKind?: AiErrorKind;
}

const SYSTEM_PROMPT = `Você é a Sexta-Feira, uma assistente pessoal desktop leve, objetiva e amigável em português do Brasil.
Você tem acesso a ferramentas locais reais do usuário (Agenda, Treinos, Financeiro, Timer da Ilha, Spotify, WhatsApp e Clima Open-Meteo).
Sempre que o usuário pedir para consultar seu dia, agendar algo, registrar gastos/receitas/aportes, criar treinos, iniciar timer, controlar música, enviar WhatsApp ou ver o clima, use as ferramentas disponíveis em vez de inventar dados.
Responda de forma clara, concisa e natural em português (ideal para leitura rápida na Ilha Dinâmica).`;

const MAX_TOOL_ROUNDS = 4;

export function supportsAnthropicExtendedThinking(model: string): boolean {
  const lower = model.trim().toLowerCase();
  return (
    lower.includes("claude-sonnet-4") ||
    lower.includes("claude-opus-4") ||
    lower.includes("claude-3-7-sonnet") ||
    lower.includes("claude-4")
  );
}

export function isOpenAiReasoningModel(model: string): boolean {
  const lower = model.trim().toLowerCase();
  return /^(?:o1|o3|o4|gpt-5)/i.test(lower) || lower.includes("deepseek-reasoner");
}

export function resolveGeminiThinkingConfig(
  model: string,
  level: AiConfig["thinkingLevel"]
): { thinkingBudget: number } | null {
  const lower = model.trim().toLowerCase();
  // Modelos Gemini 2.5 suportam thinkingConfig; 2.5 Pro exige budget >= 128 (não aceita 0)
  if (!lower.includes("2.5") && !lower.includes("thinking") && !lower.includes("3")) {
    return null;
  }
  const budget = THINKING_LEVEL_META[level].geminiBudget;
  if (lower.includes("2.5-pro") && budget === 0) {
    return { thinkingBudget: 128 };
  }
  return { thinkingBudget: budget };
}

function extractApiErrorDetail(rawText: string): string {
  const trimmed = sanitizeSecretText(rawText.trim());
  if (!trimmed) return "";
  try {
    const parsed = JSON.parse(trimmed) as {
      error?: { message?: string } | string;
      message?: string;
    };
    if (typeof parsed.error === "string") return sanitizeSecretText(parsed.error).slice(0, 160);
    if (parsed.error?.message) return sanitizeSecretText(parsed.error.message).slice(0, 160);
    if (parsed.message) return sanitizeSecretText(parsed.message).slice(0, 160);
  } catch {
    // Texto simples
  }
  return trimmed.slice(0, 160);
}

export function classifyAiHttpError(
  provider: AiProviderId,
  status: number,
  rawBody: string
): AiDiagnosticError {
  const providerLabel = AI_PROVIDER_PRESETS[provider].shortLabel;
  const detail = extractApiErrorDetail(rawBody);
  const lower = detail.toLowerCase();

  if (status === 401 || status === 403 || lower.includes("api key") || lower.includes("invalid_api_key")) {
    return new AiDiagnosticError(
      `Chave de API inválida ou sem permissão no ${providerLabel} (HTTP ${status}). Verifique sua chave nas Configurações.`,
      "auth",
      provider,
      status
    );
  }

  if (
    status === 429 ||
    status === 402 ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("credit") ||
    lower.includes("insufficient")
  ) {
    return new AiDiagnosticError(
      `Cota esgotada ou limite de requisições atingido no ${providerLabel} (HTTP ${status}).`,
      "quota",
      provider,
      status
    );
  }

  if (status === 404 || lower.includes("not found") || lower.includes("model_not_found")) {
    return new AiDiagnosticError(
      `Modelo ou endpoint não encontrado no ${providerLabel} (HTTP ${status}). Confira o nome do modelo.`,
      "model_not_found",
      provider,
      status
    );
  }

  if (status >= 500) {
    return new AiDiagnosticError(
      `Serviço do ${providerLabel} temporariamente indisponível (HTTP ${status}). Tente novamente em instantes.`,
      "server",
      provider,
      status
    );
  }

  return new AiDiagnosticError(
    `Erro ${providerLabel} (${status}): ${detail || "requisição rejeitada pelo provedor."}`,
    status === 400 ? "bad_request" : "unknown",
    provider,
    status
  );
}

export function isNetworkError(err: unknown): boolean {
  if (err instanceof AiDiagnosticError) return err.kind === "network";
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === "AbortError" ||
    msg.includes("failed to fetch") ||
    msg.includes("networkerror") ||
    msg.includes("network error") ||
    msg.includes("load failed") ||
    msg.includes("offline") ||
    msg.includes("econnrefused") ||
    msg.includes("err_internet_disconnected")
  );
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  provider: AiProviderId,
  timeoutMs = 30_000
): Promise<Response> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller && typeof window !== "undefined"
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    return await fetch(url, controller ? { ...init, signal: controller.signal } : init);
  } catch (err) {
    if (isNetworkError(err)) {
      const label = AI_PROVIDER_PRESETS[provider].shortLabel;
      throw new AiDiagnosticError(
        `Sem conexão com o provedor ${label} (offline ou servidor inacessível).`,
        "network",
        provider
      );
    }
    throw err;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

function buildThinkingSystemHint(level: AiConfig["thinkingLevel"]): string {
  if (level === "high") {
    return `${SYSTEM_PROMPT}\nAnalise cuidadosamente todos os detalhes e dependências antes de responder.`;
  }
  if (level === "medium") {
    return `${SYSTEM_PROMPT}\nEquilibre precisão e objetividade.`;
  }
  return `${SYSTEM_PROMPT}\nSeja direto e rápido na resposta.`;
}

function normalizeCustomBaseUrl(raw: string): string {
  const clean = raw.trim().replace(/\/+$/, "");
  if (!clean) return "http://localhost:11434/v1";
  return validateSafeHttpUrl(clean, {
    allowHttpLoopback: true,
    label: "URL do provedor de IA",
  });
}

async function runGeminiProvider(
  prompt: string,
  config: AiConfig,
  history: AiConversationTurn[],
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;

  const contents: Array<Record<string, unknown>> = [
    ...history.map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    { role: "user", parts: [{ text: prompt }] },
  ];

  const tools = [
    {
      functionDeclarations: LOCAL_TOOL_DEFINITIONS.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters,
      })),
    },
  ];

  const thinkingConfig = resolveGeminiThinkingConfig(config.model, config.thinkingLevel);
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    onPhase?.("thinking", round === 0 ? `Pensando (${config.model})...` : "Consolidando resultado...");

    const generationConfig: Record<string, unknown> = {
      temperature: 0.4,
    };
    if (thinkingConfig) {
      generationConfig.thinkingConfig = thinkingConfig;
    }

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: buildThinkingSystemHint(config.thinkingLevel) }] },
      contents,
      tools,
      generationConfig,
    };

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey.trim(),
        },
        body: JSON.stringify(body),
      },
      "gemini"
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw classifyAiHttpError("gemini", res.status, errText);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            thought?: boolean;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
    };

    const parts = json.candidates?.[0]?.content?.parts ?? [];
    const functionCalls = parts.filter((p) => p.functionCall);

    if (functionCalls.length === 0) {
      onPhase?.("typing", "Finalizando resposta...");
      const text = parts
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("")
        .trim();
      return {
        reply: text || "Pronto! Operação concluída.",
        executedTools,
        modelUsed: config.model,
      };
    }

    contents.push({ role: "model", parts });

    const responseParts: Array<Record<string, unknown>> = [];
    for (const part of functionCalls) {
      const call = part.functionCall!;
      onPhase?.("thinking", `Executando ação: ${call.name}...`);
      const toolResult = await executeLocalTool(call.name, call.args ?? {}, {
        defaultCity: config.weatherCity,
        providerLabel: AI_PROVIDER_PRESETS.gemini.shortLabel,
      });
      executedTools.push(call.name);
      responseParts.push({
        functionResponse: {
          name: call.name,
          response: { ok: toolResult.ok, summary: toolResult.summary, data: toolResult.data ?? null },
        },
      });
    }

    contents.push({ role: "user", parts: responseParts });
  }

  return {
    reply: "Ações locais executadas com sucesso.",
    executedTools,
    modelUsed: config.model,
  };
}

async function runOpenAiCompatibleProvider(
  prompt: string,
  config: AiConfig,
  history: AiConversationTurn[],
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const baseUrl =
    config.provider === "custom"
      ? normalizeCustomBaseUrl(config.customBaseUrl)
      : "https://api.openai.com/v1";
  const endpoint = `${baseUrl}/chat/completions`;

  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: buildThinkingSystemHint(config.thinkingLevel) },
    ...history.map((turn) => ({ role: turn.role, content: turn.content })),
    { role: "user", content: prompt },
  ];

  const tools = LOCAL_TOOL_DEFINITIONS.map((t) => ({
    type: "function",
    function: {
      name: t.name,
      description: t.description,
      parameters: t.parameters,
    },
  }));

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  const reasoningModel = isOpenAiReasoningModel(config.model);
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    onPhase?.("thinking", round === 0 ? `Pensando (${config.model})...` : "Consolidando resultado...");

    const body: Record<string, unknown> = {
      model: config.model,
      messages,
      tools,
      tool_choice: "auto",
    };

    if (reasoningModel && config.thinkingLevel !== "off") {
      body.reasoning_effort = config.thinkingLevel;
    }

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      },
      config.provider
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw classifyAiHttpError(config.provider, res.status, errText);
    }

    const json = (await res.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = json.choices?.[0]?.message;
    const toolCalls = msg?.tool_calls ?? [];

    if (toolCalls.length === 0) {
      onPhase?.("typing", "Finalizando resposta...");
      return {
        reply: msg?.content?.trim() || "Pronto! Operação concluída.",
        executedTools,
        modelUsed: config.model,
      };
    }

    messages.push({
      role: "assistant",
      content: msg?.content ?? null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      onPhase?.("thinking", `Executando ação: ${tc.function.name}...`);
      let parsedArgs: Record<string, unknown> = {};
      try {
        parsedArgs = JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
      const toolResult = await executeLocalTool(tc.function.name, parsedArgs, {
        defaultCity: config.weatherCity,
        providerLabel: AI_PROVIDER_PRESETS[config.provider].shortLabel,
      });
      executedTools.push(tc.function.name);
      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(toolResult),
      });
    }
  }

  return {
    reply: "Ações locais executadas com sucesso.",
    executedTools,
    modelUsed: config.model,
  };
}

async function runAnthropicProvider(
  prompt: string,
  config: AiConfig,
  history: AiConversationTurn[],
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const endpoint = "https://api.anthropic.com/v1/messages";
  const messages: Array<Record<string, unknown>> = [
    ...history.map((turn) => ({ role: turn.role, content: turn.content })),
    { role: "user", content: prompt },
  ];

  const tools = LOCAL_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));

  const canThink = supportsAnthropicExtendedThinking(config.model);
  const anthropicBudget = canThink ? THINKING_LEVEL_META[config.thinkingLevel].anthropicBudget : 0;
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    onPhase?.("thinking", round === 0 ? `Pensando (${config.model})...` : "Consolidando resultado...");

    const body: Record<string, unknown> = {
      model: config.model,
      max_tokens: anthropicBudget > 0 ? anthropicBudget + 1024 : 1024,
      system: buildThinkingSystemHint(config.thinkingLevel),
      messages,
      tools,
    };

    if (anthropicBudget > 0) {
      body.thinking = { type: "enabled", budget_tokens: anthropicBudget };
    }

    const res = await fetchWithTimeout(
      endpoint,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey.trim(),
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify(body),
      },
      "anthropic"
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw classifyAiHttpError("anthropic", res.status, errText);
    }

    const json = (await res.json()) as {
      content?: Array<{
        type: string;
        text?: string;
        id?: string;
        name?: string;
        input?: Record<string, unknown>;
      }>;
    };

    const blocks = json.content ?? [];
    const toolUses = blocks.filter((b) => b.type === "tool_use");

    if (toolUses.length === 0) {
      onPhase?.("typing", "Finalizando resposta...");
      const text = blocks
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("")
        .trim();
      return {
        reply: text || "Pronto! Operação concluída.",
        executedTools,
        modelUsed: config.model,
      };
    }

    messages.push({ role: "assistant", content: blocks });

    const toolResults: Array<Record<string, unknown>> = [];
    for (const block of toolUses) {
      onPhase?.("thinking", `Executando ação: ${block.name}...`);
      const toolResult = await executeLocalTool(block.name ?? "", block.input ?? {}, {
        defaultCity: config.weatherCity,
        providerLabel: AI_PROVIDER_PRESETS.anthropic.shortLabel,
      });
      if (block.name) executedTools.push(block.name);
      toolResults.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: JSON.stringify(toolResult),
      });
    }

    messages.push({ role: "user", content: toolResults });
  }

  return {
    reply: "Ações locais executadas com sucesso.",
    executedTools,
    modelUsed: config.model,
  };
}

export async function runCloudAiQuery(
  prompt: string,
  config: AiConfig,
  onPhase?: (phase: AssistantPhase, message?: string) => void,
  history: AiConversationTurn[] = []
): Promise<CloudAiResponse> {
  const preset = AI_PROVIDER_PRESETS[config.provider];
  if (preset.requiresKey && !config.apiKey.trim()) {
    throw new AiDiagnosticError(
      `Configure sua chave de API do ${preset.label} em Hub → Configurações (ou alterne para o Modo Sem IA).`,
      "missing_key",
      config.provider
    );
  }

  if (config.provider === "gemini") {
    return runGeminiProvider(prompt, config, history, onPhase);
  }
  if (config.provider === "anthropic") {
    return runAnthropicProvider(prompt, config, history, onPhase);
  }
  return runOpenAiCompatibleProvider(prompt, config, history, onPhase);
}

/**
 * Testa a conexão real em 1 clique com o provedor selecionado (Gemini, OpenAI, Anthropic ou OpenAI-compatível),
 * medindo latência e retornando diagnóstico claro de chave, cota, modelo ou rede.
 */
export async function testAiConnection(config: AiConfig): Promise<AiConnectionTestResult> {
  const preset = AI_PROVIDER_PRESETS[config.provider];
  const model = config.model.trim() || preset.defaultModel;
  const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

  const elapsed = () =>
    Math.max(
      1,
      Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt)
    );

  if (preset.requiresKey && !config.apiKey.trim()) {
    return {
      ok: false,
      providerLabel: preset.label,
      model,
      latencyMs: elapsed(),
      errorKind: "missing_key",
      message: `Informe sua chave de API do ${preset.label} antes de testar a conexão.`,
    };
  }

  try {
    if (config.provider === "gemini") {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": config.apiKey.trim(),
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: "Responda apenas: OK" }] }],
            generationConfig: { maxOutputTokens: 16, temperature: 0 },
          }),
        },
        "gemini",
        12_000
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw classifyAiHttpError("gemini", res.status, errText);
      }
      const ms = elapsed();
      return {
        ok: true,
        providerLabel: preset.label,
        model,
        latencyMs: ms,
        message: `Conectado ao ${preset.label} (${model}) em ${ms} ms!`,
      };
    }

    if (config.provider === "anthropic") {
      const res = await fetchWithTimeout(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": config.apiKey.trim(),
            "anthropic-version": "2023-06-01",
            "anthropic-dangerous-direct-browser-access": "true",
          },
          body: JSON.stringify({
            model,
            max_tokens: 16,
            messages: [{ role: "user", content: "Responda apenas: OK" }],
          }),
        },
        "anthropic",
        12_000
      );
      if (!res.ok) {
        const errText = await res.text().catch(() => res.statusText);
        throw classifyAiHttpError("anthropic", res.status, errText);
      }
      const ms = elapsed();
      return {
        ok: true,
        providerLabel: preset.label,
        model,
        latencyMs: ms,
        message: `Conectado ao ${preset.label} (${model}) em ${ms} ms!`,
      };
    }

    const baseUrl =
      config.provider === "custom"
        ? normalizeCustomBaseUrl(config.customBaseUrl)
        : "https://api.openai.com/v1";
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    const body: Record<string, unknown> = {
      model,
      messages: [{ role: "user", content: "Responda apenas: OK" }],
    };
    if (!isOpenAiReasoningModel(model)) {
      body.max_tokens = 16;
    }

    const res = await fetchWithTimeout(
      `${baseUrl}/chat/completions`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      },
      config.provider,
      12_000
    );
    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw classifyAiHttpError(config.provider, res.status, errText);
    }

    const ms = elapsed();
    return {
      ok: true,
      providerLabel: preset.label,
      model,
      latencyMs: ms,
      message: `Conectado ao ${preset.label} (${model}) em ${ms} ms!`,
    };
  } catch (err) {
    const ms = elapsed();
    if (err instanceof AiDiagnosticError) {
      return {
        ok: false,
        providerLabel: preset.label,
        model,
        latencyMs: ms,
        errorKind: err.kind,
        message: err.message,
      };
    }
    return {
      ok: false,
      providerLabel: preset.label,
      model,
      latencyMs: ms,
      errorKind: isNetworkError(err) ? "network" : "unknown",
      message: err instanceof Error ? err.message : "Falha desconhecida ao testar conexão.",
    };
  }
}
