import { getDb, getSetting, setSetting } from "@/lib/database";

export type WhatsAppTransportMode = "gowa" | "desktop" | "web" | "bridge";

export interface WhatsAppContact {
  id: string;
  name: string;
  phone: string;
  notes: string;
  favorite: boolean;
  lastMessageAt: string | null;
  createdAt: string;
}

export interface WhatsAppMessage {
  id: string;
  contactId: string | null;
  contactName: string;
  phone: string;
  direction: "outgoing" | "incoming";
  body: string;
  status: "sent" | "opened" | "failed";
  createdAt: string;
}

export interface WhatsAppConfig {
  mode: WhatsAppTransportMode;
  showMessagesInNotch: boolean;
  markReadOnOpen: boolean;
  autoStartGowa: boolean;
  gowaUrl: string;
  gowaUsername: string;
  gowaPassword: string;
  gowaDeviceId: string;
  gowaBinaryPath: string;
  bridgeUrl: string;
  bridgeInstance: string;
  bridgeApiKey: string;
}

export const DEFAULT_WHATSAPP_CONFIG: WhatsAppConfig = {
  mode: "gowa",
  showMessagesInNotch: true,
  markReadOnOpen: false,
  autoStartGowa: true,
  gowaUrl: "http://localhost:3000",
  gowaUsername: "",
  gowaPassword: "",
  gowaDeviceId: "",
  gowaBinaryPath: "",
  bridgeUrl: "http://localhost:8080",
  bridgeInstance: "sexta-feira",
  bridgeApiKey: "",
};

const CONTACTS_FALLBACK_KEY = "sf_whatsapp_contacts";
const MESSAGES_FALLBACK_KEY = "sf_whatsapp_messages";

function uid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function readLocalArray<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocalArray<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Sem acesso ao localStorage
  }
}

export async function loadWhatsAppConfig(): Promise<WhatsAppConfig> {
  const [
    modeRaw,
    showInNotchRaw,
    markReadRaw,
    autoStartGowaRaw,
    gowaUrl,
    gowaUsername,
    gowaPassword,
    gowaDeviceId,
    gowaBinaryPath,
    bridgeUrl,
    bridgeInstance,
    bridgeApiKey,
  ] = await Promise.all([
    getSetting("whatsapp_mode", DEFAULT_WHATSAPP_CONFIG.mode),
    getSetting("whatsapp_show_in_notch", String(DEFAULT_WHATSAPP_CONFIG.showMessagesInNotch)),
    getSetting("whatsapp_mark_read_on_open", String(DEFAULT_WHATSAPP_CONFIG.markReadOnOpen)),
    getSetting("whatsapp_autostart_gowa", String(DEFAULT_WHATSAPP_CONFIG.autoStartGowa)),
    getSetting("whatsapp_gowa_url", DEFAULT_WHATSAPP_CONFIG.gowaUrl),
    getSetting("whatsapp_gowa_username", ""),
    getSetting("whatsapp_gowa_password", ""),
    getSetting("whatsapp_gowa_device_id", ""),
    getSetting("whatsapp_gowa_binary_path", ""),
    getSetting("whatsapp_bridge_url", DEFAULT_WHATSAPP_CONFIG.bridgeUrl),
    getSetting("whatsapp_bridge_instance", DEFAULT_WHATSAPP_CONFIG.bridgeInstance),
    getSetting("whatsapp_bridge_api_key", ""),
  ]);

  const mode: WhatsAppTransportMode =
    modeRaw === "desktop" || modeRaw === "web" || modeRaw === "bridge" || modeRaw === "gowa"
      ? modeRaw
      : "gowa";

  return {
    mode,
    showMessagesInNotch: showInNotchRaw !== "false",
    markReadOnOpen: markReadRaw === "true",
    autoStartGowa: autoStartGowaRaw !== "false",
    gowaUrl: gowaUrl || DEFAULT_WHATSAPP_CONFIG.gowaUrl,
    gowaUsername: gowaUsername || "",
    gowaPassword: gowaPassword || "",
    gowaDeviceId: gowaDeviceId || "",
    gowaBinaryPath: gowaBinaryPath || "",
    bridgeUrl: bridgeUrl || DEFAULT_WHATSAPP_CONFIG.bridgeUrl,
    bridgeInstance: bridgeInstance || DEFAULT_WHATSAPP_CONFIG.bridgeInstance,
    bridgeApiKey: bridgeApiKey || "",
  };
}

