import { invoke } from "@tauri-apps/api/core";
import { isTauriRuntime } from "@/lib/tauriBridge";

export const DPAPI_SECRET_PREFIX = "dpapi:v1:";

export const SENSITIVE_SETTING_KEYS: ReadonlySet<string> = new Set([
  "ai_api_key",
  "ai_api_key_gemini",
  "ai_api_key_openai",
  "ai_api_key_anthropic",
  "ai_api_key_custom",
  "spotify_access_token",
  "spotify_refresh_token",
  "auth_google_oauth_client_secret",
  "finance_open_finance_config",
  "whatsapp_gowa_password",
  "whatsapp_bridge_api_key",
]);

const SENSITIVE_SETTING_PREFIXES = ["email_secret_"] as const;

export function isSensitiveSettingKey(key: string): boolean {
  if (SENSITIVE_SETTING_KEYS.has(key)) return true;
  return SENSITIVE_SETTING_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function isEncryptedSecretValue(value: string): boolean {
  return value.startsWith(DPAPI_SECRET_PREFIX);
}

/**
 * Criptografa um segredo usando Windows DPAPI no backend Rust (vinculado ao usuário do Windows).
 * Em modo preview/testes (sem Tauri runtime), retorna o valor inalterado sem quebrar o fluxo.
 */
export async function protectSecretValue(plaintext: string): Promise<string> {
  if (!plaintext) return "";
  if (isEncryptedSecretValue(plaintext)) return plaintext;
  if (!isTauriRuntime()) return plaintext;
  return invoke<string>("vault_protect_secret", { plaintext });
}

/**
 * Descriptografa um segredo protegido via Windows DPAPI no backend Rust.
 * Valores legados em texto simples são devolvidos para migração transparente.
 */
export async function unprotectSecretValue(stored: string): Promise<string> {
  if (!stored) return "";
  if (!isEncryptedSecretValue(stored)) return stored;
  if (!isTauriRuntime()) return stored;
  return invoke<string>("vault_unprotect_secret", { ciphertext: stored });
}
