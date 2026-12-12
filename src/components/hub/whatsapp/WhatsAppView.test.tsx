import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WhatsAppView } from "./WhatsAppView";
import { EMPTY_GOWA_STATUS, useWhatsAppStore } from "@/stores/whatsappStore";
import { DEFAULT_WHATSAPP_CONFIG } from "@/lib/whatsapp/whatsappDb";

const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);
const mockBroadcastWhatsAppChanged = vi.fn().mockResolvedValue(undefined);
const mockStartGowaGateway = vi.fn().mockResolvedValue({
  started: false,
  installed: false,
  message: "Binário GOWA não encontrado neste PC.",
});
const mockSetSetting = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
  broadcastWhatsAppChanged: (...args: unknown[]) => mockBroadcastWhatsAppChanged(...args),
  onWhatsAppChanged: vi.fn().mockResolvedValue(null),
  startGowaGateway: (...args: unknown[]) => mockStartGowaGateway(...args),
  installGowaGateway: vi.fn().mockResolvedValue({
    started: false,
    installed: true,
    message: "GOWA instalado com sucesso!",
  }),
}));

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((_k: string, fb: string) => Promise.resolve(fb)),
  setSetting: (...args: unknown[]) => mockSetSetting(...args),
}));

describe("WhatsAppView — configurações GOWA, contatos rápidos, envio e histórico", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useWhatsAppStore.setState({
      contacts: [],
      remoteContacts: [],
      chats: [],
      messages: [],
      activeThreadMessages: [],
      loadingThread: false,
      config: { ...DEFAULT_WHATSAPP_CONFIG, mode: "desktop" },
      gowaStatus: { ...EMPTY_GOWA_STATUS },
      gowaNeedsSetup: false,
      qrData: null,
      loading: false,
      syncingGowa: false,
      loadingQr: false,
      sending: false,
      feedback: null,
      errorMessage: null,
    });
  });

  it("exibe os 3 toggles GOWA, persiste preferências, salva contato e envia mensagem", async () => {
    const user = userEvent.setup();
    render(<WhatsAppView />);

    expect(screen.getByTestId("whatsapp-gowa-settings-card")).toBeInTheDocument();

    const showToggle = screen.getByRole("switch", { name: /Mostrar minhas mensagens do WhatsApp/i });
    const markReadToggle = screen.getByRole("switch", {
      name: /Marcar como lida ao abrir uma conversa/i,
    });
    const autoStartToggle = screen.getByRole("switch", { name: /Iniciar GOWA automaticamente/i });

    expect(showToggle).toHaveAttribute("aria-checked", "true");
    expect(markReadToggle).toHaveAttribute("aria-checked", "false");
    expect(autoStartToggle).toHaveAttribute("aria-checked", "true");

    await user.click(markReadToggle);
    expect(mockSetSetting).toHaveBeenCalledWith("whatsapp_mark_read_on_open", "true");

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

  it("exibe feedback visível e guia de instalação ao clicar em Conectar GOWA quando offline", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new TypeError("Failed to fetch"));
    try {
      const user = userEvent.setup();
      render(<WhatsAppView />);

      await user.click(screen.getByRole("button", { name: /Conectar GOWA/i }));

      expect(await screen.findByTestId("whatsapp-gowa-setup-guide")).toBeInTheDocument();
      expect(screen.getByTestId("whatsapp-hub-feedback")).toHaveTextContent(
        /Gateway GOWA não está rodando/i
      );
      expect(mockStartGowaGateway).toHaveBeenCalled();

      // Clicar em QR Code quando offline também aciona autostart/guia sem exibir "Failed to fetch" cru
      mockStartGowaGateway.mockClear();
      await user.click(screen.getByRole("button", { name: /QR Code/i }));
      expect(mockStartGowaGateway).toHaveBeenCalled();
      expect(screen.getByTestId("whatsapp-hub-feedback")).not.toHaveTextContent(/Failed to fetch/i);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
