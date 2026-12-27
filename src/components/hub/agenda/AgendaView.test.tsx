import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgendaView } from "./AgendaView";
import { toDateKey } from "@/lib/agendaUtils";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAssistantStore } from "@/stores/assistantStore";

const mockBroadcastAgendaChanged = vi.fn().mockResolvedValue(undefined);
const mockBroadcastAgendaAlert = vi.fn().mockResolvedValue(undefined);
const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);
const mockListEmailAccounts = vi.fn().mockResolvedValue([]);
const mockSendEmailFromAccount = vi.fn().mockResolvedValue({ ok: true, message: "Enviado" });

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/email/emailDb", () => ({
  listEmailAccounts: () => mockListEmailAccounts(),
}));

vi.mock("@/lib/email/emailService", () => ({
  isValidEmailAddress: (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()),
  sendEmailFromAccount: (...args: unknown[]) => mockSendEmailFromAccount(...args),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastAgendaChanged: () => mockBroadcastAgendaChanged(),
  broadcastAgendaAlert: (...args: unknown[]) => mockBroadcastAgendaAlert(...args),
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("AgendaView — calendário Mensal/Semanal/Diária, Agenda Studio Outlook 3D, convites e drag-and-drop", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    mockListEmailAccounts.mockResolvedValue([]);
    useAssistantStore.setState({ muted: false });
    useAgendaAlertStore.setState({ activeAlert: null });
  });

  it("alterna entre visões Mensal, Semanal e Diária e navega entre períodos", async () => {
    const user = userEvent.setup();
    render(<AgendaView />);

    await waitFor(() => {
      expect(screen.getByTestId("calendar-month-view")).toBeInTheDocument();
      expect(screen.getByTestId("paper-calendar-sheet")).toBeInTheDocument();
      expect(screen.getByTestId("hero-paper-calendar-clock")).toBeInTheDocument();
      expect(screen.getByTestId("agenda-category-legend")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /Semanal/i }));
    expect(screen.getByTestId("calendar-week-view")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Diária/i }));
    expect(screen.getByTestId("calendar-day-view")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /Lista/i }));
    expect(screen.getByTestId("calendar-list-view")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Próximo período/i }));
    await user.click(screen.getByRole("button", { name: /^Hoje$/i }));

    await user.click(screen.getByRole("tab", { name: /Mensal/i }));
    expect(screen.getByTestId("calendar-month-view")).toBeInTheDocument();
  });

  it("rotaciona para o Agenda Studio full-width, abre popover compacto ao clicar num horário, cadastra tarefa recorrente, testa alerta e exclui", async () => {
    const user = userEvent.setup();
    const onDataChanged = vi.fn();
    render(<AgendaView onDataChanged={onDataChanged} />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Novo item/i })).toBeInTheDocument();
    });

    // Rotaciona em 3D para o Agenda Studio em tela full (sem dividir com menu aberto)
    await user.click(screen.getByRole("button", { name: /Novo item/i }));
    await waitFor(() => {
      expect(screen.getByTestId("agenda-outlook-studio-panel")).toBeInTheDocument();
      expect(screen.getByTestId("outlook-draggable-grid")).toHaveAttribute(
        "data-theme",
        "cobalt-violet-nebula"
      );
    });
    expect(screen.queryByTestId("outlook-floating-composer")).not.toBeInTheDocument();

    // Clicar num horário da grade abre o menu compacto flutuante ao lado do clique
    const todayKey = toDateKey(new Date());
    const slot9h = screen.getByTestId(`outlook-slot-${todayKey}-09`);
    fireEvent.mouseDown(slot9h, { button: 0 });
    fireEvent.mouseUp(window);

    await waitFor(() => {
      expect(screen.getByTestId("outlook-floating-composer")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Tarefa \(com check\)/i }));

    const titleInput = screen.getByPlaceholderText(/Reunião de sprint/i);
    await user.type(titleInput, "Revisar Inglês");

    await user.click(screen.getByRole("button", { name: /^Estudos$/i }));
    await user.selectOptions(screen.getByLabelText(/Recorrência/i), "daily");
    await user.selectOptions(screen.getByLabelText(/Antecedência do alerta/i), "15");

    await user.click(screen.getByRole("button", { name: /Salvar na agenda/i }));

    await waitFor(() => {
      expect(screen.getByText(/"Revisar Inglês" salvo na agenda/i)).toBeInTheDocument();
      expect(mockBroadcastAgendaChanged).toHaveBeenCalled();
      expect(onDataChanged).toHaveBeenCalled();
    });

    // Conclui a tarefa pelo painel lateral
    await user.click(screen.getByRole("button", { name: /Concluir tarefa Revisar Inglês/i }));
    await waitFor(() => {
      expect(screen.getByText(/0 tarefas pendentes/i)).toBeInTheDocument();
    });

    // Dispara teste de alerta na Ilha Dinamica
    await user.click(screen.getByRole("button", { name: /Testar alerta na Ilha/i }));
    await waitFor(() => {
      expect(mockBroadcastAgendaAlert).toHaveBeenCalled();
      expect(useAgendaAlertStore.getState().activeAlert?.title).toContain("Lembrete de teste");
    });

    // Exclui o item
    await user.click(screen.getByRole("button", { name: /Excluir Revisar Inglês/i }));
    await waitFor(() => {
      expect(screen.getByText(/Item removido da agenda/i)).toBeInTheDocument();
    });
  }, 15000);

  it("seleciona múltiplos horários e dias ao clicar, segurar e arrastar, envia convites por e-mail e move blocos por drag & drop", async () => {
    const user = userEvent.setup();
    mockListEmailAccounts.mockResolvedValue([
      {
        id: "acc_1",
        provider: "gmail",
        authMode: "oauth",
        emailAddress: "lucas@gmail.com",
        displayName: "Lucas",
        imapHost: "imap.gmail.com",
        imapPort: 993,
        smtpHost: "smtp.gmail.com",
        smtpPort: 587,
        connectedAt: "2026-12-27T10:00:00.000Z",
        lastSyncAt: null,
      },
    ]);

    render(<AgendaView />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Novo item/i })).toBeInTheDocument();
    });

    // Abre Studio full-width e seleciona múltiplos horários/dias por clique-segura-arrasta
    await user.click(screen.getByRole("button", { name: /Novo item/i }));
    await waitFor(() => {
      expect(screen.getByTestId("agenda-outlook-studio")).toBeInTheDocument();
    });

    const today = new Date();
    const todayKey = toDateKey(today);
    const startSlot = screen.getByTestId(`outlook-slot-${todayKey}-09`);
    const endSlot = screen.getByTestId(`outlook-slot-${todayKey}-11`);

    fireEvent.mouseDown(startSlot, { button: 0 });
    fireEvent.mouseEnter(endSlot);
    expect(screen.getByTestId("outlook-drag-selection-badge")).toHaveTextContent("09:00–12:00");
    fireEvent.mouseUp(window);

    await waitFor(() => {
      expect(screen.getByTestId("outlook-floating-composer")).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/Horário de início/i)).toHaveValue("09:00");
    expect(screen.getByLabelText(/Horário de término/i)).toHaveValue("12:00");

    await user.type(screen.getByPlaceholderText(/Reunião de sprint/i), "Deep work com time");
    await user.type(screen.getByLabelText(/E-mail do convidado/i), "ana@empresa.com");
    await user.click(screen.getByTestId("outlook-add-attendee-btn"));

    expect(screen.getByTestId("outlook-attendees-list")).toHaveTextContent("ana@empresa.com");

    await user.click(screen.getByRole("button", { name: /Salvar na agenda & Notificar \(1\)/i }));

    await waitFor(() => {
      expect(mockSendEmailFromAccount).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "ana@empresa.com",
          subject: expect.stringContaining("Deep work com time"),
        })
      );
      expect(screen.getByText(/Convite enviado por e-mail para 1 pessoa/i)).toBeInTheDocument();
    });

    // Reabre Studio para testar arrastar e soltar (drag & drop) do bloco para as 14:00
    await user.click(screen.getByRole("button", { name: /Novo item/i }));
    await waitFor(() => {
      expect(screen.getByTestId("outlook-draggable-grid")).toBeInTheDocument();
    });

    const eventBlocks = await screen.findAllByTestId(/^outlook-event-block-/);
    expect(eventBlocks.length).toBeGreaterThan(0);
    const blockEl = eventBlocks[0];
    const targetSlot = screen.getByTestId(`outlook-slot-${todayKey}-14`);

    // Movimentação via ponteiro (sem HTML5 draggable -> sem ícone de bloqueio no WebView2)
    fireEvent.mouseDown(blockEl, { button: 0, clientX: 120, clientY: 120 });
    fireEvent.mouseMove(window, { clientX: 120, clientY: 180 });
    fireEvent.mouseEnter(targetSlot);
    expect(screen.getByTestId("outlook-moving-block-ghost")).toBeInTheDocument();
    fireEvent.mouseUp(window);

    await waitFor(() => {
      expect(screen.getByText(/"Deep work com time" movido para .* às 14:00/i)).toBeInTheDocument();
    });

    // Clicar no bloco e excluir DENTRO do Agenda Studio deve permanecer no Studio (fechando só o popover)
    const movedBlocks = await screen.findAllByTestId(/^outlook-event-block-/);
    fireEvent.mouseDown(movedBlocks[0], { button: 0, clientX: 120, clientY: 120 });
    fireEvent.mouseUp(window);
    await waitFor(() => {
      expect(screen.getByTestId("outlook-floating-composer")).toBeInTheDocument();
    });
    await user.click(screen.getByRole("button", { name: /Excluir Deep work com time/i }));
    await waitFor(() => {
      expect(screen.getByText(/Item removido da agenda/i)).toBeInTheDocument();
      expect(screen.getByTestId("agenda-outlook-studio-panel")).toBeInTheDocument();
      expect(screen.queryByTestId("outlook-floating-composer")).not.toBeInTheDocument();
    });

    // Volta para a Agenda em rotação 3D reversa
    await user.click(screen.getByTestId("outlook-studio-back-button"));
    await waitFor(() => {
      expect(screen.getByTestId("agenda-overview-panel")).toBeInTheDocument();
    });
  }, 15000);

  it("abre convite pronto no Gmail Web quando não há conta conectada na aba E-mail", async () => {
    const user = userEvent.setup();
    mockListEmailAccounts.mockResolvedValue([]);

    render(<AgendaView />);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Novo item/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Novo item/i }));
    const todayKey = toDateKey(new Date());
    const slot10h = await screen.findByTestId(`outlook-slot-${todayKey}-10`);
    fireEvent.mouseDown(slot10h, { button: 0 });
    fireEvent.mouseUp(window);

    await user.type(screen.getByPlaceholderText(/Reunião de sprint/i), "Café com amigo");
    await user.type(screen.getByLabelText(/E-mail do convidado/i), "amigo@gmail.com");
    await user.click(screen.getByTestId("outlook-add-attendee-btn"));

    await user.click(screen.getByRole("button", { name: /Salvar na agenda & Notificar \(1\)/i }));

    await waitFor(() => {
      expect(mockOpenExternalUrl).toHaveBeenCalledWith(
        expect.stringContaining("https://mail.google.com/mail/?")
      );
      expect(screen.getByText(/abri o convite pronto no Gmail Web/i)).toBeInTheDocument();
    });
  }, 15000);
});
