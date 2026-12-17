import { validateSafeHttpUrl } from "@/lib/security/inputGuards";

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
  deviceId: string | null;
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
  const candidate = (url.trim() || "http://127.0.0.1:3000").replace(/\/+$/, "");
  return validateSafeHttpUrl(candidate, {
    loopbackOnly: true,
    label: "URL do gateway GOWA",
  });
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

const WHATSAPP_READ_MAP_STORAGE_KEY = "sexta_feira_whatsapp_read_map";

function parseTimestampMs(isoOrEpoch: string | null | undefined): number {
  if (!isoOrEpoch) return 0;
  const num = Number(isoOrEpoch);
  if (Number.isFinite(num) && num > 0) {
    return num > 1e12 ? num : num * 1000;
  }
  const parsed = Date.parse(isoOrEpoch);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMediaLabel(mediaType: string): string {
  const norm = mediaType.trim().toLowerCase();
  if (!norm) return "[Mídia]";
  if (norm.includes("image") || norm.includes("photo")) return "[Foto]";
  if (norm.includes("video")) return "[Vídeo]";
  if (norm.includes("audio") || norm.includes("ptt") || norm.includes("voice")) return "[Áudio]";
  if (norm.includes("sticker")) return "[Figurinha]";
  if (norm.includes("doc") || norm.includes("pdf") || norm.includes("file")) return "[Documento]";
  return "[Mídia]";
}

export function loadWhatsAppReadMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(WHATSAPP_READ_MAP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return {};
    return parsed as Record<string, number>;
  } catch {
    return {};
  }
}

