import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TreinosView } from "./TreinosView";
import { INITIAL_WORKOUT_TIMER, useWorkoutTimerStore } from "@/stores/workoutTimerStore";
import { useAssistantStore } from "@/stores/assistantStore";

const mockBroadcastWorkoutTimer = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastWorkoutTimer: (...args: unknown[]) => mockBroadcastWorkoutTimer(...args),
  onWorkoutTimerUpdate: vi.fn().mockResolvedValue(null),
  requestWorkoutTimerSync: vi.fn().mockResolvedValue(undefined),
  onWorkoutTimerSyncRequest: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("TreinosView — rotina completa de musculação, corrida, timer e evolução", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useAssistantStore.setState({ muted: false });
    useWorkoutTimerStore.setState({ timer: { ...INITIAL_WORKOUT_TIMER } });
  });

  it("cria ficha de musculação, adiciona exercício, inicia descanso na Ilha e registra sessão", async () => {
    const user = userEvent.setup();
    const onDataChanged = vi.fn();
    render(<TreinosView onDataChanged={onDataChanged} />);

    await waitFor(() => {
      expect(screen.getByText(/Treinos — Academia & Corrida/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId("treinos-mascot-stage")).toBeInTheDocument();
    expect(screen.getByTestId("mascot-workout-headband")).toBeInTheDocument();

    // Preenche nome da ficha e adiciona um exercicio
    const nameInput = screen.getByLabelText(/Nova ficha de musculação/i);
    await user.type(nameInput, "Push Superior");

    const exNameInput = screen.getByPlaceholderText(/Nome \(ex\.: Supino Reto\)/i);
    await user.type(exNameInput, "Supino Reto");
    await user.click(screen.getByRole("button", { name: /^Adicionar$/i }));

    expect(screen.getByDisplayValue("Supino Reto")).toBeInTheDocument();

    // Salva ficha
    await user.click(screen.getByRole("button", { name: /Salvar ficha/i }));
    await waitFor(() => {
      expect(screen.getByText(/Ficha "Push Superior" salva no banco local/i)).toBeInTheDocument();
      expect(onDataChanged).toHaveBeenCalled();
    });

    // Aciona timer de descanso do exercicio -> exibe banner ativo e sincroniza na Ilha
    await user.click(screen.getByRole("button", { name: /Iniciar descanso de 60s para Supino Reto/i }));
    expect(useWorkoutTimerStore.getState().timer.status).toBe("running");
    expect(useWorkoutTimerStore.getState().timer.mode).toBe("rest");
    expect(screen.getByRole("region", { name: /Cronômetro de treino ativo/i })).toBeInTheDocument();
    expect(mockBroadcastWorkoutTimer).toHaveBeenCalled();

    // Encerra o timer pelo banner
    await user.click(screen.getByRole("button", { name: /Encerrar cronômetro/i }));
    expect(useWorkoutTimerStore.getState().timer.status).toBe("idle");

    // Registra sessao concluida
    await user.click(screen.getByRole("button", { name: /Registrar sessão/i }));
    await user.click(screen.getByRole("button", { name: /Confirmar registro/i }));
    await waitFor(() => {
      expect(screen.getByText(/Sessão concluída registrada/i)).toBeInTheDocument();
    });

    // Verifica que aparece no Historico & Evolucao
    await user.click(screen.getByRole("tab", { name: /Histórico & Evolução/i }));
    await waitFor(() => {
      expect(screen.getByText("Push Superior")).toBeInTheDocument();
    });
  });

  it("calcula pace automaticamente na aba Corrida, salva ficha e registra corrida no histórico", async () => {
    const user = userEvent.setup();
    render(<TreinosView />);

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /Corrida/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /Corrida/i }));

    // Seleciona Tiros / Intervalados
    await user.click(screen.getByRole("button", { name: /Tiros \/ Intervalados/i }));

    const distInput = screen.getByLabelText(/Distância em km/i);
    const minInput = screen.getByLabelText(/Minutos da corrida/i);
    const secInput = screen.getByLabelText(/Segundos da corrida/i);

    await user.clear(distInput);
    await user.type(distInput, "10");
    await user.clear(minInput);
    await user.type(minInput, "50");
    await user.clear(secInput);
    await user.type(secInput, "0");

    // 10 km em 50:00 => 5:00 /km
    expect(screen.getByTestId("live-pace-value")).toHaveTextContent("5:00 /km");

    // Salva corrida
    await user.click(screen.getByRole("button", { name: /Registrar corrida/i }));
    await waitFor(() => {
      expect(screen.getByText(/registrada com pace de 5:00 \/km/i)).toBeInTheDocument();
    });

    // Inicia cronometro de corrida na Ilha
    await user.click(screen.getByRole("button", { name: /Cronômetro na Ilha/i }));
    expect(useWorkoutTimerStore.getState().timer.mode).toBe("stopwatch");
    expect(useWorkoutTimerStore.getState().timer.status).toBe("running");

    // Abre Historico & Evolucao e alterna entre Distancia e Pace + exclui registro
    await user.click(screen.getByRole("tab", { name: /Histórico & Evolução/i }));
    await waitFor(() => {
      expect(screen.getByText(/Evolução de Corrida/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^Pace$/i }));
    expect(screen.getByText(/Ritmo médio em min\/km/i)).toBeInTheDocument();

    // Exclui o registro da corrida
    await user.click(screen.getByRole("button", { name: /Excluir registro/i }));
    await waitFor(() => {
      expect(screen.getByText(/Nenhum registro encontrado para este filtro/i)).toBeInTheDocument();
    });
  });
});
