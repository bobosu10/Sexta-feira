import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkGowaStatus,
  fetchGowaChats,
  formatRelativeChatTime,
  requestGowaQrLogin,
} from "./gowaClient";
import {
  buildWhatsAppDesktopUrl,
  buildWhatsAppWebUrl,
  findWhatsAppContact,
  formatWhatsAppPhoneDisplay,
  normalizeWhatsAppPhone,
  sendWhatsAppMessage,
} from "./whatsappService";
import { DEFAULT_WHATSAPP_CONFIG, listWhatsAppMessages, saveWhatsAppContact } from "./whatsappDb";

const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);
const mockBroadcastWhatsAppChanged = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
  broadcastWhatsAppChanged: (...args: unknown[]) => mockBroadcastWhatsAppChanged(...args),
}));

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: vi.fn().mockResolvedValue(undefined),
}));

describe("whatsappService — telefones, links, contatos e envio híbrido", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  it("normaliza e formata telefones brasileiros e gera URLs Desktop e Web", () => {
    expect(normalizeWhatsAppPhone("(11) 99876-5432")).toBe("5511998765432");
    expect(normalizeWhatsAppPhone("+55 21 98888-1111")).toBe("5521988881111");
    expect(formatWhatsAppPhoneDisplay("11998765432")).toBe("+55 (11) 99876-5432");

    expect(buildWhatsAppDesktopUrl("11998765432", "Oi tudo bem")).toBe(
      "whatsapp://send?phone=5511998765432&text=Oi+tudo+bem"
    );
    expect(buildWhatsAppWebUrl("11998765432", "Cheguei")).toBe(
      "https://wa.me/5511998765432?text=Cheguei"
    );
  });

  it("encontra contato salvo por nome parcial sem acentos e abre WhatsApp Desktop registrando histórico", async () => {
    const saved = await saveWhatsAppContact({
      name: "João Silva",
      phone: "(11) 98765-4321",
      favorite: true,
    });

    expect(findWhatsAppContact([saved], "joao")?.id).toBe(saved.id);

    const res = await sendWhatsAppMessage({
      recipient: "João",
      message: "Partiu treino!",
      modeOverride: "desktop",
    });

    expect(res.ok).toBe(true);
    expect(res.modeUsed).toBe("desktop");
    expect(mockOpenExternalUrl).toHaveBeenCalledWith(
      "whatsapp://send?phone=5511987654321&text=Partiu+treino%21"
    );
    expect(mockBroadcastWhatsAppChanged).toHaveBeenCalled();

    const history = await listWhatsAppMessages();
    expect(history).toHaveLength(1);
    expect(history[0].contactName).toBe("João Silva");
    expect(history[0].body).toBe("Partiu treino!");
  });

  it("envia mensagem diretamente via Bridge / Evolution API quando modo bridge está ativo", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(JSON.stringify({ key: { id: "m1" } }), { status: 201 }));

    try {
      const res = await sendWhatsAppMessage({
        recipient: "11999998888",
        message: "Confirmado!",
        modeOverride: "bridge",
        configOverride: {
          ...DEFAULT_WHATSAPP_CONFIG,
          mode: "bridge",
          bridgeUrl: "http://localhost:8080",
          bridgeInstance: "sexta-feira",
          bridgeApiKey: "secret-key",
        },
      });

      expect(res.ok).toBe(true);
      expect(res.modeUsed).toBe("bridge");
      expect(fetchSpy).toHaveBeenCalledWith(
        "http://localhost:8080/message/sendText/sexta-feira",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({ apikey: "secret-key" }),
        })
      );
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("consulta status, lista conversas não lidas e envia mensagens via gateway GOWA", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ results: [{ name: "Lucas", device: "5511999998888@s.whatsapp.net" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            results: {
              data: [
                {
                  jid: "5511999990001@s.whatsapp.net",
                  name: "Léa",
                  last_message: "Jantar hoje?",
                  last_message_time: new Date().toISOString(),
                  unread_count: 2,
                },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ code: "SUCCESS" }), { status: 200 }));

    try {
      const status = await checkGowaStatus(DEFAULT_WHATSAPP_CONFIG);
      expect(status.connected).toBe(true);
      expect(status.connectedAs).toBe("Lucas");

      const chats = await fetchGowaChats(DEFAULT_WHATSAPP_CONFIG);
      expect(chats).toHaveLength(1);
      expect(chats[0].name).toBe("Léa");
      expect(chats[0].unreadCount).toBe(2);
      expect(formatRelativeChatTime(new Date().toISOString())).toBe("agora");

      const sent = await sendWhatsAppMessage({
        recipient: "5511999990001",
        recipientJid: "5511999990001@s.whatsapp.net",
        recipientName: "Léa",
        message: "Bora sim!",
        modeOverride: "gowa",
        configOverride: DEFAULT_WHATSAPP_CONFIG,
      });
      expect(sent.ok).toBe(true);
      expect(sent.modeUsed).toBe("gowa");
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("interpreta GOWA v10 disconnected corretamente e gera QR Code em /devices/{id}/login", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      // 1) checkGowaStatus -> GET /devices (mesmo com state:"connected" durante sessão QR, sem login!)
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: "SUCCESS",
            results: {
              data: [{ id: "sexta-feira", state: "connected" }],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 2) checkGowaStatus -> GET /devices/sexta-feira/status confirma is_logged_in=false
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: "SUCCESS",
            results: {
              device_id: "sexta-feira",
              is_connected: true,
              is_logged_in: false,
              jid: "",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 3) requestGowaQrLogin -> ensureGowaDevice GET /devices
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: "SUCCESS",
            results: {
              data: [{ id: "sexta-feira", state: "disconnected" }],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      // 4) requestGowaQrLogin -> GET /devices/sexta-feira/login
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            code: "SUCCESS",
            results: {
              device_id: "sexta-feira",
              qr_duration: 30,
              qr_link: "http://127.0.0.1:3000/statics/qrcode/scan-qr-test.png",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    try {
      const status = await checkGowaStatus(DEFAULT_WHATSAPP_CONFIG);
      expect(status.reachable).toBe(true);
      expect(status.connected).toBe(false);
      expect(status.deviceId).toBe("sexta-feira");

      const qr = await requestGowaQrLogin(DEFAULT_WHATSAPP_CONFIG);
      expect(qr.deviceId).toBe("sexta-feira");
      expect(qr.qrLink).toBe("http://127.0.0.1:3000/statics/qrcode/scan-qr-test.png");
      expect(qr.qrDurationSec).toBe(30);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
