import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_OPEN_FINANCE_CONFIG,
  categorizeBankDescription,
  importParsedBankStatement,
  parseBankStatementText,
  syncOpenFinanceNow,
  testOpenFinanceConnection,
} from "./financeBankSync";
import { listFinanceBankAccounts, listFinanceTransactions } from "./financeDb";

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

describe("financeBankSync — OFX/CSV offline-first, deduplicação e Open Finance Brasil", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("categoriza automaticamente descrições brasileiras de extratos", () => {
    expect(categorizeBankDescription("IFOOD *RESTAURANTE", "expense")).toBe("Alimentação");
    expect(categorizeBankDescription("UBER *TRIP", "expense")).toBe("Transporte");
    expect(categorizeBankDescription("NETFLIX.COM", "expense")).toBe("Assinaturas");
    expect(categorizeBankDescription("DROGASIL FILIAL 42", "expense")).toBe("Saúde");
    expect(categorizeBankDescription("PAGAMENTO SALARIO EMPRESA", "income")).toBe("Salário");
  });

  it("faz parse de extrato OFX (SGML), detecta saldo/banco e deduplica em reimportação", async () => {
    const sampleOfx = `
OFXHEADER:100
<OFX>
<SIGNONMSGSRSV1><SONRS><FI><ORG>Nubank</FI></SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKACCTFROM><BANKID>0260</BANKID><ACCTID>987654-3</ACCTID></BANKACCTFROM>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261209120000[-3:BRT]
<TRNAMT>-39.90
<FITID>FIT-001
<MEMO>NETFLIX.COM ASSINATURA
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261205100000[-3:BRT]
<TRNAMT>5200.00
<FITID>FIT-002
<MEMO>PAGAMENTO SALARIO
</STMTTRN>
</BANKTRANLIST>
<LEDGERBAL><BALAMT>6420.55</BALAMT></LEDGERBAL>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

    const parsed = parseBankStatementText(sampleOfx, "extrato_nubank.ofx");
    expect(parsed.format).toBe("ofx");
    expect(parsed.institutionName).toBe("Nubank");
    expect(parsed.detectedBalance).toBe(6420.55);
    expect(parsed.transactions).toHaveLength(2);
    expect(parsed.transactions[0].category).toBe("Assinaturas");
    expect(parsed.transactions[1].category).toBe("Salário");

    // 1a importação
    const first = await importParsedBankStatement(parsed);
    expect(first.importedCount).toBe(2);
    expect(first.skippedDuplicates).toBe(0);

    // 2a importação do mesmo extrato -> 100% deduplicado
    const second = await importParsedBankStatement(parsed);
    expect(second.importedCount).toBe(0);
    expect(second.skippedDuplicates).toBe(2);

    const accounts = await listFinanceBankAccounts();
    expect(accounts).toHaveLength(1);
    expect(accounts[0].balance).toBe(6420.55);
  });

  it("faz parse de CSV brasileiro com ponto e vírgula (Inter / genérico) e valores com vírgula", async () => {
    const sampleCsv = [
      "Banco Inter - Extrato Conta Corrente",
      "Data Lançamento;Descrição;Valor;Saldo",
      "10/12/2026;SUPERMERCADO CARREFOUR;-345,80;2.150,20",
      "11/12/2026;UBER TRIP;-28,50;2.121,70",
      "12/12/2026;FREELANCE DESIGN;1.200,00;3.321,70",
    ].join("\n");

    const parsed = parseBankStatementText(sampleCsv, "inter_dez.csv");
    expect(parsed.format).toBe("csv");
    expect(parsed.institutionName).toBe("Banco Inter");
    expect(parsed.detectedBalance).toBe(3321.7);
    expect(parsed.transactions).toHaveLength(3);
    expect(parsed.transactions[0]).toMatchObject({
      date: "2026-12-10",
      amount: 345.8,
      kind: "expense",
      category: "Alimentação",
    });
    expect(parsed.transactions[2]).toMatchObject({
      date: "2026-12-12",
      amount: 1200,
      kind: "income",
      category: "Freelance",
    });
  });

  it("testa conexão e sincroniza contas e lançamentos via Open Finance (Pluggy)", async () => {
    const fetchMock = vi
      .fn()
      // testOpenFinanceConnection -> /auth
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ apiKey: "pluggy-key-1" }),
      })
      // syncOpenFinanceNow -> /auth
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ apiKey: "pluggy-key-2" }),
      })
      // /accounts
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: "acc-1",
              name: "Conta Digital",
              type: "BANK",
              balance: 4850.9,
              currencyCode: "BRL",
              bankData: { institutionName: "Itaú" },
            },
          ],
        }),
      })
      // /transactions
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [
            {
              id: "tx-pluggy-1",
              date: "2026-12-15T12:00:00Z",
              description: "SPOTIFY BRASIL",
              amount: -21.9,
              type: "DEBIT",
            },
          ],
        }),
      });

    vi.stubGlobal("fetch", fetchMock);

    const cfg = {
      ...DEFAULT_OPEN_FINANCE_CONFIG,
      provider: "pluggy" as const,
      clientId: "cid-123",
      clientSecret: "csec-456",
      itemId: "item-789",
    };

    const testRes = await testOpenFinanceConnection(cfg);
    expect(testRes.ok).toBe(true);

    const syncRes = await syncOpenFinanceNow(cfg);
    expect(syncRes.ok).toBe(true);
    expect(syncRes.accountsSynced).toBe(1);
    expect(syncRes.importedTransactions).toBe(1);

    const accounts = await listFinanceBankAccounts();
    const txs = await listFinanceTransactions();
    expect(accounts[0].institutionName).toBe("Itaú");
    expect(accounts[0].balance).toBe(4850.9);
    expect(txs[0].description).toBe("SPOTIFY BRASIL");
    expect(txs[0].category).toBe("Assinaturas");
  });
});
