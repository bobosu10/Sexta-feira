export interface GowaConnectionConfig {
  gowaUrl: string;
  gowaUsername: string;
  gowaPassword: string;
  gowaDeviceId: string;
}

export interface GowaStatusInfo {
  reachable: boolean;
  connected: boolean;
  connectedAs: string | null;
  deviceId: string | null;
  detail: string;
}

export interface GowaChatThread {
  jid: string;
  name: string;
  phone: string;
  lastMessage: string;
  lastMessageAt: string | null;
  unreadCount: number;
  isGroup: boolean;
}

export interface GowaThreadMessage {
  id: string;
  fromMe: boolean;
  senderName: string;
  body: string;
  timestamp: string;
}

export interface GowaContactItem {
  jid: string;
  name: string;
  phone: string;
}

export interface GowaQrResult {
  qrLink: string | null;
  qrDurationSec: number;
}

function buildHeaders(config: GowaConnectionConfig, json = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (json) headers["Content-Type"] = "application/json";
  if (config.gowaDeviceId.trim()) {
    headers["X-Device-Id"] = config.gowaDeviceId.trim();
  }
  if (config.gowaUsername.trim() || config.gowaPassword.trim()) {
    const raw = `${config.gowaUsername.trim()}:${config.gowaPassword}`;
    headers.Authorization = `Basic ${btoa(raw)}`;
  }
  return headers;
}

