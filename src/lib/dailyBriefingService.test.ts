import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildDailyBriefing, getTimeGreeting } from "./dailyBriefingService";
import { useWhatsAppStore } from "@/stores/whatsappStore";

vi.mock("@/lib/agendaDb", () => ({
  listAgendaEvents: vi.fn().mockResolvedValue([
    {
      id: "ev-1",
      title: "Daily com o time",
      description: "",
      category: "trabalho",
      color: "#8B5CF6",
      startAt: "2026-12-13T10:00:00.000Z",
      endAt: null,
      isTask: false,
      completed: false,
      remindBeforeMin: 10,
      recurrence: "daily",
      recurrenceDays: [],
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ]),
}));

vi.mock("@/lib/workoutsDb", () => ({
  listWorkoutPlans: vi.fn().mockResolvedValue([
    { id: "p-1", name: "Treino A — Peito", type: "gym", notes: "", exercises: [], createdAt: "" },
    { id: "p-2", name: "Treino B — Costas", type: "gym", notes: "", exercises: [], createdAt: "" },
  ]),
  listWorkoutLogs: vi.fn().mockResolvedValue([
    {
      id: "l-1",
      planId: "p-1",
      type: "gym",
      title: "Treino A — Peito",
      durationMinutes: 50,
      performedAt: "2026-12-12T18:00:00.000Z",
      notes: "",
    },
  ]),
}));

vi.mock("@/lib/financeDb", () => ({
  listFinanceTransactions: vi.fn().mockResolvedValue([
    { id: "t-1", kind: "income", category: "Salário", description: "Salário", amount: 5000, date: "2026-12-05", status: "paid" },
    { id: "t-2", kind: "expense", category: "Moradia", description: "Aluguel", amount: 1500, date: "2026-12-10", status: "pending", cardId: "c-1", invoiceMonth: "2026-12" },
  ]),
  listFinanceInvestments: vi.fn().mockResolvedValue([
    { id: "i-1", symbol: "PETR4", name: "Petrobras", assetClass: "acoes", quantity: 100, avgPrice: 30, currentPrice: 35 },
  ]),
  listFinanceGoals: vi.fn().mockResolvedValue([
    { id: "g-1", title: "Reserva", targetAmount: 10000, currentAmount: 4000, deadline: null },
  ]),
  listFinanceCards: vi.fn().mockResolvedValue([
    {
      id: "c-1",
      name: "Nubank",
      holderName: "Lucas",
      brand: "mastercard",
      issuer: "nu",
      last4: "4242",
      creditLimit: 8000,
      closingDay: 25,
      dueDay: 2,
      theme: "nubank_purple",
      isBusiness: false,
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ]),
  listFinanceBankAccounts: vi.fn().mockResolvedValue([
    {
      id: "b-1",
      provider: "manual_import",
      institutionName: "Nubank",
      accountName: "Conta Corrente",
      accountType: "checking",
      balance: 2800,
      currency: "BRL",
      createdAt: "2026-12-01T00:00:00.000Z",
    },
  ]),
}));

vi.mock("@/lib/ai/localTools", () => ({
  fetchOpenMeteoWeather: vi.fn().mockResolvedValue({
    cityLabel: "São Paulo, São Paulo",
    temperature: 25,
    apparentTemperature: 26,
    windSpeed: 12,
    condition: "Céu limpo",
    maxToday: 28,
    minToday: 18,
    rainChance: 10,
  }),
}));

describe("dailyBriefingService", () => {
  beforeEach(() => {
    useWhatsAppStore.setState({
      chats: [
        {
          jid: "5511999999999@s.whatsapp.net",
          name: "Ana",
          phone: "5511999999999",
          lastMessage: "Bom dia!",
          lastMessageAt: "2026-12-13T08:30:00.000Z",
          unreadCount: 2,
          isGroup: false,
        },
      ],
    });
  });

  it("gera saudação contextual correta para manhã, tarde e noite", () => {
    expect(getTimeGreeting(new Date(2026, 11, 13, 8, 30)).greeting).toBe("Bom dia");
    expect(getTimeGreeting(new Date(2026, 11, 13, 15, 0)).greeting).toBe("Boa tarde");
    expect(getTimeGreeting(new Date(2026, 11, 13, 21, 0)).greeting).toBe("Boa noite");
  });

  it("reúne clima, agenda, treino sugerido alternado, financeiro, WhatsApp e slot de e-mail", async () => {
    const fixedMorning = new Date(2026, 11, 13, 9, 0, 0);
    const snapshot = await buildDailyBriefing({
      weatherCity: "São Paulo",
      now: fixedMorning,
    });

    expect(snapshot.greeting).toBe("Bom dia");
    expect(snapshot.weather.available).toBe(true);
    expect(snapshot.weather.temperature).toBe(25);
    expect(snapshot.agenda.totalToday).toBe(1);
    expect(snapshot.agenda.nextItems[0].title).toBe("Daily com o time");
    // Última sessão foi p-1 -> sugere alternar para p-2
    expect(snapshot.workouts.suggestedPlanName).toBe("Treino B — Costas");
    expect(snapshot.finance.monthBalance).toBe(3500);
    expect(snapshot.finance.portfolioValue).toBe(3500);
    expect(snapshot.finance.cardsInvoiceTotal).toBe(1500);
    expect(snapshot.finance.bankAccountsBalance).toBe(2800);
    expect(snapshot.finance.topGoalTitle).toBe("Reserva");
    expect(snapshot.finance.topGoalPct).toBe(40);
    expect(snapshot.whatsapp.unreadMessagesCount).toBe(2);
    expect(snapshot.email.connected).toBe(false);
    expect(snapshot.spokenText).toContain("Bom dia!");
    expect(snapshot.spokenText).toContain("Daily com o time");
    expect(snapshot.spokenText).toContain("Treino B — Costas");
    expect(snapshot.spokenText).toContain("faturas de cartões");
  });
});
