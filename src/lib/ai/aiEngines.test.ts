import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_AI_CONFIG } from "./aiConfig";
import { runCloudAiQuery } from "./cloudAiEngine";
import { evaluateSafeMath, runNoAiCommand } from "./noAiEngine";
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
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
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

    // Verifica envio do thinkingBudget correspondente ao nivel "high" (10240)
    const firstBody = JSON.parse(String(fetchMock.mock.calls[0][1].body));
    expect(firstBody.generationConfig.thinkingConfig.thinkingBudget).toBe(10240);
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

    const pauseRes = await runNoAiCommand("pausar música");
    expect(pauseRes.executedTools).toContain("control_spotify");
    expect(mockControlSpotifySmtc).toHaveBeenCalledWith("pause");

    const nextRes = await runNoAiCommand("próxima música");
    expect(nextRes.executedTools).toContain("control_spotify");
    expect(mockControlSpotifySmtc).toHaveBeenCalledWith("next");
  });
});
