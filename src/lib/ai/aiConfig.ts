import { getSetting, setSetting } from "@/lib/database";
import type { AssistantMode } from "@/stores/assistantStore";

export type AiProviderId = "gemini" | "openai" | "anthropic" | "custom";
export type ThinkingLevel = "off" | "low" | "medium" | "high";

export type AiProviderApiKeys = Record<AiProviderId, string>;

export interface AiConfig {
  assistantMode: AssistantMode;
  provider: AiProviderId;
  model: string;
  thinkingLevel: ThinkingLevel;
  /** Chave ativa do provedor atual (mantida em sincronia com apiKeys[provider]) */
  apiKey: string;
  /** Chaves individuais salvas por provedor (evita perder a chave ao trocar entre Gemini, OpenAI, Claude e Custom) */
  apiKeys?: AiProviderApiKeys;
  customBaseUrl: string;
  weatherCity: string;
  voiceOutputEnabled: boolean;
}

export interface ProviderPreset {
  id: AiProviderId;
  label: string;
  shortLabel: string;
  models: Array<{ id: string; label: string }>;
  defaultModel: string;
  apiKeyPlaceholder: string;
  requiresKey: boolean;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, ProviderPreset> = {
  gemini: {
    id: "gemini",
    label: "Google Gemini",
    shortLabel: "Gemini",
    defaultModel: "gemini-2.5-flash",
    apiKeyPlaceholder: "AIza...",
    requiresKey: true,
    models: [
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite" },
    ],
  },
  openai: {
    id: "openai",
    label: "OpenAI",
    shortLabel: "OpenAI",
    defaultModel: "gpt-4.1-mini",
    apiKeyPlaceholder: "sk-...",
    requiresKey: true,
    models: [
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "o3-mini", label: "o3-mini (Reasoning)" },
      { id: "gpt-4o-mini", label: "GPT-4o Mini" },
    ],
  },
  anthropic: {
    id: "anthropic",
    label: "Anthropic Claude",
    shortLabel: "Claude",
    defaultModel: "claude-sonnet-4-20250514",
    apiKeyPlaceholder: "sk-ant-...",
    requiresKey: true,
    models: [
      { id: "claude-sonnet-4-20250514", label: "Claude Sonnet 4" },
      { id: "claude-3-7-sonnet-20250219", label: "Claude 3.7 Sonnet" },
      { id: "claude-3-5-haiku-20241022", label: "Claude 3.5 Haiku" },
    ],
  },
  custom: {
    id: "custom",
    label: "OpenAI-Compatível (OpenRouter / Ollama / Groq)",
    shortLabel: "Custom",
    defaultModel: "openrouter/free",
    apiKeyPlaceholder: "sk-or-... / gsk_... (opcional para Ollama local)",
    requiresKey: false,
    models: [
      { id: "openrouter/free", label: "OpenRouter Auto (Grátis)" },
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B" },
      { id: "qwen2.5:14b", label: "Qwen 2.5 14B (Local)" },
    ],
  },
};

export const AI_PROVIDER_ORDER: AiProviderId[] = ["gemini", "openai", "anthropic", "custom"];

export const EMPTY_PROVIDER_API_KEYS: AiProviderApiKeys = {
  gemini: "",
  openai: "",
  anthropic: "",
  custom: "",
};

export const THINKING_LEVEL_META: Record<
  ThinkingLevel,
  { label: string; short: string; geminiBudget: number; anthropicBudget: number }
> = {
  off: { label: "Desligado", short: "Off", geminiBudget: 0, anthropicBudget: 0 },
  low: { label: "Baixo", short: "Baixo", geminiBudget: 1024, anthropicBudget: 1024 },
  medium: { label: "Médio", short: "Médio", geminiBudget: 4096, anthropicBudget: 4096 },
  high: { label: "Alto", short: "Alto", geminiBudget: 10240, anthropicBudget: 10240 },
};

export const THINKING_LEVEL_ORDER: ThinkingLevel[] = ["off", "low", "medium", "high"];

export const DEFAULT_AI_CONFIG: AiConfig = {
  assistantMode: "no-ai",
  provider: "gemini",
  model: "gemini-2.5-flash",
  thinkingLevel: "medium",
  apiKey: "",
  apiKeys: { ...EMPTY_PROVIDER_API_KEYS },
  customBaseUrl: "http://localhost:11434/v1",
  weatherCity: "São Paulo",
  voiceOutputEnabled: false,
};

