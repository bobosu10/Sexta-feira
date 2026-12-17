import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AI_CONFIG } from "./aiConfig";
import { clearAiChatHistory, listRecentAiChatMessages } from "./aiHistoryDb";
import { runAssistantQuery } from "./assistantOrchestrator";
import {
  resolveGeminiThinkingConfig,
  runCloudAiQuery,
  supportsAnthropicExtendedThinking,
  testAiConnection,
} from "./cloudAiEngine";
import { evaluateSafeMath, runNoAiCommand } from "./noAiEngine";
import { transcribeWithCloudAi } from "@/lib/voiceEngine";
import {
  doesToolRequirePermission,
  useAiActivityStore,
} from "@/stores/aiActivityStore";
import { INITIAL_WORKOUT_TIMER, useWorkoutTimerStore } from "@/stores/workoutTimerStore";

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

const mockGetSpotifySmtcStatus = vi.fn().mockResolvedValue(null);
const mockControlSpotifySmtc = vi.fn().mockResolvedValue(true);

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastAgendaChanged: vi.fn().mockResolvedValue(undefined),
  broadcastWorkoutTimer: vi.fn().mockResolvedValue(undefined),
  broadcastSpotifyChanged: vi.fn().mockResolvedValue(undefined),
  broadcastEmailChanged: vi.fn().mockResolvedValue(undefined),
  fetchImapEmailsNative: vi.fn().mockResolvedValue([]),
  markImapEmailReadNative: vi.fn().mockResolvedValue(true),
  sendSmtpEmailNative: vi.fn().mockResolvedValue({ sent: true, message: "OK" }),
  listenEmailOAuthCallback: vi.fn(),
  cancelEmailOAuth: vi.fn().mockResolvedValue(undefined),
  getSpotifySmtcStatus: (...args: unknown[]) => mockGetSpotifySmtcStatus(...args),
  controlSpotifySmtc: (...args: unknown[]) => mockControlSpotifySmtc(...args),
  seekSpotifySmtc: vi.fn().mockResolvedValue(true),
  getSpotifyAudioPeak: vi.fn().mockResolvedValue(0),
  setSpotifyAudioVolume: vi.fn().mockResolvedValue(70),
  setSpotifyAudioMute: vi.fn().mockResolvedValue(true),
  cancelSpotifyOAuth: vi.fn().mockResolvedValue(undefined),
  listenSpotifyOAuthCallback: vi.fn(),
  openExternalUrl: vi.fn().mockResolvedValue(undefined),
}));