function cleanBaseUrl(url: string): string {
  return (url.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

function extractPhoneFromJid(jid: string): string {
  return jid.split("@")[0]?.split(":")[0]?.replace(/\D+/g, "") ?? "";
}

function unwrapResults(payload: unknown): unknown {
  if (!payload || typeof payload !== "object") return payload;
  const obj = payload as Record<string, unknown>;
  if (obj.results !== undefined) return obj.results;
  if (obj.data !== undefined) return obj.data;
  return payload;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return 0;
}

/**
 * Formata timestamp ISO/epoch para rótulo curto estilo notch ("agora", "4 min", "2 h").
 */
export function formatRelativeChatTime(isoOrEpoch: string | null | undefined): string {
  if (!isoOrEpoch) return "";
  const parsed = Number.isFinite(Number(isoOrEpoch))
    ? Number(isoOrEpoch) > 1e12
      ? Number(isoOrEpoch)
      : Number(isoOrEpoch) * 1000
    : Date.parse(isoOrEpoch);

  if (!Number.isFinite(parsed)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSec < 60) return "agora";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} d`;
}

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 4500
): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...init, signal: controller.signal }).finally(() => {
    window.clearTimeout(id);
  });
}

/**
 * Verifica status da conexão no gateway GOWA local (`/app/devices` com fallback `/devices`).
 */
export async function checkGowaStatus(config: GowaConnectionConfig): Promise<GowaStatusInfo> {
  const base = cleanBaseUrl(config.gowaUrl);
  const headers = buildHeaders(config);

  const endpoints = [`${base}/app/devices`, `${base}/devices`];
  let lastError = `Gateway GOWA não detectado em ${base}.`;
  let anyReachable = false;

  for (const url of endpoints) {
    try {
      const res = await fetchWithTimeout(url, { method: "GET", headers }, 4000);
      anyReachable = true;
      if (!res.ok) {
        lastError = `GOWA respondeu HTTP ${res.status} em ${base}.`;
        continue;
      }

      const json = (await res.json()) as unknown;
      const unwrapped = unwrapResults(json);
      const list = Array.isArray(unwrapped)
        ? unwrapped
        : unwrapped && typeof unwrapped === "object" && Array.isArray((unwrapped as Record<string, unknown>).devices)
          ? ((unwrapped as Record<string, unknown>).devices as unknown[])
          : [];

      if (list.length > 0) {
        const first = list[0] as Record<string, unknown>;
        const name = pickString(first, ["name", "push_name", "display_name", "device", "jid"]);
        const deviceId = pickString(first, ["id", "device", "device_id", "jid"]) || null;
        return {
          reachable: true,
          connected: true,
          connectedAs: name || "WhatsApp",
          deviceId,
          detail: "Gateway GOWA local conectado.",
        };
      }

      return {
        reachable: true,
        connected: false,
        connectedAs: null,
        deviceId: null,
        detail: "GOWA ativo, mas nenhuma conta WhatsApp pareada ainda.",
      };
    } catch {
      lastError = `Gateway GOWA não está rodando em ${base}.`;
    }
  }

  return {
    reachable: anyReachable,
    connected: false,
    connectedAs: null,
    deviceId: null,
    detail: lastError,
  };
}

/**
 * Solicita QR Code de pareamento via GOWA (`GET /app/login`), criando dispositivo se necessário (GOWA v8-v10).
 */
export async function requestGowaQrLogin(config: GowaConnectionConfig): Promise<GowaQrResult> {
  const base = cleanBaseUrl(config.gowaUrl);
  let effectiveConfig = config;

  const tryFetchQr = async (cfg: GowaConnectionConfig) => {
    try {
      return await fetchWithTimeout(`${base}/app/login`, {
        method: "GET",
        headers: buildHeaders(cfg),
      }, 8000);
    } catch {
      throw new Error(
        `Não foi possível conectar ao GOWA em ${base}. Verifique se o gateway está instalado e rodando.`
      );
    }
  };

  let res = await tryFetchQr(effectiveConfig);

  // No GOWA v8–v10 multi-dispositivo, se não houver device cadastrado ainda, cria um automaticamente
  if (!res.ok && (res.status === 400 || res.status === 404)) {
    try {
      const createRes = await fetchWithTimeout(
        `${base}/devices`,
        {
          method: "POST",
          headers: buildHeaders(effectiveConfig, true),
          body: JSON.stringify({ id: effectiveConfig.gowaDeviceId.trim() || "sexta-feira" }),
        },
        5000
      );
      if (createRes.ok) {
        const createdJson = (await createRes.json()) as unknown;
        const createdObj = unwrapResults(createdJson) as Record<string, unknown> | null;
        const newId =
          (createdObj ? pickString(createdObj, ["id", "device_id"]) : "") ||
          effectiveConfig.gowaDeviceId.trim() ||
          "sexta-feira";
        effectiveConfig = { ...effectiveConfig, gowaDeviceId: newId };
        res = await tryFetchQr(effectiveConfig);
      }
    } catch {
      // Mantém resposta original para reportar o erro abaixo
    }
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Falha ao gerar QR Code no GOWA (HTTP ${res.status})${detail ? `: ${detail.slice(0, 140)}` : ""}.`
    );
  }

  const json = (await res.json()) as unknown;
  const unwrapped = unwrapResults(json) as Record<string, unknown> | null;
  const rawQr = unwrapped ? pickString(unwrapped, ["qr_link", "qr_image", "qr", "qr_code"]) : "";
  const qrLink = rawQr
    ? rawQr.startsWith("http") || rawQr.startsWith("data:")
      ? rawQr
      : `${base}/${rawQr.replace(/^\/+/, "")}`
    : null;
  const qrDurationSec = unwrapped ? pickNumber(unwrapped, ["qr_duration"]) || 30 : 30;
  return { qrLink, qrDurationSec };
}

/**
 * Lista conversas via GOWA (`GET /chats`), normalizando contador de não lidas e prévia.
 */
export async function fetchGowaChats(config: GowaConnectionConfig, limit = 30): Promise<GowaChatThread[]> {
  const base = cleanBaseUrl(config.gowaUrl);
  const res = await fetch(`${base}/chats?limit=${limit}`, {
    method: "GET",
    headers: buildHeaders(config),
  });
  if (!res.ok) {
    throw new Error(`Erro ao listar conversas no GOWA (HTTP ${res.status}).`);
  }

  const json = (await res.json()) as unknown;
  const unwrapped = unwrapResults(json);
  const rawList = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped && typeof unwrapped === "object"
      ? ((unwrapped as Record<string, unknown>).data as unknown[]) ??
        ((unwrapped as Record<string, unknown>).chats as unknown[]) ??
        []
      : [];

  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const jid = pickString(item, ["jid", "chat_jid", "id"]);
      const phone = pickString(item, ["phone"]) || extractPhoneFromJid(jid);
      const name = pickString(item, ["name", "push_name", "subject", "title"]) || phone || jid;
      const lastMessage =
        pickString(item, ["last_message", "last_message_text", "snippet", "preview"]) ||
        (item.last_message && typeof item.last_message === "object"
          ? pickString(item.last_message as Record<string, unknown>, ["content", "text", "body"])
          : "");
      const lastMessageAt =
        pickString(item, ["last_message_time", "updated_at", "timestamp"]) ||
        (typeof item.last_message_time === "number" ? String(item.last_message_time) : null);
      const unreadCount = Math.max(
        0,
        Math.round(pickNumber(item, ["unread_count", "unread", "unreadCount"]))
      );

      return {
        jid: jid || (phone ? `${phone}@s.whatsapp.net` : ""),
        name,
        phone,
        lastMessage,
        lastMessageAt,
        unreadCount,
        isGroup: jid.endsWith("@g.us"),
      };
    })
    .filter((c) => Boolean(c.jid || c.phone));
}

