import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FinanceiroView } from "./FinanceiroView";
import { useAssistantStore } from "@/stores/assistantStore";

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("FinanceiroView — fluxo de caixa, orçamento, carteira, metas e gráficos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useAssistantStore.setState({ muted: false });
  });

  it("registra receita, despesa, define orçamento mensal e exclui lançamento", async () => {
    const user = userEvent.setup();
    const onDataChanged = vi.fn();
    render(<FinanceiroView onDataChanged={onDataChanged} />);

    await waitFor(() => {
      expect(screen.getByText(/Investimentos & Financeiro/i)).toBeInTheDocument();
    });

    // Registra Receita
    await user.click(screen.getByRole("button", { name: /^Receita$/i }));
    await user.type(screen.getByPlaceholderText(/Descrição \(ex\.: Supermercado/i), "Salário");
    await user.type(screen.getByLabelText(/Valor em reais/i), "5000");
    await user.click(screen.getByRole("button", { name: /Registrar lançamento/i }));

    await waitFor(() => {
      expect(screen.getByText(/Receita "Salário"/i)).toBeInTheDocument();
      expect(onDataChanged).toHaveBeenCalled();
    });

    // Registra Despesa
    await user.click(screen.getByRole("button", { name: /^Despesa$/i }));
    await user.type(screen.getByPlaceholderText(/Descrição \(ex\.: Supermercado/i), "Aluguel");
    await user.type(screen.getByLabelText(/Valor em reais/i), "1500");
    await user.click(screen.getByRole("button", { name: /Registrar lançamento/i }));

    await waitFor(() => {
      expect(screen.getByText(/Despesa "Aluguel"/i)).toBeInTheDocument();
    });

    // Define orcamento mensal
    await user.type(screen.getByLabelText(/Limite mensal em reais/i), "1200");
    await user.click(screen.getByRole("button", { name: /^Definir$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Orçamento mensal de/i)).toBeInTheDocument();
    });

    // Exclui lancamento Aluguel
    await user.click(screen.getByRole("button", { name: /Excluir lançamento Aluguel/i }));
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Excluir lançamento Aluguel/i })).not.toBeInTheDocument();
    });
  });

  it("adiciona ativo na carteira, aplica aporte recalculando preço médio, cria meta e exibe gráficos", async () => {
    const user = userEvent.setup();
    render(<FinanceiroView />);

    await waitFor(() => {
      expect(screen.getByRole("tab", { name: /Carteira & Metas/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("tab", { name: /Carteira & Metas/i }));

    // Seleciona Acoes e adiciona PETR4
    await user.click(screen.getByRole("button", { name: /^Ações$/i }));
    await user.type(screen.getByPlaceholderText(/Código \(ex\.: PETR4/i), "petr4");
    await user.type(screen.getByPlaceholderText(/Nome \(ex\.: Petrobras/i), "Petrobras");
    const qtyInput = screen.getByLabelText(/Quantidade do ativo/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "10");
    await user.type(screen.getByLabelText(/Preço médio em reais/i), "30");
    await user.type(screen.getByLabelText(/Cotação atual em reais/i), "36");
    await user.click(screen.getByRole("button", { name: /Adicionar ativo/i }));

    await waitFor(() => {
      expect(screen.getByText(/Ativo PETR4 salvo na carteira/i)).toBeInTheDocument();
    });

    // Aplica novo aporte (+10 a R$ 40 => novo PM R$ 35,00)
    await user.click(screen.getByRole("button", { name: /Aportar em PETR4/i }));
    await user.type(screen.getByLabelText(/Quantidade do aporte em PETR4/i), "10");
    const priceInput = screen.getByLabelText(/Preço do aporte em PETR4/i);
    await user.clear(priceInput);
    await user.type(priceInput, "40");
    await user.click(screen.getByRole("button", { name: /Confirmar aporte/i }));

    await waitFor(() => {
      expect(screen.getByText(/Novo preço médio: R\$\s*35,00/i)).toBeInTheDocument();
    });

    // Cria Meta Patrimonial e faz aporte
    await user.type(screen.getByPlaceholderText(/Nome da meta/i), "Reserva de Emergência");
    await user.type(screen.getByLabelText(/Valor alvo da meta/i), "10000");
    await user.click(screen.getByRole("button", { name: /Criar meta/i }));

    await waitFor(() => {
      expect(screen.getByText(/Meta "Reserva de Emergência" criada/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Valor para aportar em Reserva de Emergência/i), "2500");
    await user.click(screen.getByRole("button", { name: /^Aportar$/i }));

    await waitFor(() => {
      expect(screen.getByText("25%")).toBeInTheDocument();
    });

    // Abre Graficos & Patrimonio e alterna visualizacoes
    await user.click(screen.getByRole("tab", { name: /Gráficos & Patrimônio/i }));
    await waitFor(() => {
      expect(screen.getByText(/Distribuição da Carteira/i)).toBeInTheDocument();
      expect(screen.getByText("100%")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Receitas × Despesas/i }));
    expect(screen.getByText(/Comparativo mensal de receitas e despesas/i)).toBeInTheDocument();
  });
});
