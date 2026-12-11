import type { HubTabId } from "@/lib/tauriBridge";
import type { AiConfig } from "./aiConfig";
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
  onPhase?.(
    "thinking",
    config.assistantMode === "cloud-ai"
      ? `Pensando (${config.model})...`
      : `Processando: "${prompt}"`
  );

  if (config.assistantMode === "no-ai") {
    const res = await runNoAiCommand(prompt, { weatherCity: config.weatherCity });
    onPhase?.("typing", "Compondo resposta...");
    return {
      reply: res.reply,
      actionTab: res.actionTab,
      executedTools: res.executedTools,
      modeUsed: "no-ai",
    };
  }

  const res = await runCloudAiQuery(prompt, config, onPhase);
  return {
    reply: res.reply,
    executedTools: res.executedTools,
    modeUsed: "cloud-ai",
  };
}