export function normalizeProvider(raw: string): AiProviderId {
  if (raw === "gemini" || raw === "openai" || raw === "anthropic" || raw === "custom") {
    return raw;
  }
  return "gemini";
}

export function normalizeThinkingLevel(raw: string): ThinkingLevel {
  if (raw === "off" || raw === "low" || raw === "medium" || raw === "high") {
    return raw;
  }
  return "medium";
}

export function getProviderApiKey(config: AiConfig, provider: AiProviderId): string {
  const mapped = config.apiKeys?.[provider];
  if (typeof mapped === "string" && mapped.length > 0) return mapped;
  return config.provider === provider ? config.apiKey : "";
}

function providerKeySettingName(provider: AiProviderId): string {
  return `ai_api_key_${provider}`;
}

export async function loadAiConfig(): Promise<AiConfig> {
  const [
    assistantMode,
    providerRaw,
    model,
    thinkingRaw,
    legacyApiKey,
    geminiKey,
    openaiKey,
    anthropicKey,
    customKey,
    customBaseUrl,
    weatherCity,
    voiceOutput,
  ] = await Promise.all([
    getSetting("assistantMode", DEFAULT_AI_CONFIG.assistantMode),
    getSetting("ai_provider", DEFAULT_AI_CONFIG.provider),
    getSetting("ai_model", DEFAULT_AI_CONFIG.model),
    getSetting("ai_thinking_level", DEFAULT_AI_CONFIG.thinkingLevel),
    getSetting("ai_api_key", ""),
    getSetting(providerKeySettingName("gemini"), ""),
    getSetting(providerKeySettingName("openai"), ""),
    getSetting(providerKeySettingName("anthropic"), ""),
    getSetting(providerKeySettingName("custom"), ""),
    getSetting("ai_custom_base_url", DEFAULT_AI_CONFIG.customBaseUrl),
    getSetting("weather_city", DEFAULT_AI_CONFIG.weatherCity),
    getSetting("voice_output_enabled", "false"),
  ]);

  const provider = normalizeProvider(providerRaw);
  const apiKeys: AiProviderApiKeys = {
    gemini: geminiKey,
    openai: openaiKey,
    anthropic: anthropicKey,
    custom: customKey,
  };

  // Migração transparente de chave legada (`ai_api_key`) para o provedor ativo
  if (!apiKeys[provider] && legacyApiKey) {
    apiKeys[provider] = legacyApiKey;
  }

  return {
    assistantMode: assistantMode === "cloud-ai" ? "cloud-ai" : "no-ai",
    provider,
    model: model || AI_PROVIDER_PRESETS[provider].defaultModel,
    thinkingLevel: normalizeThinkingLevel(thinkingRaw),
    apiKey: apiKeys[provider],
    apiKeys,
    customBaseUrl: customBaseUrl || DEFAULT_AI_CONFIG.customBaseUrl,
    weatherCity: weatherCity || DEFAULT_AI_CONFIG.weatherCity,
    voiceOutputEnabled: voiceOutput === "true",
  };
}

export async function saveAiConfig(partial: Partial<AiConfig>): Promise<void> {
  const writes: Array<Promise<void>> = [];
  if (partial.assistantMode !== undefined) {
    writes.push(setSetting("assistantMode", partial.assistantMode));
  }
  if (partial.provider !== undefined) {
    writes.push(setSetting("ai_provider", partial.provider));
  }
  if (partial.model !== undefined) {
    writes.push(setSetting("ai_model", partial.model));
  }
  if (partial.thinkingLevel !== undefined) {
    writes.push(setSetting("ai_thinking_level", partial.thinkingLevel));
  }
  if (partial.apiKeys !== undefined) {
    for (const pid of AI_PROVIDER_ORDER) {
      if (typeof partial.apiKeys[pid] === "string") {
        writes.push(setSetting(providerKeySettingName(pid), partial.apiKeys[pid]));
      }
    }
  }
  if (partial.apiKey !== undefined) {
    writes.push(setSetting("ai_api_key", partial.apiKey));
    if (partial.provider !== undefined) {
      writes.push(setSetting(providerKeySettingName(partial.provider), partial.apiKey));
    }
  }
  if (partial.customBaseUrl !== undefined) {
    writes.push(setSetting("ai_custom_base_url", partial.customBaseUrl));
  }
  if (partial.weatherCity !== undefined) {
    writes.push(setSetting("weather_city", partial.weatherCity));
  }
  if (partial.voiceOutputEnabled !== undefined) {
    writes.push(setSetting("voice_output_enabled", String(partial.voiceOutputEnabled)));
  }
  await Promise.all(writes);
}
