import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWhatsAppDesktopUrl,
  buildWhatsAppWebUrl,
  findWhatsAppContact,
  formatWhatsAppPhoneDisplay,
  normalizeWhatsAppPhone,
  sendWhatsAppMessage,
} from "./whatsappService";
import { listWhatsAppMessages, saveWhatsAppContact } from "./whatsappDb";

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
});
