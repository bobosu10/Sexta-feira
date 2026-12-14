import {
  cancelOpenRouterOAuth,
  listenOpenRouterOAuthCallback,
  openExternalUrl,
} from "@/lib/tauriBridge";
import type { AiProviderId } from "./aiConfig";

export const OPENROUTER_OAUTH_PORT = 43822;
export const OPENROUTER_REDIRECT_URI = `http://127.0.0.1:${OPENROUTER_OAUTH_PORT}/openrouter/callback`;

export const FREE_KEY_PORTALS = {
  gemini: "https://aistudio.google.com/apikey",
  groq: "https://console.groq.com/keys",
  openrouter: "https://openrouter.ai/keys",
} as const;

export interface DetectedApiKeyTarget {
  provider: AiProviderId;
  model: string;
  customBaseUrl?: string;
  label: string;
}

export interface LocalAiServerInfo {
  id: "ollama" | "lmstudio";
  label: string;
  baseUrl: string;
  models: string[];
}

/**
 * Detecta automaticamente o provedor, endpoint e modelo recomendado a partir do prefixo da chave colada.
 */
export function detectApiKeyProvider(rawKey: string): DetectedApiKeyTarget | null {
  const key = rawKey.trim();
  if (key.length < 10) return null;

  if (/^AIza[0-9A-Za-z_-]{10,}/.test(key)) {
    return {
      provider: "gemini",
      model: "gemini-2.5-flash",
      label: "Google Gemini",
    };
  }

  if (/^sk-ant-[0-9A-Za-z_-]{10,}/.test(key)) {
    return {
      provider: "anthropic",
      model: "claude-sonnet-4-20250514",
      label: "Anthropic Claude",
    };
  }

  if (/^gsk_[0-9A-Za-z_-]{10,}/.test(key)) {
    return {
      provider: "custom",
      customBaseUrl: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
      label: "Groq (Grátis)",
    };
  }

  if (/^sk-or-(?:v1-)?[0-9A-Za-z_-]{10,}/.test(key)) {
    return {
      provider: "custom",
      customBaseUrl: "https://openrouter.ai/api/v1",
      model: "openrouter/free",
      label: "OpenRouter",
    };
  }

  if (/^sk-[0-9A-Za-z_-]{12,}/.test(key)) {
    return {
      provider: "openai",
      model: "gpt-4.1-mini",
      label: "OpenAI",
    };
  }

  return null;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function generatePkceVerifier(): string {
  const bytes = new Uint8Array(48);
  crypto.getRandomValues(bytes);
  return base64UrlEncode(bytes);
}

async function createPkceChallengeS256(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

/**
 * Fluxo oficial OAuth 2.0 PKCE do OpenRouter em 1 clique:
 * abre o navegador -> usuário autoriza com Google/GitHub -> callback local no Rust -> troca por chave da API.
 */
export async function connectOpenRouterWithPkce(): Promise<{
  apiKey: string;
  baseUrl: string;
  defaultModel: string;
}> {
  const codeVerifier = generatePkceVerifier();
  const codeChallenge = await createPkceChallengeS256(codeVerifier);

  const authUrl =
    `https://openrouter.ai/auth?callback_url=${encodeURIComponent(OPENROUTER_REDIRECT_URI)}` +
    `&code_challenge=${encodeURIComponent(codeChallenge)}&code_challenge_method=S256`;

  const callbackPromise = listenOpenRouterOAuthCallback(OPENROUTER_OAUTH_PORT, 180);

  try {
    await openExternalUrl(authUrl);
  } catch (err) {
    await cancelOpenRouterOAuth();
    throw err;
  }

  const { code } = await callbackPromise;

  const exchangeRes = await fetch("https://openrouter.ai/api/v1/auth/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: codeVerifier,
      code_challenge_method: "S256",
    }),
  });

  if (!exchangeRes.ok) {
    const errText = await exchangeRes.text().catch(() => exchangeRes.statusText);
    throw new Error(`Falha ao concluir login no OpenRouter (${exchangeRes.status}): ${errText.slice(0, 140)}`);
  }

  const data = (await exchangeRes.json()) as { key?: string };
  if (!data.key?.trim()) {
    throw new Error("OpenRouter não retornou uma chave de API válida.");
  }

  return {
    apiKey: data.key.trim(),
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openrouter/free",
  };
}

async function fetchJsonWithShortTimeout<T>(url: string, timeoutMs = 1800): Promise<T | null> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer =
    controller && typeof window !== "undefined"
      ? window.setTimeout(() => controller.abort(), timeoutMs)
      : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
}

/**
 * Detecta servidores de IA locais rodando no Windows (Ollama e LM Studio) e lista seus modelos instalados.
 */
export async function detectLocalAiServers(): Promise<LocalAiServerInfo[]> {
  const [ollamaData, lmStudioData] = await Promise.all([
    fetchJsonWithShortTimeout<{ models?: Array<{ name?: string; model?: string }> }>(
      "http://127.0.0.1:11434/api/tags"
    ),
    fetchJsonWithShortTimeout<{ data?: Array<{ id?: string }> }>(
      "http://127.0.0.1:1234/v1/models"
    ),
  ]);

  const found: LocalAiServerInfo[] = [];

  if (ollamaData && Array.isArray(ollamaData.models)) {
    const models = ollamaData.models
      .map((m) => (m.name || m.model || "").trim())
      .filter(Boolean);
    found.push({
      id: "ollama",
      label: "Ollama (Local)",
      baseUrl: "http://127.0.0.1:11434/v1",
      models: models.length > 0 ? models : ["qwen2.5:14b"],
    });
  }

  if (lmStudioData && Array.isArray(lmStudioData.data)) {
    const models = lmStudioData.data.map((m) => (m.id || "").trim()).filter(Boolean);
    found.push({
      id: "lmstudio",
      label: "LM Studio (Local)",
      baseUrl: "http://127.0.0.1:1234/v1",
      models: models.length > 0 ? models : ["local-model"],
    });
  }

  return found;
}
