import type { HubTabId } from "@/lib/tauriBridge";
import { useAiActivityStore } from "@/stores/aiActivityStore";
import { AI_PROVIDER_PRESETS, type AiConfig } from "./aiConfig";
import { runCloudAiQuery, type AssistantPhase } from "./cloudAiEngine";
import { runNoAiCommand } from "./noAiEngine";

export interface AssistantQueryResult {
  reply: string;
  actionTab?: HubTabId;
  executedTools: string[];
  modeUsed: "no-ai" | "cloud-ai";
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

  try {
    if (config.assistantMode === "no-ai") {
      const res = await runNoAiCommand(prompt, { weatherCity: config.weatherCity });
      onPhase?.("typing", "Compondo resposta...");
      useAiActivityStore.getState().finishTask(res.reply, false);
      return {
        reply: res.reply,
        actionTab: res.actionTab,
        executedTools: res.executedTools,
        modeUsed: "no-ai",
      };
    }

    const res = await runCloudAiQuery(prompt, config, onPhase);
    useAiActivityStore.getState().finishTask(res.reply, false);
    return {
      reply: res.reply,
      executedTools: res.executedTools,
      modeUsed: "cloud-ai",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao processar solicitação.";
    useAiActivityStore.getState().finishTask(msg, true);
    throw err;
  }
}