export function markWhatsAppReadLocally(chatJid: string, upToMs = Date.now()): void {
  if (!chatJid) return;
  try {
    const map = loadWhatsAppReadMap();
    map[chatJid] = Math.max(map[chatJid] ?? 0, upToMs);
    window.localStorage.setItem(WHATSAPP_READ_MAP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignora erro de storage
  }
}

/**
 * Formata timestamp ISO/epoch para rótulo curto estilo notch ("agora", "4 min", "2 h").
 */
export function formatRelativeChatTime(isoOrEpoch: string | null | undefined): string {
  const parsed = parseTimestampMs(isoOrEpoch);
  if (!parsed) return "";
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

function extractDeviceArray(unwrapped: unknown): Record<string, unknown>[] {
  const rawList = Array.isArray(unwrapped)
    ? unwrapped
    : unwrapped && typeof unwrapped === "object"
      ? ((unwrapped as Record<string, unknown>).data as unknown[]) ??
        ((unwrapped as Record<string, unknown>).devices as unknown[]) ??
        []
      : [];
  return rawList.filter((item): item is Record<string, unknown> =>
    Boolean(item && typeof item === "object")
  );
}

function isGowaDeviceLoggedIn(device: Record<string, unknown>): boolean {
  if (device.is_logged_in === true) return true;
  if (device.is_logged_in === false) return false;

  const state = pickString(device, ["state", "status"]).toLowerCase();
  const jid = pickString(device, ["jid", "device"]);
  if (state) {
    // No GOWA v10, `state: "connected"` ocorre durante a geração do QR Code antes do pareamento (sem JID e is_logged_in=false).
    // Só considera conta pareada quando explicitamente `logged_in` / `authenticated` ou com JID real vinculado.
    if (state === "logged_in" || state === "authenticated") return true;
    if ((state === "connected" || state === "online") && Boolean(jid)) return true;
    return false;
  }

  // Fallback para GOWA v6/v7 (/app/devices) que não envia campo `state` e só lista dispositivos pareados
  return Boolean(pickString(device, ["device", "jid", "name", "push_name"]));
}

/**
 * Verifica status da conexão no gateway GOWA local (`/devices` para GOWA v8-v10 com fallback `/app/devices`).
 */
export async function checkGowaStatus(config: GowaConnectionConfig): Promise<GowaStatusInfo> {
  const base = cleanBaseUrl(config.gowaUrl);
  const headers = buildHeaders(config);

  const endpoints = [`${base}/devices`, `${base}/app/devices`];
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
      const list = extractDeviceArray(unwrapped);

      if (list.length > 0) {
        const preferredId = config.gowaDeviceId.trim();
        const chosen =
          (preferredId
            ? list.find((d) => pickString(d, ["id", "device_id", "device"]) === preferredId)
            : null) ??
          list.find((d) => isGowaDeviceLoggedIn(d)) ??
          list[0];

        const deviceId = pickString(chosen, ["id", "device_id", "device", "jid"]) || null;
        let connected = isGowaDeviceLoggedIn(chosen);
        let jid = pickString(chosen, ["jid", "device"]);
        let name = pickString(chosen, ["display_name", "push_name", "name"]);

        // No GOWA v10 (que retorna campo `state`), `/devices/{id}/status` é a fonte definitiva (`is_logged_in` + `jid`),
        // evitando falso positivo quando `state` vira `"connected"` apenas ao gerar QR Code.
        const isV10MultiDevice = typeof chosen.state === "string" || typeof chosen.is_logged_in === "boolean";
        if (url.endsWith("/devices") && deviceId && (isV10MultiDevice || !connected)) {
          try {
            const stRes = await fetchWithTimeout(
              `${base}/devices/${encodeURIComponent(deviceId)}/status`,
              { method: "GET", headers },
              2500
            );
            if (stRes.ok) {
              const stJson = (await stRes.json()) as unknown;
              const stObj = unwrapResults(stJson) as Record<string, unknown> | null;
              if (stObj) {
                if (typeof stObj.is_logged_in === "boolean") {
                  connected = stObj.is_logged_in;
                }
                const stJid = pickString(stObj, ["jid"]);
                if (stJid) jid = stJid;
                if (!name) name = pickString(stObj, ["display_name", "push_name", "name"]);
              }
            }
          } catch {
            // Mantém o estado inferido da listagem
          }
        }

        if (connected) {
          const fallbackLabel = jid ? extractPhoneFromJid(jid) : "";
          return {
            reachable: true,
            connected: true,
            connectedAs: name || fallbackLabel || "WhatsApp",
            deviceId,
            detail: "Gateway GOWA local conectado.",
          };
        }

        return {
          reachable: true,
          connected: false,
          connectedAs: null,
          deviceId,
          detail: "GOWA ativo, aguardando leitura do QR Code no WhatsApp do celular.",
        };
      }

      return {
        reachable: true,
        connected: false,
        connectedAs: null,
        deviceId: null,
        detail: "GOWA ativo, aguardando leitura do QR Code no WhatsApp do celular.",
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

async function ensureGowaDevice(
  base: string,
  config: GowaConnectionConfig
): Promise<string> {
  const configured = config.gowaDeviceId.trim();
  if (configured) return configured;

  // Tenta reaproveitar dispositivo existente em `GET /devices`
  try {
    const listRes = await fetchWithTimeout(
      `${base}/devices`,
      { method: "GET", headers: buildHeaders(config) },
      4000
    );
    if (listRes.ok) {
      const listJson = (await listRes.json()) as unknown;
      const devices = extractDeviceArray(unwrapResults(listJson));
      const existingId = devices.length > 0 ? pickString(devices[0], ["id", "device_id"]) : "";
      if (existingId) return existingId;
    }
  } catch {
    // Segue para criação do dispositivo
  }

  // Cria dispositivo padrão no GOWA v8–v10 (`POST /devices` usa `device_id`)
  try {
    const createRes = await fetchWithTimeout(
      `${base}/devices`,
      {
        method: "POST",
        headers: buildHeaders(config, true),
        body: JSON.stringify({ device_id: "sexta-feira" }),
      },
      5000
    );
    if (createRes.ok) {
      const createdJson = (await createRes.json()) as unknown;
      const createdObj = unwrapResults(createdJson) as Record<string, unknown> | null;
      const newId = createdObj ? pickString(createdObj, ["id", "device_id"]) : "";
      if (newId) return newId;
    }
  } catch {
    // Fallback para "sexta-feira"
  }

  return "sexta-feira";
}

/**
 * Solicita QR Code de pareamento via GOWA (`GET /devices/{id}/login` no v8-v10 com fallback `/app/login`).
 */
export async function requestGowaQrLogin(config: GowaConnectionConfig): Promise<GowaQrResult> {
  const base = cleanBaseUrl(config.gowaUrl);
  let deviceId = await ensureGowaDevice(base, config);
  let effectiveConfig: GowaConnectionConfig = { ...config, gowaDeviceId: deviceId };

  const tryFetchEndpoint = async (url: string, cfg: GowaConnectionConfig) => {
    try {
      return await fetchWithTimeout(
        url,
        {
          method: "GET",
          headers: buildHeaders(cfg),
        },
        10000
      );
    } catch {
      throw new Error(
        `Não foi possível conectar ao GOWA em ${base}. Verifique se o gateway está instalado e rodando.`
      );
    }
  };

  // 1) Endpoint oficial multi-dispositivo do GOWA v8–v10
  let res = await tryFetchEndpoint(
    `${base}/devices/${encodeURIComponent(deviceId)}/login`,
    effectiveConfig
  );

  // Se o dispositivo informado ainda não existir no GOWA, cria-o e tenta novamente
  if (!res.ok && (res.status === 400 || res.status === 404)) {
    try {
      const createRes = await fetchWithTimeout(
        `${base}/devices`,
        {
          method: "POST",
          headers: buildHeaders(effectiveConfig, true),
          body: JSON.stringify({ device_id: deviceId }),
        },
        5000
      );
      if (createRes.ok) {
        const createdJson = (await createRes.json()) as unknown;
        const createdObj = unwrapResults(createdJson) as Record<string, unknown> | null;
        const createdId = createdObj ? pickString(createdObj, ["id", "device_id"]) : "";
        if (createdId) {
          deviceId = createdId;
          effectiveConfig = { ...effectiveConfig, gowaDeviceId: deviceId };
        }
        res = await tryFetchEndpoint(
          `${base}/devices/${encodeURIComponent(deviceId)}/login`,
          effectiveConfig
        );
      }
    } catch {
      // Continua para fallback /app/login
    }
  }

  // 2) Fallback legado para GOWA v6/v7 (`GET /app/login`)
  if (!res.ok && res.status === 404) {
    res = await tryFetchEndpoint(`${base}/app/login`, effectiveConfig);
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
  const resolvedDeviceId =
    (unwrapped ? pickString(unwrapped, ["device_id", "id"]) : "") || deviceId || null;
  const qrLink = rawQr
    ? rawQr.startsWith("http") || rawQr.startsWith("data:")
      ? rawQr
      : `${base}/${rawQr.replace(/^\/+/, "")}`
    : null;
  const qrDurationSec = unwrapped ? pickNumber(unwrapped, ["qr_duration"]) || 30 : 30;
  return { qrLink, qrDurationSec, deviceId: resolvedDeviceId };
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
    .filter(
      (c) =>
        Boolean(c.jid || c.phone) &&
        c.jid !== "status@broadcast" &&
        !c.jid.endsWith("@broadcast") &&
        !c.jid.endsWith("@newsletter")
    );
}

/**
 * Hidrata prévia da última mensagem e contagem de não lidas para GOWA v10
 * (onde `GET /chats` retorna apenas metadados e não traz `last_message` nem `unread_count`).
 */
export async function enrichGowaChatsWithPreviews(
  config: GowaConnectionConfig,
  chats: GowaChatThread[],
  readMap: Record<string, number> = loadWhatsAppReadMap(),
  maxChats = 15
): Promise<GowaChatThread[]> {
  if (chats.length === 0) return chats;

  const targetSlice = chats.slice(0, maxChats);
  const restSlice = chats.slice(maxChats);

  const enrichedHead = await Promise.all(
    targetSlice.map(async (chat) => {
      if (!chat.jid || (chat.lastMessage && chat.unreadCount > 0)) {
        return chat;
      }

      try {
        const msgs = await fetchGowaChatMessages(config, chat.jid, 12);
        if (msgs.length === 0) return chat;

        const latest = msgs[msgs.length - 1];
        const firstName = latest.senderName.split(/\s+/)[0]?.trim() ?? "";

        let preview = chat.lastMessage;
        if (!preview) {
          if (latest.fromMe) {
            preview = `Você: ${latest.body}`;
          } else if (chat.isGroup && firstName) {
            preview = `${firstName}: ${latest.body}`;
          } else {
            preview = latest.body;
          }
        }

        let unreadCount = chat.unreadCount;
        if (unreadCount === 0) {
          const readCutoffMs = readMap[chat.jid] ?? 0;
          let count = 0;
          for (let i = msgs.length - 1; i >= 0; i -= 1) {
            const m = msgs[i];
            if (m.fromMe) break;
            const msgMs = parseTimestampMs(m.timestamp);
            if (readCutoffMs > 0 && msgMs > 0 && msgMs <= readCutoffMs) break;
            count += 1;
          }
          unreadCount = count;
        }

        return {
          ...chat,
          lastMessage: preview,
          lastMessageAt: chat.lastMessageAt || latest.timestamp || null,
          unreadCount,
        };
      } catch {
        return chat;
      }
    })
  );

  return [...enrichedHead, ...restSlice];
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
    .map((item, idx) => {
      const content = pickString(item, ["content", "text", "body", "message"]);
      const mediaType = pickString(item, ["media_type", "type"]);
      return {
        id: pickString(item, ["id", "message_id"]) || `msg_${idx}`,
        fromMe: Boolean(item.is_from_me ?? item.from_me ?? item.fromMe),
        senderName:
          pickString(item, ["sender_display_name", "sender_name", "push_name", "sender"]) || "",
        body: content || formatMediaLabel(mediaType),
        timestamp: pickString(item, ["timestamp", "created_at"]) || "",
      };
    })
    .sort((a, b) => parseTimestampMs(a.timestamp) - parseTimestampMs(b.timestamp));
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
