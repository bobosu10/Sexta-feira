import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FinanceiroView } from "./FinanceiroView";
import { useAssistantStore } from "@/stores/assistantStore";

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation((key: string, fallback: string) =>
    Promise.resolve(window.localStorage.getItem(`sexta_feira_setting:${key}`) ?? fallback)
  ),
  setSetting: vi.fn().mockImplementation((key: string, value: string) => {
    window.localStorage.setItem(`sexta_feira_setting:${key}`, value);
    return Promise.resolve();
  }),
}));

vi.mock("@/lib/soundEngine", () => ({
  soundEngine: {
    play: vi.fn(),
  },
}));

describe("FinanceiroView — fluxo diário, cartões/faturas, metas pessoais, conexão bancária e carteira", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useAssistantStore.setState({ muted: false });
  });

  it("registra entrada/saída, alterna A pagar, define orçamento, cria cartão + fatura e importa extrato CSV", async () => {
    const user = userEvent.setup();
    const onDataChanged = vi.fn();
    render(<FinanceiroView onDataChanged={onDataChanged} />);

    await waitFor(() => {
      expect(screen.getByText(/Investimentos & Financeiro/i)).toBeInTheDocument();
    });

    // Registra Receita via "+ Nova entrada"
    await user.click(screen.getByRole("button", { name: /Nova entrada/i }));
    await user.type(screen.getByPlaceholderText(/Descrição \(ex\.: Netflix/i), "Salário");
    await user.type(screen.getByLabelText(/Valor em reais/i), "5000");
    await user.click(screen.getByRole("button", { name: /Registrar lançamento/i }));

    await waitFor(() => {
      expect(screen.getByText(/Receita "Salário"/i)).toBeInTheDocument();
      expect(onDataChanged).toHaveBeenCalled();
    });

    // Registra Despesa "A pagar" via "+ Nova saída"
    await user.click(screen.getByRole("button", { name: /Nova saída/i }));
    await user.type(screen.getByPlaceholderText(/Descrição \(ex\.: Netflix/i), "Netflix");
    await user.type(screen.getByLabelText(/Valor em reais/i), "29.90");
    await user.selectOptions(screen.getByLabelText(/Status do pagamento/i), "pending");
    await user.click(screen.getByRole("button", { name: /Registrar lançamento/i }));

    await waitFor(() => {
      expect(screen.getByText(/Despesa "Netflix"/i)).toBeInTheDocument();
    });

    // Define orçamento mensal abrindo o painel "Orçamento"
    await user.click(screen.getByRole("button", { name: /^Orçamento$/i }));
    await user.type(screen.getByLabelText(/Limite mensal em reais/i), "1200");
    await user.click(screen.getByRole("button", { name: /^Definir$/i }));
    await waitFor(() => {
      expect(screen.getByText(/Orçamento mensal de/i)).toBeInTheDocument();
    });

    // Cria um Cartão visual e lança uma compra na fatura
    await user.click(screen.getByRole("button", { name: /Novo cartão/i }));
    await user.type(screen.getByLabelText(/Nome do cartão/i), "Nubank Roxo");
    await user.type(screen.getByLabelText(/Titular do cartão/i), "Lucas");
    await user.type(screen.getByLabelText(/Limite do cartão/i), "8000");
    await user.click(screen.getByRole("button", { name: /Salvar cartão/i }));

    await waitFor(() => {
      expect(screen.getByText(/Cartão "Nubank Roxo" adicionado/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Ver fatura/i }));
    await user.type(screen.getByLabelText(/Descrição da compra no cartão/i), "Amazon Prime");
    await user.type(screen.getByLabelText(/Valor da compra no cartão/i), "19.90");
    await user.click(screen.getByRole("button", { name: /\+ Lançar/i }));

    await waitFor(() => {
      expect(screen.getByText(/lançada na fatura de Nubank Roxo/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Marcar fatura paga/i }));
    await waitFor(() => {
      expect(screen.getByText(/Fatura de Nubank Roxo marcada como paga/i)).toBeInTheDocument();
    });

    // Exclui lançamento Netflix
    await user.click(screen.getByRole("button", { name: /Excluir lançamento Netflix/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole("button", { name: /Excluir lançamento Netflix/i })
      ).not.toBeInTheDocument();
    });

    // Abre Conexão Bancária e importa CSV offline
    await user.click(screen.getByRole("tab", { name: /Conexão Bancária/i }));
    const csvArea = screen.getByLabelText(/Conteúdo do extrato OFX ou CSV/i);
    await user.type(csvArea, "Data;Descrição;Valor\n10/12/2026;IFOOD ALMOCO;-45,50");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Importar extrato/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Importar extrato/i }));
    await waitFor(() => {
      expect(screen.getByText(/1 novo\(s\) lançamento\(s\)/i)).toBeInTheDocument();
    });
  }, 15000);

  it("adiciona ativo na carteira, aplica aporte recalculando preço médio, cria meta pessoal e exibe gráficos", async () => {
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

    // Cria Meta Pessoal (Viagem) com prazo e registra aporte + histórico
    await user.click(screen.getByRole("button", { name: /^Viagem$/i }));
    await user.type(screen.getByPlaceholderText(/Nome da meta/i), "Viagem Japão");
    await user.type(screen.getByLabelText(/Valor alvo da meta/i), "10000");
    await user.click(screen.getByRole("button", { name: /Criar meta/i }));

    await waitFor(() => {
      expect(screen.getByText(/Meta "Viagem Japão" criada/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Valor para aportar em Viagem Japão/i), "2500");
    await user.click(screen.getByRole("button", { name: /^Aportar$/i }));

    await waitFor(() => {
      expect(screen.getByText("25%")).toBeInTheDocument();
      expect(screen.getByText(/Histórico \(1 aporte\)/i)).toBeInTheDocument();
    });

    // Abre Graficos & Patrimonio e alterna visualizacoes
    await user.click(screen.getByRole("tab", { name: /Gráficos & Patrimônio/i }));
    await waitFor(() => {
      expect(screen.getByText(/Distribuição da Carteira/i)).toBeInTheDocument();
      expect(screen.getByText("100%")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Receitas × Despesas/i }));
    expect(screen.getByText(/Comparativo mensal de receitas e despesas/i)).toBeInTheDocument();
  }, 15000);
});
