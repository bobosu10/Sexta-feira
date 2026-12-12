import { broadcastWhatsAppChanged, openExternalUrl } from "@/lib/tauriBridge";
import { sendGowaTextMessage } from "./gowaClient";
import {
  listWhatsAppContacts,
  loadWhatsAppConfig,
  recordWhatsAppMessage,
  type WhatsAppConfig,
  type WhatsAppContact,
  type WhatsAppMessage,
  type WhatsAppTransportMode,
} from "./whatsappDb";

export const WHATSAPP_QUICK_TEMPLATES: ReadonlyArray<string> = [
  "Oi! Tudo bem?",
  "Já estou saindo!",
  "Te retorno em 5 min.",
  "Confirmado!",
];

/**
 * Normaliza números brasileiros e internacionais para formato E.164 sem "+".
 * Ex.: "(11) 99999-8888" -> "5511999998888"; "+55 21 98888-7777" -> "5521988887777".
 */
export function normalizeWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D+/g, "");
  if (!digits) return "";
  // Se vier 10 ou 11 dígitos (DDD + número BR sem código do país), prefixa 55
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function formatWhatsAppPhoneDisplay(phone: string): string {
  const digits = normalizeWhatsAppPhone(phone);
  if (digits.startsWith("55") && digits.length === 13) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.startsWith("55") && digits.length === 12) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return digits ? `+${digits}` : phone;
}

export function buildWhatsAppDesktopUrl(phone: string, text?: string): string {
  const cleanPhone = normalizeWhatsAppPhone(phone);
  const params = new URLSearchParams();
  if (cleanPhone) params.set("phone", cleanPhone);
  if (text && text.trim()) params.set("text", text.trim());
  const qs = params.toString();
  return qs ? `whatsapp://send?${qs}` : "whatsapp://";
}

export function buildWhatsAppWebUrl(phone?: string, text?: string): string {
  const cleanPhone = phone ? normalizeWhatsAppPhone(phone) : "";
  if (!cleanPhone) {
    return "https://web.whatsapp.com";
  }
  const params = new URLSearchParams();
  if (text && text.trim()) params.set("text", text.trim());
  const qs = params.toString();
  return qs ? `https://wa.me/${cleanPhone}?${qs}` : `https://wa.me/${cleanPhone}`;
}

/**
 * Encontra um contato salvo pelo nome (busca parcial sem acentos) ou pelo número normalizado.
 */
export function findWhatsAppContact(
  contacts: WhatsAppContact[],
  query: string
): WhatsAppContact | null {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase();

  const target = norm(query);
  if (!target) return null;

  const exactName = contacts.find((c) => norm(c.name) === target);
  if (exactName) return exactName;

  const partialName = contacts.find((c) => norm(c.name).includes(target));
  if (partialName) return partialName;

  const digits = normalizeWhatsAppPhone(query);
  if (digits.length >= 8) {
    const byPhone = contacts.find((c) => normalizeWhatsAppPhone(c.phone).endsWith(digits.slice(-8)));
    if (byPhone) return byPhone;
  }

  return null;
}

export interface SendWhatsAppResult {
  ok: boolean;
  modeUsed: WhatsAppTransportMode;
  summary: string;
  message?: WhatsAppMessage;
}

/**
 * Envia mensagem no WhatsApp usando o modo configurado (Desktop nativo, Web ou Bridge/Evolution API).
 */
