import {
  AI_PROVIDER_PRESETS,
  THINKING_LEVEL_META,
  type AiConfig,
} from "./aiConfig";
import {
  executeLocalTool,
  LOCAL_TOOL_DEFINITIONS,
} from "./localTools";

export type AssistantPhase = "thinking" | "typing";

export interface CloudAiResponse {
  reply: string;
  executedTools: string[];
  modelUsed: string;
}

const SYSTEM_PROMPT = `Você é o Sexta-Feira, um assistente pessoal desktop leve, objetivo e amigável em português do Brasil.
Você tem acesso a ferramentas locais reais do usuário (Agenda, Treinos, Financeiro, Timer da Ilha e Clima Open-Meteo).
Sempre que o usuário pedir para consultar seu dia, agendar algo, registrar gastos/receitas/aportes, criar treinos, iniciar timer ou ver o clima, use as ferramentas disponíveis em vez de inventar dados.
Responda de forma clara, concisa e natural em português (ideal para leitura rápida na Ilha Dinâmica).`;

const MAX_TOOL_ROUNDS = 3;

function buildThinkingSystemHint(level: AiConfig["thinkingLevel"]): string {
  if (level === "high") {
    return `${SYSTEM_PROMPT}\nAnalise cuidadosamente todos os detalhes e dependências antes de responder.`;
  }
  if (level === "medium") {
    return `${SYSTEM_PROMPT}\nEquilibre precisão e objetividade.`;
  }
  return `${SYSTEM_PROMPT}\nSeja direto e rápido na resposta.`;
}

async function runGeminiProvider(
  prompt: string,
  config: AiConfig,
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const contents: Array<Record<string, unknown>> = [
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

  const thinkingBudget = THINKING_LEVEL_META[config.thinkingLevel].geminiBudget;
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    onPhase?.("thinking", round === 0 ? `Pensando (${config.model})...` : "Consolidando resultado...");

    const body: Record<string, unknown> = {
      systemInstruction: { parts: [{ text: buildThinkingSystemHint(config.thinkingLevel) }] },
      contents,
      tools,
      generationConfig: {
        temperature: 0.4,
        thinkingConfig: { thinkingBudget },
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Erro Gemini (${res.status}): ${errText.slice(0, 140)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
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
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const baseUrl =
    config.provider === "custom"
      ? config.customBaseUrl.replace(/\/+$/, "")
      : "https://api.openai.com/v1";
  const endpoint = `${baseUrl}/chat/completions`;

  const messages: Array<Record<string, unknown>> = [
    { role: "system", content: buildThinkingSystemHint(config.thinkingLevel) },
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

  const isReasoningModel = /^(?:o1|o3|o4)/i.test(config.model);
  const executedTools: string[] = [];

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    onPhase?.("thinking", round === 0 ? `Pensando (${config.model})...` : "Consolidando resultado...");

    const body: Record<string, unknown> = {
      model: config.model,
      messages,
      tools,
      tool_choice: "auto",
    };

    if (isReasoningModel && config.thinkingLevel !== "off") {
      body.reasoning_effort = config.thinkingLevel;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Erro ${AI_PROVIDER_PRESETS[config.provider].shortLabel} (${res.status}): ${errText.slice(0, 140)}`);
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
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const endpoint = "https://api.anthropic.com/v1/messages";
  const messages: Array<Record<string, unknown>> = [{ role: "user", content: prompt }];

  const tools = LOCAL_TOOL_DEFINITIONS.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: t.parameters,
  }));

  const anthropicBudget = THINKING_LEVEL_META[config.thinkingLevel].anthropicBudget;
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

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey.trim(),
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => res.statusText);
      throw new Error(`Erro Claude (${res.status}): ${errText.slice(0, 140)}`);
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
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<CloudAiResponse> {
  const preset = AI_PROVIDER_PRESETS[config.provider];
  if (preset.requiresKey && !config.apiKey.trim()) {
    throw new Error(
      `Configure sua chave de API do ${preset.label} em Hub → Configurações (ou alterne para o Modo Sem IA).`
    );
  }

  if (config.provider === "gemini") {
    return runGeminiProvider(prompt, config, onPhase);
  }
  if (config.provider === "anthropic") {
    return runAnthropicProvider(prompt, config, onPhase);
  }
  return runOpenAiCompatibleProvider(prompt, config, onPhase);
}
