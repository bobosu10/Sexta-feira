export const MAX_BANK_STATEMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_BANK_STATEMENT_TRANSACTIONS = 5_000;

export interface SafeUrlOptions {
  /** Permite http:// apenas em loopback (127.0.0.1 / localhost). Padrão: false */
  allowHttpLoopback?: boolean;
  /** Exige exclusivamente loopback (127.0.0.1 / localhost). Usado no GOWA local. */
  loopbackOnly?: boolean;
  label?: string;
}

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "127.0.0.1" || lower === "localhost" || lower === "[::1]" || lower === "::1";
}

function isBlockedMetadataOrZeroHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "0.0.0.0" ||
    lower === "169.254.169.254" ||
    lower.startsWith("169.254.") ||
    lower === "metadata.google.internal" ||
    lower === "metadata.goog"
  );
}

/**
 * Valida URLs HTTP/HTTPS contra SSRF, protocolos perigosos (file:, javascript:, data:),
 * credenciais embutidas na URL e tráfego externo em texto claro (http://).
 */
export function validateSafeHttpUrl(rawUrl: string, options: SafeUrlOptions = {}): string {
  const label = options.label ?? "URL";
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error(`${label} não pode ficar vazia.`);
  }
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    throw new Error(`${label} contém caracteres de controle inválidos.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`${label} inválida. Informe uma URL completa (ex.: https://...).`);
  }

  if (parsed.username || parsed.password) {
    throw new Error(`${label} não deve conter credenciais embutidas no endereço.`);
  }

  const host = parsed.hostname;
  if (!host || isBlockedMetadataOrZeroHost(host)) {
    throw new Error(`${label} aponta para um host bloqueado por segurança.`);
  }

  const loopback = isLoopbackHost(host);
  if (options.loopbackOnly && !loopback) {
    throw new Error(`${label} deve apontar apenas para loopback local (127.0.0.1 ou localhost).`);
  }

  if (parsed.protocol === "https:") {
    return trimmed.replace(/\/+$/, "");
  }

  if (parsed.protocol === "http:" && (options.allowHttpLoopback || options.loopbackOnly) && loopback) {
    return trimmed.replace(/\/+$/, "");
  }

  throw new Error(
    options.allowHttpLoopback
      ? `${label} deve usar HTTPS (ou HTTP apenas em localhost/127.0.0.1).`
      : `${label} deve usar protocolo seguro HTTPS.`
  );
}

/**
 * Higieniza textos vindos de arquivos externos (OFX/CSV, e-mails, APIs externas):
 * remove scripts/HTML residual, caracteres de controle e prefixos de CSV formula injection.
 */
export function sanitizeExternalText(input: string, maxLength = 240): string {
  if (!input) return "";
  let cleaned = input
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Neutraliza CSV Formula Injection (=CMD, +SUM, @SUM no início de células importadas)
  if (/^[=+@]/.test(cleaned)) {
    cleaned = cleaned.replace(/^[=+@]+/, "").trim();
  }

  if (cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength).trim();
  }
  return cleaned;
}

export function assertStatementSizeWithinLimit(
  content: string,
  maxBytes = MAX_BANK_STATEMENT_BYTES
): void {
  const approxBytes = new TextEncoder().encode(content).byteLength;
  if (approxBytes > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new Error(`O arquivo de extrato excede o limite de segurança de ${mb} MB.`);
  }
}