export async function sendWhatsAppMessage(params: {
  recipient: string;
  recipientJid?: string;
  recipientName?: string;
  message: string;
  modeOverride?: WhatsAppTransportMode;
  configOverride?: WhatsAppConfig;
}): Promise<SendWhatsAppResult> {
  const text = params.message.trim();
  if (!text) {
    throw new Error("Digite uma mensagem para enviar pelo WhatsApp.");
  }

  const [config, contacts] = await Promise.all([
    params.configOverride ? Promise.resolve(params.configOverride) : loadWhatsAppConfig(),
    listWhatsAppContacts(),
  ]);

  const matched = findWhatsAppContact(contacts, params.recipient);
  const rawPhone = matched ? matched.phone : params.recipient;
  const isGroupJid = Boolean(params.recipientJid?.endsWith("@g.us"));
  const phone = isGroupJid ? params.recipientJid! : normalizeWhatsAppPhone(rawPhone);
  const contactName =
    params.recipientName?.trim() ||
    (matched ? matched.name : formatWhatsAppPhoneDisplay(phone || params.recipient));

  if (!isGroupJid && (!phone || phone.length < 10)) {
    throw new Error(
      `Contato ou número "${params.recipient}" inválido. Cadastre o contato ou informe DDD + número.`
    );
  }

  const mode = params.modeOverride ?? config.mode;

  if (mode === "gowa") {
    try {
      await sendGowaTextMessage(
        config,
        params.recipientJid?.trim() || phone,
        text
      );
      const recorded = await recordWhatsAppMessage({
        contactId: matched?.id ?? null,
        contactName,
        phone,
        body: text,
        status: "sent",
      });
      await broadcastWhatsAppChanged();

      return {
        ok: true,
        modeUsed: "gowa",
        summary: `Enviado via GOWA para ${contactName}: "${text}".`,
        message: recorded,
      };
    } catch (gowaErr) {
      // Se o gateway GOWA não estiver rodando para contato individual, cai graciosamente no WhatsApp Desktop
      if (!isGroupJid) {
        const fallbackUrl = buildWhatsAppDesktopUrl(phone, text);
        await openExternalUrl(fallbackUrl);
        const recorded = await recordWhatsAppMessage({
          contactId: matched?.id ?? null,
          contactName,
          phone,
          body: text,
          status: "opened",
        });
        await broadcastWhatsAppChanged();
        return {
          ok: true,
          modeUsed: "desktop",
          summary: `GOWA offline — WhatsApp Desktop aberto para ${contactName} com a mensagem pronta.`,
          message: recorded,
        };
      }
      throw gowaErr;
    }
  }

  if (mode === "bridge") {
    const baseUrl = config.bridgeUrl.replace(/\/+$/, "");
    const instance = encodeURIComponent(config.bridgeInstance.trim() || "sexta-feira");
    const endpoint = `${baseUrl}/message/sendText/${instance}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (config.bridgeApiKey.trim()) {
      headers.apikey = config.bridgeApiKey.trim();
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        number: phone,
        text,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      await recordWhatsAppMessage({
        contactId: matched?.id ?? null,
        contactName,
        phone,
        body: text,
        status: "failed",
      });
      throw new Error(
        `Falha ao enviar via Bridge (HTTP ${res.status})${detail ? `: ${detail.slice(0, 120)}` : ""}.`
      );
    }

    const recorded = await recordWhatsAppMessage({
      contactId: matched?.id ?? null,
      contactName,
      phone,
      body: text,
      status: "sent",
    });
    await broadcastWhatsAppChanged();

    return {
      ok: true,
      modeUsed: "bridge",
      summary: `Mensagem enviada via Bridge para ${contactName}: "${text}".`,
      message: recorded,
    };
  }

  const url =
    mode === "web" ? buildWhatsAppWebUrl(phone, text) : buildWhatsAppDesktopUrl(phone, text);

  await openExternalUrl(url);

  const recorded = await recordWhatsAppMessage({
    contactId: matched?.id ?? null,
    contactName,
    phone,
    body: text,
    status: "opened",
  });
  await broadcastWhatsAppChanged();

  return {
    ok: true,
    modeUsed: mode,
    summary: `WhatsApp ${mode === "web" ? "Web" : "Desktop"} aberto para ${contactName} com a mensagem pronta.`,
    message: recorded,
  };
}

export async function openWhatsAppApp(target: "desktop" | "web" = "desktop"): Promise<void> {
  await openExternalUrl(target === "web" ? "https://web.whatsapp.com" : "whatsapp://");
}

export async function testWhatsAppBridgeConnection(config: WhatsAppConfig): Promise<string> {
  const baseUrl = config.bridgeUrl.replace(/\/+$/, "");
  const instance = encodeURIComponent(config.bridgeInstance.trim() || "sexta-feira");
  const headers: Record<string, string> = {};
  if (config.bridgeApiKey.trim()) {
    headers.apikey = config.bridgeApiKey.trim();
  }

  const res = await fetch(`${baseUrl}/instance/connectionState/${instance}`, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    throw new Error(`Servidor Bridge respondeu HTTP ${res.status}. Verifique URL, instância e API Key.`);
  }

  return "Conexão com WhatsApp Bridge confirmada!";
}
