const SECRET_PATTERNS: Array<[RegExp, string]> = [
  // Headers Authorization (Bearer / Basic)
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, "$1 [REDACTED]"],
  // Google / Gemini API keys
  [/\bAIza[0-9A-Za-z_-]{16,}\b/g, "[REDACTED_GOOGLE_KEY]"],
  // OpenAI / Anthropic / OpenRouter keys
  [/\bsk-(?:ant-|proj-|or-v1-|live-|test-)?[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_API_KEY]"],
  // Groq keys
  [/\bgsk_[A-Za-z0-9_-]{12,}\b/g, "[REDACTED_API_KEY]"],
  // Ciphertext do cofre DPAPI
  [/dpapi:v1:[A-Za-z0-9+/=]{8,}/g, "[REDACTED_VAULT]"],
  // Parâmetros / JSON sensíveis
  [
    /("(?:api[_-]?key|client[_-]?secret|access[_-]?token|refresh[_-]?token|password|secret|authorization|x-api-key|x-goog-api-key)"\s*:\s*")[^"]+(")/gi,
    "$1[REDACTED]$2",
  ],
  [
    /(\b(?:api[_-]?key|apikey|client[_-]?secret|access[_-]?token|refresh[_-]?token|password|token|x-api-key|x-goog-api-key)\s*[:=]\s*)([^\s&;,}"']+)/gi,
    "$1[REDACTED]",
  ],
];

/**
 * Remove chaves de API, tokens OAuth, senhas e blobs DPAPI de textos de log ou mensagens de erro.
 */
export function sanitizeSecretText(raw: string): string {
  if (!raw) return "";
  let out = raw;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : fallback;
  const cleaned = sanitizeSecretText(raw).trim();
  return cleaned || fallback;
}