export async function saveWhatsAppConfig(partial: Partial<WhatsAppConfig>): Promise<void> {
  const tasks: Array<Promise<void>> = [];
  if (partial.mode !== undefined) tasks.push(setSetting("whatsapp_mode", partial.mode));
  if (partial.showMessagesInNotch !== undefined) {
    tasks.push(setSetting("whatsapp_show_in_notch", String(partial.showMessagesInNotch)));
  }
  if (partial.markReadOnOpen !== undefined) {
    tasks.push(setSetting("whatsapp_mark_read_on_open", String(partial.markReadOnOpen)));
  }
  if (partial.autoStartGowa !== undefined) {
    tasks.push(setSetting("whatsapp_autostart_gowa", String(partial.autoStartGowa)));
  }
  if (partial.gowaUrl !== undefined) tasks.push(setSetting("whatsapp_gowa_url", partial.gowaUrl));
  if (partial.gowaUsername !== undefined) {
    tasks.push(setSetting("whatsapp_gowa_username", partial.gowaUsername));
  }
  if (partial.gowaPassword !== undefined) {
    tasks.push(setSetting("whatsapp_gowa_password", partial.gowaPassword));
  }
  if (partial.gowaDeviceId !== undefined) {
    tasks.push(setSetting("whatsapp_gowa_device_id", partial.gowaDeviceId));
  }
  if (partial.gowaBinaryPath !== undefined) {
    tasks.push(setSetting("whatsapp_gowa_binary_path", partial.gowaBinaryPath));
  }
  if (partial.bridgeUrl !== undefined) tasks.push(setSetting("whatsapp_bridge_url", partial.bridgeUrl));
  if (partial.bridgeInstance !== undefined) {
    tasks.push(setSetting("whatsapp_bridge_instance", partial.bridgeInstance));
  }
  if (partial.bridgeApiKey !== undefined) {
    tasks.push(setSetting("whatsapp_bridge_api_key", partial.bridgeApiKey));
  }
  await Promise.all(tasks);
}

export async function listWhatsAppContacts(): Promise<WhatsAppContact[]> {
  const db = await getDb();
  if (db) {
    const rows = await db.select<
      Array<{
        id: string;
        name: string;
        phone: string;
        notes: string;
        favorite: number;
        last_message_at: string | null;
        created_at: string;
      }>
    >(
      "SELECT id, name, phone, notes, favorite, last_message_at, created_at FROM whatsapp_contacts ORDER BY favorite DESC, COALESCE(last_message_at, created_at) DESC"
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      notes: r.notes || "",
      favorite: Boolean(r.favorite),
      lastMessageAt: r.last_message_at ?? null,
      createdAt: r.created_at,
    }));
  }

  return readLocalArray<WhatsAppContact>(CONTACTS_FALLBACK_KEY).sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    return (b.lastMessageAt || b.createdAt).localeCompare(a.lastMessageAt || a.createdAt);
  });
}

export async function saveWhatsAppContact(input: {
  id?: string;
  name: string;
  phone: string;
  notes?: string;
  favorite?: boolean;
}): Promise<WhatsAppContact> {
  const now = new Date().toISOString();
  const contact: WhatsAppContact = {
    id: input.id || uid("wac"),
    name: input.name.trim(),
    phone: input.phone.trim(),
    notes: (input.notes ?? "").trim(),
    favorite: Boolean(input.favorite),
    lastMessageAt: null,
    createdAt: now,
  };

  const db = await getDb();
  if (db) {
    if (input.id) {
      await db.execute(
        "UPDATE whatsapp_contacts SET name = $1, phone = $2, notes = $3, favorite = $4 WHERE id = $5",
        [contact.name, contact.phone, contact.notes, contact.favorite ? 1 : 0, contact.id]
      );
    } else {
      await db.execute(
        "INSERT INTO whatsapp_contacts (id, name, phone, notes, favorite, last_message_at, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [
          contact.id,
          contact.name,
          contact.phone,
          contact.notes,
          contact.favorite ? 1 : 0,
          null,
          contact.createdAt,
        ]
      );
    }
    return contact;
  }

  const all = readLocalArray<WhatsAppContact>(CONTACTS_FALLBACK_KEY);
  const idx = all.findIndex((c) => c.id === contact.id);
  if (idx >= 0) {
    all[idx] = { ...all[idx], ...contact, createdAt: all[idx].createdAt };
  } else {
    all.unshift(contact);
  }
  writeLocalArray(CONTACTS_FALLBACK_KEY, all);
  return contact;
}