/**
 * Busca contatos sincronizados da conta via GOWA (`GET /user/my/contacts`).
 */
export async function fetchGowaContacts(config: GowaConnectionConfig): Promise<GowaContactItem[]> {
  const base = cleanBaseUrl(config.gowaUrl);
  const res = await fetch(`${base}/user/my/contacts`, {
    method: "GET",
    headers: buildHeaders(config),
  });
  if (!res.ok) return [];

  const json = (await res.json()) as unknown;
  const unwrapped = unwrapResults(json);
  const rawList = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped && typeof unwrapped === "object"
      ? ((unwrapped as Record<string, unknown>).data as unknown[]) ??
        ((unwrapped as Record<string, unknown>).contacts as unknown[]) ??
        []
      : [];

  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => {
      const jid = pickString(item, ["jid", "id"]);
      const phone = pickString(item, ["phone", "number"]) || extractPhoneFromJid(jid);
      const name = pickString(item, ["name", "full_name", "push_name", "first_name"]) || phone;
      return { jid: jid || `${phone}@s.whatsapp.net`, name, phone };
    })
    .filter((c) => Boolean(c.name && c.phone));
}

/**
 * Lê as mensagens recentes de uma conversa específica (`GET /chat/:jid/messages`).
 */
export async function fetchGowaChatMessages(
  config: GowaConnectionConfig,
  chatJid: string,
  limit = 15
): Promise<GowaThreadMessage[]> {
  const base = cleanBaseUrl(config.gowaUrl);
  const res = await fetch(`${base}/chat/${encodeURIComponent(chatJid)}/messages?limit=${limit}`, {
    method: "GET",
    headers: buildHeaders(config),
  });
  if (!res.ok) return [];

  const json = (await res.json()) as unknown;
  const unwrapped = unwrapResults(json);
  const rawList = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped && typeof unwrapped === "object"
      ? ((unwrapped as Record<string, unknown>).data as unknown[]) ??
        ((unwrapped as Record<string, unknown>).messages as unknown[]) ??
        []
      : [];

  return rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item, idx) => ({
      id: pickString(item, ["id", "message_id"]) || `msg_${idx}`,
      fromMe: Boolean(item.is_from_me ?? item.from_me ?? item.fromMe),
      senderName: pickString(item, ["sender_name", "push_name", "sender"]) || "",
      body: pickString(item, ["content", "text", "body", "message"]) || "[mídia]",
      timestamp: pickString(item, ["timestamp", "created_at"]) || "",
    }));
}

/**
 * Marca conversa como lida no GOWA (`POST /chat/:jid/read`).
 */
export async function markGowaChatAsRead(
  config: GowaConnectionConfig,
  chatJid: string
): Promise<boolean> {
  const base = cleanBaseUrl(config.gowaUrl);
  const res = await fetch(`${base}/chat/${encodeURIComponent(chatJid)}/read`, {
    method: "POST",
    headers: buildHeaders(config, true),
    body: JSON.stringify({ read: true }),
  });
  return res.ok;
}

/**
 * Envia mensagem de texto via GOWA (`POST /send/message`).
 */
export async function sendGowaTextMessage(
  config: GowaConnectionConfig,
  phoneOrJid: string,
  message: string
): Promise<void> {
  const base = cleanBaseUrl(config.gowaUrl);
  const res = await fetch(`${base}/send/message`, {
    method: "POST",
    headers: buildHeaders(config, true),
    body: JSON.stringify({
      phone: phoneOrJid,
      message,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      `Falha ao enviar via GOWA (HTTP ${res.status})${detail ? `: ${detail.slice(0, 120)}` : ""}.`
    );
  }
}
