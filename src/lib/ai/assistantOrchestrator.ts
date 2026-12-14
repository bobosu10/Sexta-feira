import type { HubTabId } from "@/lib/tauriBridge";
import { useAiActivityStore } from "@/stores/aiActivityStore";
import { AI_PROVIDER_PRESETS, type AiConfig } from "./aiConfig";
import {
  appendAiChatMessage,
  listRecentAiChatMessages,
  toConversationTurns,
} from "./aiHistoryDb";
import {
  AiDiagnosticError,
  isNetworkError,
  runCloudAiQuery,
  type AssistantPhase,
} from "./cloudAiEngine";
import { runNoAiCommand } from "./noAiEngine";

export interface AssistantQueryResult {
  reply: string;
  actionTab?: HubTabId;
  executedTools: string[];
  modeUsed: "no-ai" | "cloud-ai";
  fallbackUsed?: boolean;
  fallbackReason?: string;
}

async function executeFallbackNoAi(
  prompt: string,
  config: AiConfig,
  reason: string,
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<AssistantQueryResult> {
  onPhase?.("thinking", "Alternando para o Modo Sem IA (local)...");
  const res = await runNoAiCommand(prompt, { weatherCity: config.weatherCity });
  onPhase?.("typing", "Compondo resposta local...");

  const finalReply =
    res.matched === false
      ? `${reason} Comandos locais disponíveis: "qual música está tocando", "clima", "resumo do dia", "timer 60s" ou "gastei 45 almoço".`
      : res.reply;

  useAiActivityStore.getState().finishTask(finalReply, false);

  await appendAiChatMessage({
    role: "assistant",
    content: finalReply,
    provider: "no-ai-fallback",
    model: "local",
    executedTools: res.executedTools,
  }).catch(() => undefined);

  return {
    reply: finalReply,
    actionTab: res.actionTab,
    executedTools: res.executedTools,
    modeUsed: "no-ai",
    fallbackUsed: true,
    fallbackReason: reason,
  };
}

export async function runAssistantQuery(
  prompt: string,
  config: AiConfig,
  onPhase?: (phase: AssistantPhase, message?: string) => void
): Promise<AssistantQueryResult> {
  const providerLabel =
    config.assistantMode === "cloud-ai"
      ? AI_PROVIDER_PRESETS[config.provider].shortLabel
      : "Sem IA";

  useAiActivityStore.getState().beginTask(prompt, providerLabel);

  onPhase?.(
    "thinking",
    config.assistantMode === "cloud-ai"
      ? `Pensando (${config.model})...`
      : `Processando: "${prompt}"`
  );

  // Carrega histórico recente ANTES de gravar a nova pergunta do usuário
  const previousEntries = await listRecentAiChatMessages(8).catch(() => []);
  const historyTurns = toConversationTurns(previousEntries);

  await appendAiChatMessage({
    role: "user",
    content: prompt,
    provider: config.assistantMode === "cloud-ai" ? config.provider : "no-ai",
    model: config.assistantMode === "cloud-ai" ? config.model : "local",
  }).catch(() => undefined);

  try {
    if (config.assistantMode === "no-ai") {
      const res = await runNoAiCommand(prompt, { weatherCity: config.weatherCity });
      onPhase?.("typing", "Compondo resposta...");
      useAiActivityStore.getState().finishTask(res.reply, false);

      await appendAiChatMessage({
        role: "assistant",
        content: res.reply,
        provider: "no-ai",
        model: "local",
        executedTools: res.executedTools,
      }).catch(() => undefined);

      return {
        reply: res.reply,
        actionTab: res.actionTab,
        executedTools: res.executedTools,
        modeUsed: "no-ai",
      };
    }

    const preset = AI_PROVIDER_PRESETS[config.provider];
    if (preset.requiresKey && !config.apiKey.trim()) {
      return await executeFallbackNoAi(
        prompt,
        config,
        `Chave de API do ${preset.shortLabel} não configurada; respondido via Modo Sem IA.`,
        onPhase
      );
    }

    const res = await runCloudAiQuery(prompt, config, onPhase, historyTurns);
    useAiActivityStore.getState().finishTask(res.reply, false);

    await appendAiChatMessage({
      role: "assistant",
      content: res.reply,
      provider: config.provider,
      model: res.modelUsed,
      executedTools: res.executedTools,
    }).catch(() => undefined);

    return {
      reply: res.reply,
      executedTools: res.executedTools,
      modeUsed: "cloud-ai",
    };
  } catch (err) {
    // Fallback transparente para o Modo Sem IA quando offline ou provedor inacessível
    if (
      config.assistantMode === "cloud-ai" &&
      (isNetworkError(err) || (err instanceof AiDiagnosticError && err.kind === "missing_key"))
    ) {
      const reason =
        err instanceof Error
          ? `${err.message} Respondido localmente via Modo Sem IA.`
          : "Sem conexão; respondido localmente via Modo Sem IA.";
      return await executeFallbackNoAi(prompt, config, reason, onPhase);
    }

    const msg = err instanceof Error ? err.message : "Erro ao processar solicitação.";
    useAiActivityStore.getState().finishTask(msg, true);
    throw err;
  }
}