describe("Inteligência Híbrida — Modo Sem IA (Alexa) + IA na Nuvem com Tool Calling", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    await clearAiChatHistory();
    useAiActivityStore.getState().resetActivity();
    useAiActivityStore.setState({ alwaysAllowedTools: [], permissionGateEnabled: false });
    useWorkoutTimerStore.setState({ timer: { ...INITIAL_WORKOUT_TIMER } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("calcula expressões matemáticas com parser seguro sem eval", () => {
    expect(evaluateSafeMath("(12 + 8) * 3")).toBe(60);
    expect(evaluateSafeMath("15% de 240")).toBe(36);
    expect(evaluateSafeMath("2 ^ 8")).toBe(256);
    expect(evaluateSafeMath("10 / 0")).toBeNull();
    expect(evaluateSafeMath("ola mundo")).toBeNull();
  });

  it("executa comandos locais no Modo Sem IA (timer, agenda, financeiro, treino, busca e resumo)", async () => {
    // Timer
    const timerRes = await runNoAiCommand("timer 2 min");
    expect(timerRes.executedTools).toContain("start_island_timer");
    expect(useWorkoutTimerStore.getState().timer.durationSec).toBe(120);

    // Agendar evento
    const agRes = await runNoAiCommand("agendar Dentista às 15:30");
    expect(agRes.executedTools).toContain("schedule_agenda_event");
    expect(agRes.reply).toContain("Dentista");

    // Registrar gasto
    const finRes = await runNoAiCommand("gastei 48,50 com almoço");
    expect(finRes.executedTools).toContain("register_finance_transaction");
    expect(finRes.reply).toContain("almoço");

    // Criar treino
    const wkRes = await runNoAiCommand("criar treino Pernas Completo");
    expect(wkRes.executedTools).toContain("create_workout_plan");
    expect(wkRes.reply).toContain("Pernas Completo");

    // Busca local
    const searchRes = await runNoAiCommand("buscar Dentista");
    expect(searchRes.reply).toContain("Agenda: Dentista");

    // Resumo do dia
    const summaryRes = await runNoAiCommand("resumo do dia");
    expect(summaryRes.executedTools).toContain("get_daily_summary");
    expect(summaryRes.reply).toContain("Dentista");
    expect(summaryRes.reply).toContain("1 ficha(s)");
  });

  it("consulta clima via Open-Meteo no Modo Sem IA", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          results: [{ name: "Curitiba", admin1: "Paraná", latitude: -25.43, longitude: -49.27 }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 21.4,
            apparent_temperature: 20.8,
            weather_code: 0,
            wind_speed_10m: 12,
          },
          daily: {
            temperature_2m_max: [25],
            temperature_2m_min: [14],
            precipitation_probability_max: [10],
          },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const res = await runNoAiCommand("como está o clima em Curitiba?");
    expect(res.executedTools).toContain("get_weather");
    expect(res.reply).toContain("Curitiba");
    expect(res.reply).toContain("21°C");
    expect(res.reply).toContain("céu limpo");
  });

  it("exige chave de API na nuvem quando obrigatória e executa tool calling real com Gemini + thinking level", async () => {
    await expect(
      runCloudAiQuery("oi", { ...DEFAULT_AI_CONFIG, assistantMode: "cloud-ai", apiKey: "" })
    ).rejects.toThrow(/Configure sua chave de API/i);

    const phases: string[] = [];
    const fetchMock = vi
      .fn()
      // Round 1: modelo solicita tool register_finance_transaction
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    functionCall: {
                      name: "register_finance_transaction",
                      args: {
                        kind: "expense",
                        amount: 120,
                        description: "Tênis de corrida",
                        category: "Saúde",
                      },
                    },
                  },
                ],
              },
            },
          ],
        }),
      })
      // Round 2: modelo responde apos receber resultado da tool local
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [{ text: "Pronto! Registrei sua despesa de R$ 120,00 em Saúde." }],
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const res = await runCloudAiQuery(
      "Registre um gasto de 120 reais em tênis de corrida",
      {
        ...DEFAULT_AI_CONFIG,
        assistantMode: "cloud-ai",
        provider: "gemini",
        model: "gemini-2.5-flash",
        thinkingLevel: "high",
        apiKey: "test-key-123",
      },
      (phase) => phases.push(phase)
    );

    expect(res.executedTools).toEqual(["register_finance_transaction"]);
    expect(res.reply).toContain("R$ 120,00");
    expect(phases).toContain("thinking");
    expect(phases).toContain("typing");

    // Verifica envio do thinkingBudget correspondente ao nivel "high" (10240) e chave via header
    const firstCallUrl = String(fetchMock.mock.calls[0][0]);
    const firstInit = fetchMock.mock.calls[0][1] as { headers: Record<string, string>; body: string };
    expect(firstCallUrl).not.toContain("test-key-123");
    expect(firstInit.headers["x-goog-api-key"]).toBe("test-key-123");
    const firstBody = JSON.parse(firstInit.body);
    expect(firstBody.generationConfig.thinkingConfig.thinkingBudget).toBe(10240);
  });

  it("valida OpenAI (reasoning_effort + tool calling), Anthropic Claude (header CORS + thinking seletivo) e Groq/Custom", async () => {
    // 1. OpenAI o3-mini com reasoning_effort + schedule_agenda_event
    const openAiFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: null,
                tool_calls: [
                  {
                    id: "call_1",
                    function: {
                      name: "schedule_agenda_event",
                      arguments: JSON.stringify({ title: "Revisão Semanal", time: "14:00" }),
                    },
                  },
                ],
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "Agendado: Revisão Semanal às 14:00." } }],
        }),
      });
    vi.stubGlobal("fetch", openAiFetch);

    const openAiRes = await runCloudAiQuery("Agende Revisão Semanal às 14h", {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai",
      provider: "openai",
      model: "o3-mini",
      thinkingLevel: "medium",
      apiKey: "sk-test-openai",
    });

    expect(openAiRes.executedTools).toEqual(["schedule_agenda_event"]);
    expect(openAiRes.reply).toContain("Revisão Semanal");
    const openAiBody = JSON.parse(String(openAiFetch.mock.calls[0][1].body));
    expect(openAiBody.reasoning_effort).toBe("medium");

    // 2. Anthropic Claude Sonnet 4 (header CORS obrigatório + extended thinking + tool_use)
    const claudeFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          content: [
            { type: "thinking", text: "Verificando treino..." },
            {
              type: "tool_use",
              id: "tu_1",
              name: "create_workout_plan",
              input: { name: "Treino Push", type: "gym" },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          content: [{ type: "text", text: "Ficha Treino Push criada com sucesso!" }],
        }),
      });
    vi.stubGlobal("fetch", claudeFetch);

    const claudeRes = await runCloudAiQuery("Crie ficha Treino Push", {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai",
      provider: "anthropic",
      model: "claude-sonnet-4-20250514",
      thinkingLevel: "low",
      apiKey: "sk-ant-test",
    });

    expect(claudeRes.executedTools).toEqual(["create_workout_plan"]);
    expect(claudeRes.reply).toContain("Treino Push");
    const claudeInit = claudeFetch.mock.calls[0][1] as { headers: Record<string, string>; body: string };
    expect(claudeInit.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
    expect(JSON.parse(claudeInit.body).thinking).toEqual({ type: "enabled", budget_tokens: 1024 });

    // Haiku 3.5 não envia extended thinking (evita HTTP 400 real); Gemini 2.5 Pro ajusta budget off -> 128
    expect(supportsAnthropicExtendedThinking("claude-3-5-haiku-20241022")).toBe(false);
    expect(resolveGeminiThinkingConfig("gemini-2.5-pro", "off")).toEqual({ thinkingBudget: 128 });
  });

  it("testa conexão em 1 clique com diagnósticos claros (sucesso, chave inválida, cota e rede)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: "OK" }] } }] }),
      })
    );
    const okRes = await testAiConnection({
      ...DEFAULT_AI_CONFIG,
      provider: "gemini",
      apiKey: "AIza-valid",
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.message).toMatch(/Conectado ao Google Gemini/i);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        text: async () => JSON.stringify({ error: { message: "Invalid API key" } }),
      })
    );
    const authRes = await testAiConnection({
      ...DEFAULT_AI_CONFIG,
      provider: "openai",
      model: "gpt-4.1-mini",
      apiKey: "sk-bad",
    });
    expect(authRes.ok).toBe(false);
    expect(authRes.errorKind).toBe("auth");
    expect(authRes.message).toMatch(/Chave de API inválida/i);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: false,
        status: 429,
        statusText: "Too Many Requests",
        text: async () => JSON.stringify({ error: { message: "Quota exceeded" } }),
      })
    );
    const quotaRes = await testAiConnection({
      ...DEFAULT_AI_CONFIG,
      provider: "gemini",
      apiKey: "AIza-quota",
    });
    expect(quotaRes.ok).toBe(false);
    expect(quotaRes.errorKind).toBe("quota");
    expect(quotaRes.message).toMatch(/Cota esgotada/i);
  });

  it("persiste histórico multi-turno, aplica fallback transparente para Sem IA offline e integra voz com IA", async () => {
    // 1. Sem chave no modo Cloud AI -> fallback transparente para o Modo Sem IA
    const noKeyRes = await runAssistantQuery("quanto é 12 + 8?", {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai",
      apiKey: "",
    });
    expect(noKeyRes.modeUsed).toBe("no-ai");
    expect(noKeyRes.fallbackUsed).toBe(true);
    expect(noKeyRes.reply).toContain("20");

    // 2. Offline / erro de rede no modo Cloud AI -> fallback transparente para Sem IA
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")));
    const offlineRes = await runAssistantQuery("quanto é 5 * 6?", {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai",
      apiKey: "AIza-offline",
    });
    expect(offlineRes.modeUsed).toBe("no-ai");
    expect(offlineRes.fallbackUsed).toBe(true);
    expect(offlineRes.reply).toContain("30");

    // Histórico salvo no armazenamento local/SQLite
    const savedHistory = await listRecentAiChatMessages(10);
    expect(savedHistory.length).toBeGreaterThanOrEqual(4);

    // 3. Voz real (Gemini áudio WAV) -> transcrição -> envio direto para runAssistantQuery com histórico
    const voiceAndAiFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "Ouvindo..." },
                  { text: "resumo do dia" },
                ],
              },
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  { thought: true, text: "Raciocínio interno oculto" },
                  { text: "Seu dia está organizado e pronto!" },
                ],
              },
            },
          ],
        }),
      });
    vi.stubGlobal("fetch", voiceAndAiFetch);

    const cloudCfg = {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai" as const,
      provider: "gemini" as const,
      apiKey: "AIza-voice-ok",
    };

    const transcript = await transcribeWithCloudAi(new Float32Array([0.1, -0.1, 0.2]), cloudCfg);
    expect(transcript).toBe("resumo do dia");

    const aiReply = await runAssistantQuery(transcript!, cloudCfg);
    expect(aiReply.modeUsed).toBe("cloud-ai");
    expect(aiReply.reply).toBe("Seu dia está organizado e pronto!");
    expect(aiReply.reply).not.toContain("Raciocínio interno oculto");

    // Confirma que o histórico multi-turno anterior foi incluído na chamada ao Gemini
    const sentBody = JSON.parse(String(voiceAndAiFetch.mock.calls[1][1].body));
    expect(sentBody.contents.length).toBeGreaterThan(1);
  });

  it("executa comandos de Spotify no Modo Sem IA (abrir, status, pausar e próxima)", async () => {
    mockGetSpotifySmtcStatus.mockResolvedValue({
      available: true,
      isSpotify: true,
      sourceApp: "Spotify.exe",
      title: "Time",
      artist: "Pink Floyd",
      album: "The Dark Side of the Moon",
      isPlaying: true,
      playbackStatus: "playing",
      thumbnailDataUrl: null,
      positionMs: 15_000,
      durationMs: 413_000,
    });

    const openRes = await runNoAiCommand("abrir spotify");
    expect(openRes.actionTab).toBe("spotify");

    const statusRes = await runNoAiCommand("o que está tocando?");
    expect(statusRes.executedTools).toContain("control_spotify");
    expect(statusRes.reply).toContain("Time");
    expect(statusRes.reply).toContain("Pink Floyd");

    // Variações naturais em português (com e sem acento / artigo)
    for (const phrase of [
      "qual a musica que esta tocando?",
      "que música tá tocando agora",
      "qual é a música",
      "qual o nome da música?",
    ]) {
      const variantRes = await runNoAiCommand(phrase);
      expect(variantRes.executedTools).toContain("control_spotify");
      expect(variantRes.reply).toContain("Time");
    }

    // No modo Cloud AI sem chave, pergunta livre informa claramente sobre a chave de API
    const freeQuestionRes = await runAssistantQuery("me explique física quântica", {
      ...DEFAULT_AI_CONFIG,
      assistantMode: "cloud-ai",
      provider: "gemini",
      apiKey: "",
    });
    expect(freeQuestionRes.fallbackUsed).toBe(true);
    expect(freeQuestionRes.reply).toMatch(/Chave de API do Gemini não configurada/i);

    const pauseRes = await runNoAiCommand("pausar música");
    expect(pauseRes.executedTools).toContain("control_spotify");
    expect(mockControlSpotifySmtc).toHaveBeenCalledWith("pause");

    const nextRes = await runNoAiCommand("próxima música");
    expect(nextRes.executedTools).toContain("control_spotify");
    expect(mockControlSpotifySmtc).toHaveBeenCalledWith("next");
  });

  it("reconhece comandos de E-mail no Modo Sem IA e protege send_email com permissão obrigatória", async () => {
    const openEmail = await runNoAiCommand("abrir email");
    expect(openEmail.actionTab).toBe("email");

    const summaryRes = await runNoAiCommand("resumir meus emails");
    expect(summaryRes.executedTools).toContain("get_email_summary");
    expect(summaryRes.reply).toMatch(/conta de e-mail conectada/i);

    expect(
      doesToolRequirePermission("send_email", {
        to: "ana@empresa.com",
        subject: "Olá",
        body: "Tudo bem?",
      })
    ).toBe(true);
    expect(doesToolRequirePermission("get_email_summary", {})).toBe(false);
  });

  it("consulta cartões, metas, bancos e aporta em meta no Modo Sem IA com trava de permissão", async () => {
    const { saveFinanceCard, saveFinanceGoal, saveFinanceBankAccount } = await import(
      "@/lib/financeDb"
    );
    await saveFinanceCard({
      name: "Nubank",
      holderName: "Lucas",
      brand: "mastercard",
      creditLimit: 5000,
      closingDay: 25,
      dueDay: 2,
      theme: "nubank_purple",
    });
    await saveFinanceGoal({
      title: "Viagem Europa",
      targetAmount: 10000,
      currentAmount: 2000,
      category: "viagem",
    });
    await saveFinanceBankAccount({
      provider: "manual_import",
      institutionName: "Inter",
      accountName: "Conta Corrente",
      balance: 3250,
    });

    const cardsRes = await runNoAiCommand("como estão minhas faturas?");
    expect(cardsRes.executedTools).toContain("get_finance_overview");
    expect(cardsRes.reply).toContain("Nubank");

    const goalsRes = await runNoAiCommand("minhas metas");
    expect(goalsRes.executedTools).toContain("get_finance_overview");
    expect(goalsRes.reply).toContain("Viagem Europa");

    const bankRes = await runNoAiCommand("qual o saldo dos bancos?");
    expect(bankRes.executedTools).toContain("get_finance_overview");
    expect(bankRes.reply).toContain("Inter");

    const depositRes = await runNoAiCommand("aportar 500 na meta Viagem Europa");
    expect(depositRes.executedTools).toContain("contribute_finance_goal");
    expect(depositRes.reply).toContain("25%");

    expect(
      doesToolRequirePermission("contribute_finance_goal", { goal_title: "Viagem", amount: 100 })
    ).toBe(true);
    expect(doesToolRequirePermission("get_finance_overview", { focus: "cards" })).toBe(false);
  });
});
