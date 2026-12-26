import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgendaView } from "./AgendaView";
import { useAgendaAlertStore } from "@/stores/agendaAlertStore";
import { useAssistantStore } from "@/stores/assistantStore";

const mockBroadcastAgendaChanged = vi.fn().mockResolvedValue(undefined);
const mockBroadcastAgendaAlert = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastAgendaChanged: () => mockBroadcastAgendaChanged(),
  broadcastAgendaAlert: (...args: unknown[]) => mockBroadcastAgendaAlert(...args),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("AgendaView — calendário Mensal/Semanal/Diária, CRUD e alerta na Ilha", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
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

  it("cadastra tarefa recorrente com categoria e alerta, conclui, testa alerta na Ilha e exclui", async () => {
    const user = userEvent.setup();
    const onDataChanged = vi.fn();
    render(<AgendaView onDataChanged={onDataChanged} />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Novo item/i })).toBeInTheDocument();
    });

    // Abre formulario e preenche uma tarefa recorrente
    await user.click(screen.getByRole("button", { name: /Novo item/i }));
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
  });
});
