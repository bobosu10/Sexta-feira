import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  connectOpenRouterWithPkce,
  detectApiKeyProvider,
  detectLocalAiServers,
} from "./aiExpressConnect";

const mockListenOpenRouter = vi.fn();
const mockCancelOpenRouter = vi.fn().mockResolvedValue(undefined);
const mockOpenExternalUrl = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/tauriBridge", () => ({
  listenOpenRouterOAuthCallback: (...args: unknown[]) => mockListenOpenRouter(...args),
  cancelOpenRouterOAuth: () => mockCancelOpenRouter(),
  openExternalUrl: (...args: unknown[]) => mockOpenExternalUrl(...args),
}));

describe("aiExpressConnect — OpenRouter OAuth PKCE, detecção local e auto-detecção de chave", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("detecta automaticamente provedor e modelo pelo prefixo da chave colada", () => {
    expect(detectApiKeyProvider("AIzaSyA1234567890abcdef")?.provider).toBe("gemini");
    expect(detectApiKeyProvider("sk-ant-api03-1234567890")?.provider).toBe("anthropic");
    expect(detectApiKeyProvider("sk-proj-1234567890abcdef")?.provider).toBe("openai");

    const groq = detectApiKeyProvider("gsk_1234567890abcdef");
    expect(groq?.provider).toBe("custom");
    expect(groq?.customBaseUrl).toContain("groq.com");

    const or = detectApiKeyProvider("sk-or-v1-1234567890abcdef");
    expect(or?.provider).toBe("custom");
    expect(or?.customBaseUrl).toContain("openrouter.ai");
    expect(or?.model).toBe("openrouter/free");

    expect(detectApiKeyProvider("curta")).toBeNull();
  });

  it("conclui login em 1 clique via OpenRouter OAuth PKCE e troca code por API key", async () => {
    mockListenOpenRouter.mockResolvedValueOnce({ code: "or_code_999", state: "" });
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ key: "sk-or-v1-generated-key-123" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await connectOpenRouterWithPkce();

    expect(mockOpenExternalUrl).toHaveBeenCalledWith(
      expect.stringContaining("https://openrouter.ai/auth?callback_url=")
    );
    expect(res.apiKey).toBe("sk-or-v1-generated-key-123");
    expect(res.baseUrl).toBe("https://openrouter.ai/api/v1");
    expect(res.defaultModel).toBe("openrouter/free");

    const exchangeBody = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(exchangeBody.code).toBe("or_code_999");
    expect(exchangeBody.code_challenge_method).toBe("S256");
    expect(typeof exchangeBody.code_verifier).toBe("string");
  });

  it("detecta servidores locais Ollama e LM Studio e lista modelos disponíveis", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("11434")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ models: [{ name: "llama3.2:latest" }, { name: "qwen2.5:14b" }] }),
        });
      }
      return Promise.reject(new Error("connection refused"));
    });
    vi.stubGlobal("fetch", fetchMock);

    const servers = await detectLocalAiServers();
    expect(servers).toHaveLength(1);
    expect(servers[0].id).toBe("ollama");
    expect(servers[0].models).toEqual(["llama3.2:latest", "qwen2.5:14b"]);
  });
});