export async function toggleWhatsAppContactFavorite(
  contactId: string,
  favorite: boolean
): Promise<void> {
  const db = await getDb();
  if (db) {
    await db.execute("UPDATE whatsapp_contacts SET favorite = $1 WHERE id = $2", [
      favorite ? 1 : 0,
      contactId,
    ]);
    return;
  }
  const all = readLocalArray<WhatsAppContact>(CONTACTS_FALLBACK_KEY);
  const next = all.map((c) => (c.id === contactId ? { ...c, favorite } : c));
  writeLocalArray(CONTACTS_FALLBACK_KEY, next);
}

export async function deleteWhatsAppContact(contactId: string): Promise<void> {
  const db = await getDb();
  if (db) {
    await db.execute("DELETE FROM whatsapp_contacts WHERE id = $1", [contactId]);
    return;
  }
  const all = readLocalArray<WhatsAppContact>(CONTACTS_FALLBACK_KEY);
  writeLocalArray(
    CONTACTS_FALLBACK_KEY,
    all.filter((c) => c.id !== contactId)
  );
}

export async function listWhatsAppMessages(limit = 40): Promise<WhatsAppMessage[]> {
  const db = await getDb();
  if (db) {
    const rows = await db.select<
      Array<{
        id: string;
        contact_id: string | null;
        contact_name: string;
        phone: string;
        direction: string;
        body: string;
        status: string;
        created_at: string;
      }>
    >(
      "SELECT id, contact_id, contact_name, phone, direction, body, status, created_at FROM whatsapp_messages ORDER BY created_at DESC LIMIT $1",
      [limit]
    );
    return rows.map((r) => ({
      id: r.id,
      contactId: r.contact_id ?? null,
      contactName: r.contact_name,
      phone: r.phone,
      direction: r.direction === "incoming" ? "incoming" : "outgoing",
      body: r.body,
      status: r.status === "sent" ? "sent" : r.status === "failed" ? "failed" : "opened",
      createdAt: r.created_at,
    }));
  }

  return readLocalArray<WhatsAppMessage>(MESSAGES_FALLBACK_KEY).slice(0, limit);
}

export async function recordWhatsAppMessage(input: {
  contactId?: string | null;
  contactName: string;
  phone: string;
  direction?: "outgoing" | "incoming";
  body: string;
  status: "sent" | "opened" | "failed";
}): Promise<WhatsAppMessage> {
  const now = new Date().toISOString();
  const msg: WhatsAppMessage = {
    id: uid("wam"),
    contactId: input.contactId ?? null,
    contactName: input.contactName.trim() || input.phone,
    phone: input.phone.trim(),
    direction: input.direction ?? "outgoing",
    body: input.body.trim(),
    status: input.status,
    createdAt: now,
  };

  const db = await getDb();
  if (db) {
    await db.execute(
      "INSERT INTO whatsapp_messages (id, contact_id, contact_name, phone, direction, body, status, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
      [
        msg.id,
        msg.contactId,
        msg.contactName,
        msg.phone,
        msg.direction,
        msg.body,
        msg.status,
        msg.createdAt,
      ]
    );
    if (msg.contactId) {
      await db.execute("UPDATE whatsapp_contacts SET last_message_at = $1 WHERE id = $2", [
        now,
        msg.contactId,
      ]);
    }
    return msg;
  }

  const all = readLocalArray<WhatsAppMessage>(MESSAGES_FALLBACK_KEY);
  all.unshift(msg);
  writeLocalArray(MESSAGES_FALLBACK_KEY, all.slice(0, 80));

  if (msg.contactId) {
    const contacts = readLocalArray<WhatsAppContact>(CONTACTS_FALLBACK_KEY);
    writeLocalArray(
      CONTACTS_FALLBACK_KEY,
      contacts.map((c) => (c.id === msg.contactId ? { ...c, lastMessageAt: now } : c))
    );
  }
  return msg;
}
