import { beforeEach, describe, expect, it, vi } from "vitest";
import { LOCAL_TOOL_DEFINITIONS } from "@/lib/ai/localTools";
import { listEmailMessages, upsertEmailMessages } from "@/lib/email/emailDb";
import { parseBankStatementText } from "@/lib/financeBankSync";
import {
  MAX_BANK_STATEMENT_BYTES,
  assertStatementSizeWithinLimit,
  sanitizeExternalText,
  validateSafeHttpUrl,
} from "@/lib/security/inputGuards";
import { sanitizeErrorMessage, sanitizeSecretText } from "@/lib/security/sanitize";
import {
  DPAPI_SECRET_PREFIX,
  isEncryptedSecretValue,
  isSensitiveSettingKey,
} from "@/lib/security/secretVault";
import { doesToolRequirePermission } from "@/stores/aiActivityStore";

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockResolvedValue(""),
  setSetting: vi.fn().mockResolvedValue(undefined),
}));

describe("Segurança — Cofre DPAPI, sanitização de segredos, SSRF/XSS, parsers e travas de IA", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("classifica corretamente todas as chaves sensíveis protegidas pelo cofre DPAPI", () => {
    for (const key of [
      "ai_api_key",
      "ai_api_key_gemini",
      "ai_api_key_openai",
      "ai_api_key_anthropic",
      "ai_api_key_custom",
      "spotify_access_token",
      "spotify_refresh_token",
      "auth_google_oauth_client_secret",
      "finance_open_finance_config",
      "whatsapp_gowa_password",
      "whatsapp_bridge_api_key",
      "email_secret_acc_123",
    ]) {
      expect(isSensitiveSettingKey(key)).toBe(true);
    }

    expect(isSensitiveSettingKey("weather_city")).toBe(false);
    expect(isSensitiveSettingKey("assistantMode")).toBe(false);
    expect(isEncryptedSecretValue(`${DPAPI_SECRET_PREFIX}YWJj`)).toBe(true);
    expect(isEncryptedSecretValue("plain_key")).toBe(false);
  });

  it("sanitiza chaves de API, tokens Bearer/Basic, senhas e blobs DPAPI em logs e erros", () => {
    const leaky =
      'HTTP 401 Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret | AIzaSyB1234567890abcdefXYZ | sk-ant-api03-secret123456 | gsk_secretGroqKey12345 | {"client_secret":"top_secret_99"} | api_key=my_key_123 | dpapi:v1:QUFBQUFBQUE=';

    const sanitized = sanitizeSecretText(leaky);
    expect(sanitized).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(sanitized).not.toContain("AIzaSyB1234567890abcdefXYZ");
    expect(sanitized).not.toContain("sk-ant-api03-secret123456");
    expect(sanitized).not.toContain("gsk_secretGroqKey12345");
    expect(sanitized).not.toContain("top_secret_99");
    expect(sanitized).not.toContain("my_key_123");
    expect(sanitized).not.toContain("QUFBQUFBQUE=");
    expect(sanitized).toContain("[REDACTED");

    const fromErr = sanitizeErrorMessage(new Error("Falha com Basic dXNlcjpwYXNzMTIz"), "Fallback");
    expect(fromErr).not.toContain("dXNlcjpwYXNzMTIz");
    expect(fromErr).toContain("[REDACTED]");
  });

  it("bloqueia SSRF, protocolos perigosos, HTTP externo e credenciais embutidas em URLs", () => {
    expect(validateSafeHttpUrl("https://api.openai.com/v1/")).toBe("https://api.openai.com/v1");
    expect(
      validateSafeHttpUrl("http://127.0.0.1:3000/", { loopbackOnly: true })
    ).toBe("http://127.0.0.1:3000");

    expect(() => validateSafeHttpUrl("javascript:alert(1)")).toThrow();
    expect(() => validateSafeHttpUrl("file:///C:/Windows/System32/cmd.exe")).toThrow();
    expect(() => validateSafeHttpUrl("http://api.openai.com/v1")).toThrow(/HTTPS/i);
    expect(() =>
      validateSafeHttpUrl("http://169.254.169.254/latest/meta-data", { allowHttpLoopback: true })
    ).toThrow(/bloqueado/i);
    expect(() =>
      validateSafeHttpUrl("https://user:pass@api.openai.com/v1")
    ).toThrow(/credenciais/i);
    expect(() =>
      validateSafeHttpUrl("https://evil.example.com", { loopbackOnly: true })
    ).toThrow(/loopback/i);
  });

  it("higieniza XSS, caracteres de controle e CSV formula injection em extratos e e-mails", async () => {
    expect(sanitizeExternalText("<script>alert(1)</script><b>Compra</b>")).toBe("Compra");
    expect(sanitizeExternalText("=CMD|' /C calc'!A0")).toBe("CMD|' /C calc'!A0");
    expect(() =>
      assertStatementSizeWithinLimit("x".repeat(MAX_BANK_STATEMENT_BYTES + 10))
    ).toThrow(/limite de segurança/i);

    const maliciousCsv = [
      "Data;Descrição;Valor",
      "12/12/2026;=HYPERLINK(\"http://evil\") <script>alert(1)</script> Padaria;-25,00",
    ].join("\n");
    const parsed = parseBankStatementText(maliciousCsv, "extrato.csv");
    expect(parsed.transactions).toHaveLength(1);
    expect(parsed.transactions[0].description).not.toContain("<script>");
    expect(parsed.transactions[0].description).not.toMatch(/^=/);

    await upsertEmailMessages([
      {
        id: "em-sec-1",
        accountId: "acc-1",
        remoteId: "r-1",
        senderName: "<script>evil()</script>Banco",
        senderEmail: "alerta@banco.com",
        subject: "<b>Fatura</b> <script>steal()</script>disponível",
        snippet: "<img src=x onerror=alert(1)>Resumo seguro",
        bodyText: "<style>body{display:none}</style>Olá cliente",
        receivedAt: "2026-12-17T10:00:00.000Z",
        isRead: false,
        isImportant: true,
        folder: "INBOX",
      },
    ]);
    const saved = await listEmailMessages("acc-1");
    expect(saved[0].senderName).toBe("Banco");
    expect(saved[0].subject).toBe("Fatura disponível");
    expect(saved[0].snippet).toBe("Resumo seguro");
    expect(saved[0].bodyText).toBe("Olá cliente");
  });

  it("garante que toda tool mutável da IA exige permissão Deny/Allow/Always", () => {
    const readOnlyTools = new Set([
      "get_daily_summary",
      "get_weather",
      "get_email_summary",
      "search_emails",
      "get_finance_overview",
    ]);

    for (const tool of LOCAL_TOOL_DEFINITIONS) {
      if (readOnlyTools.has(tool.name)) {
        expect(doesToolRequirePermission(tool.name, {})).toBe(false);
      } else if (tool.name === "control_spotify") {
        expect(doesToolRequirePermission(tool.name, { action: "status" })).toBe(false);
        expect(doesToolRequirePermission(tool.name, { action: "play" })).toBe(true);
      } else {
        expect(doesToolRequirePermission(tool.name, {})).toBe(true);
      }
    }
  });
});
