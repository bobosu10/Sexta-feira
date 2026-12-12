import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WhatsAppView } from "./WhatsAppView";
import { useWhatsAppStore } from "@/stores/whatsappStore";
import { DEFAULT_WHATSAPP_CONFIG } from "@/lib/whatsapp/whatsappDb";

const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);
const mockBroadcastWhatsAppChanged = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
  broadcastWhatsAppChanged: (...args: unknown[]) => mockBroadcastWhatsAppChanged(...args),
  onWhatsAppChanged: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: vi.fn().mockResolvedValue(undefined),
}));

describe("WhatsAppView — contatos rápidos, envio Desktop/Web/Bridge e histórico", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useWhatsAppStore.setState({
      contacts: [],
      messages: [],
      config: { ...DEFAULT_WHATSAPP_CONFIG },
      loading: false,
      sending: false,
      feedback: null,
      errorMessage: null,
    });
  });

  it("salva contato rápido, envia mensagem no WhatsApp e exibe no histórico", async () => {
    const user = userEvent.setup();
    render(<WhatsAppView />);

    await user.type(screen.getByLabelText(/Nome do contato WhatsApp/i), "Maria");
    await user.type(screen.getByLabelText(/Telefone do contato WhatsApp/i), "11988887777");
    await user.click(screen.getByRole("button", { name: /Salvar contato WhatsApp/i }));

    expect(await screen.findByText("Maria")).toBeInTheDocument();

    await user.click(screen.getByText("Maria"));
    await user.type(screen.getByLabelText(/Texto da mensagem WhatsApp/i), "Cheguei!");
    await user.click(screen.getByRole("button", { name: /Enviar WhatsApp/i }));

    await waitFor(() => {
      expect(mockOpenExternalUrl).toHaveBeenCalledWith(
        "whatsapp://send?phone=5511988887777&text=Cheguei%21"
      );
    });
    expect(await screen.findByText("Cheguei!")).toBeInTheDocument();
  });
});
