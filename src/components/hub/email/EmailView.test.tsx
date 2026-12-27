import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmailView } from "./EmailView";
import { useEmailStore } from "@/stores/emailStore";

const mockFetchImap = vi.fn();
const mockMarkImapRead = vi.fn().mockResolvedValue(true);
const mockSendSmtp = vi.fn().mockResolvedValue({
  sent: true,
  message: "E-mail enviado com sucesso.",
});

const settingsStore = new Map<string, string>();

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation(async (key: string, fb: string) =>
    settingsStore.has(key) ? settingsStore.get(key)! : fb
  ),
  setSetting: vi.fn().mockImplementation(async (key: string, val: string) => {
    settingsStore.set(key, val);
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastEmailChanged: vi.fn().mockResolvedValue(undefined),
  fetchImapEmailsNative: (...args: unknown[]) => mockFetchImap(...args),
  markImapEmailReadNative: (...args: unknown[]) => mockMarkImapRead(...args),
  sendSmtpEmailNative: (...args: unknown[]) => mockSendSmtp(...args),
  listenEmailOAuthCallback: vi.fn(),
  cancelEmailOAuth: vi.fn().mockResolvedValue(undefined),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: { play: vi.fn() },
}));

describe("EmailView — conexão, caixa filtrada, leitura e envio rápido", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    settingsStore.clear();
    useEmailStore.setState({
      accounts: [],
      messages: [],
      loading: false,
      syncing: false,
      error: null,
      hydrated: false,
    });
  });

  it("conecta conta Gmail via IMAP, filtra não lidos, marca como lido e envia resposta rápida", async () => {
    mockFetchImap.mockResolvedValueOnce([
      {
        remoteId: "201",
        senderName: "RH Tech",
        senderEmail: "rh@tech.com",
        subject: "Entrevista marcada para amanhã",
        snippet: "Confirmamos nossa conversa às 10h.",
        receivedAt: new Date().toISOString(),
        isRead: false,
        isImportant: true,
      },
      {
        remoteId: "202",
        senderName: "Newsletter Dev",
        senderEmail: "news@dev.io",
        subject: "Artigos da semana",
        snippet: "Confira as novidades de React e Rust.",
        receivedAt: new Date().toISOString(),
        isRead: true,
        isImportant: false,
      },
    ]);

    const user = userEvent.setup();
    render(<EmailView />);

    await waitFor(() => {
      expect(screen.getByTestId("email-connect-panel")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Endereço de e-mail da conta/i), "lucas@gmail.com");
    // Testa também a remoção automática de espaços da Senha de App copiada do Google
    await user.type(screen.getByLabelText(/Senha de App do e-mail/i), "abcd efgh ijkl mnop");
    await user.click(screen.getByRole("button", { name: /Conectar via IMAP\/SMTP/i }));

    await waitFor(() => {
      expect(mockFetchImap).toHaveBeenCalledWith(
        expect.objectContaining({
          password: "abcdefghijklmnop",
        })
      );
      expect(screen.getAllByText(/Entrevista marcada para amanhã/i).length).toBeGreaterThan(0);
    });

    // Filtra apenas não lidos
    await user.click(screen.getByRole("button", { name: /Não lidos \(1\)/i }));
    expect(screen.queryByText(/Artigos da semana/i)).not.toBeInTheDocument();

    // Envia resposta rápida
    await user.type(screen.getByLabelText(/Resposta rápida de e-mail/i), "Estarei lá, obrigado!");
    await user.click(screen.getByRole("button", { name: /Responder/i }));

    await waitFor(() => {
      expect(mockSendSmtp).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "rh@tech.com",
          subject: "Re: Entrevista marcada para amanhã",
          body: "Estarei lá, obrigado!",
        })
      );
    });

    // Marca como lido
    await user.click(screen.getByRole("button", { name: /Marcar como lido/i }));
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Não lidos \(0\)/i })).toBeInTheDocument();
    });
  });

  it("exibe o botão 1-clique Continuar com Google e mostra erros reais retornados em string pelo backend Rust", async () => {
    mockFetchImap.mockRejectedValueOnce(
      "Autenticação IMAP recusada (A1 NO [AUTHENTICATIONFAILED] Invalid credentials)."
    );

    const user = userEvent.setup();
    render(<EmailView />);

    await waitFor(() => {
      expect(screen.getByTestId("email-google-oneclick-btn")).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Endereço de e-mail da conta/i), "lucas@gmail.com");
    await user.type(screen.getByLabelText(/Senha de App do e-mail/i), "xxxx xxxx xxxx xxxx");
    await user.click(screen.getByRole("button", { name: /Conectar via IMAP\/SMTP/i }));

    await waitFor(() => {
      expect(screen.getByText(/AUTHENTICATIONFAILED/i)).toBeInTheDocument();
    });
  });
});
