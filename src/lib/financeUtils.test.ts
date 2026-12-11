import { describe, expect, it } from "vitest";
import {
  buildEvolutionSeries,
  calculateCashflowSummary,
  calculateGoalProgress,
  calculateNewAveragePrice,
  calculatePortfolioSummary,
  calculatePositionMetrics,
  formatBRLCompact,
  formatPercent,
  type FinanceInvestment,
  type FinanceTransaction,
} from "./financeUtils";

describe("financeUtils — fluxo de caixa, preço médio, carteira e evolução", () => {
  it("calcula receitas, despesas, saldo, taxa de poupança e categorias do mês", () => {
    const txs: FinanceTransaction[] = [
      {
        id: "1",
        kind: "income",
        category: "Salário",
        description: "Salário mensal",
        amount: 6000,
        date: "2026-12-05",
        createdAt: "2026-12-05T10:00:00Z",
      },
      {
        id: "2",
        kind: "expense",
        category: "Moradia",
        description: "Aluguel",
        amount: 2000,
        date: "2026-12-06",
        createdAt: "2026-12-06T10:00:00Z",
      },
      {
        id: "3",
        kind: "expense",
        category: "Alimentação",
        description: "Supermercado",
        amount: 1000,
        date: "2026-12-07",
        createdAt: "2026-12-07T10:00:00Z",
      },
      {
        id: "4",
        kind: "expense",
        category: "Lazer",
        description: "Mês anterior",
        amount: 500,
        date: "2026-11-20",
        createdAt: "2026-11-20T10:00:00Z",
      },
    ];

    const summary = calculateCashflowSummary(txs, "2026-12");
    expect(summary.income).toBe(6000);
    expect(summary.expense).toBe(3000);
    expect(summary.balance).toBe(3000);
    expect(summary.savingsRatePct).toBe(50);
    expect(summary.expensesByCategory["Moradia"]).toBe(2000);
    expect(summary.expensesByCategory["Alimentação"]).toBe(1000);
  });

  it("calcula preço médio ponderado, rentabilidade e alocação da carteira", () => {
    const updated = calculateNewAveragePrice(10, 30, 10, 40);
    expect(updated.quantity).toBe(20);
    expect(updated.avgPrice).toBe(35);

    const investments: FinanceInvestment[] = [
      {
        id: "i1",
        symbol: "PETR4",
        name: "Petrobras",
        assetClass: "acoes",
        quantity: 10,
        avgPrice: 30,
        currentPrice: 36,
        updatedAt: "2026-12-11T10:00:00Z",
      },
      {
        id: "i2",
        symbol: "TESOURO SELIC",
        name: "Tesouro Selic",
        assetClass: "renda_fixa",
        quantity: 1,
        avgPrice: 640,
        currentPrice: 640,
        updatedAt: "2026-12-11T10:00:00Z",
      },
    ];

    const petr = calculatePositionMetrics(investments[0]);
    expect(petr.totalCost).toBe(300);
    expect(petr.currentValue).toBe(360);
    expect(petr.profitLoss).toBe(60);
    expect(petr.profitLossPct).toBe(20);

    const portfolio = calculatePortfolioSummary(investments);
    expect(portfolio.totalValue).toBe(1000);
    expect(portfolio.totalCost).toBe(940);
    expect(portfolio.allocation).toHaveLength(2);
    expect(portfolio.allocation.find((a) => a.assetClass === "acoes")?.pct).toBe(36);
    expect(portfolio.allocation.find((a) => a.assetClass === "renda_fixa")?.pct).toBe(64);
  });

  it("calcula progresso de metas, formatações e série de evolução patrimonial", () => {
    const progress = calculateGoalProgress({
      id: "g1",
      title: "Reserva",
      targetAmount: 10000,
      currentAmount: 2500,
      deadline: null,
      createdAt: "2026-12-01T00:00:00Z",
    });
    expect(progress.pct).toBe(25);
    expect(progress.remaining).toBe(7500);

    expect(formatBRLCompact(15000)).toBe("R$ 15k");
    expect(formatPercent(12.34)).toBe("+12,3%");

    const series = buildEvolutionSeries(
      [
        {
          id: "t1",
          kind: "income",
          category: "Salário",
          description: "Salário",
          amount: 5000,
          date: "2026-12-05",
          createdAt: "2026-12-05T10:00:00Z",
        },
      ],
      [],
      []
    );
    expect(series.length).toBeGreaterThanOrEqual(1);
    expect(series[series.length - 1].netWorth).toBeGreaterThanOrEqual(5000);
  });
});
