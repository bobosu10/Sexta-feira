import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runNoAiCommand } from "@/lib/ai/noAiEngine";
import { useWeatherStore } from "@/stores/weatherStore";
import {
  fetchOpenMeteoWeather,
  loadSavedWeatherLocation,
  updateUserLocationByQuery,
} from "./weatherService";

const settingsMemory = new Map<string, string>();

vi.mock("@/lib/database", () => ({
  getDb: vi.fn().mockResolvedValue(null),
  getSetting: vi.fn().mockImplementation(async (key: string, fallback = "") => {
    return settingsMemory.get(key) ?? fallback;
  }),
  setSetting: vi.fn().mockImplementation(async (key: string, value: string) => {
    settingsMemory.set(key, value);
  }),
}));

vi.mock("@/lib/tauriBridge", () => ({
  isTauriRuntime: () => false,
  broadcastSettings: vi.fn().mockResolvedValue(undefined),
  broadcastAgendaChanged: vi.fn().mockResolvedValue(undefined),
}));

describe("weatherService — Open-Meteo (dia/noite, nascer/pôr do sol) e atualização por comando", () => {
  beforeEach(() => {
    settingsMemory.clear();
    useWeatherStore.setState({
      snapshot: null,
      location: null,
      loading: false,
      error: null,
      isDay: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("consulta Open-Meteo retornando temperatura, isDay e horários reais de nascer e pôr do sol", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("geocoding-api.open-meteo.com")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: "Rio de Janeiro",
                admin1: "Rio de Janeiro",
                country: "Brasil",
                latitude: -22.9068,
                longitude: -43.1729,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 28.6,
            apparent_temperature: 31.2,
            weather_code: 0,
            wind_speed_10m: 14,
            is_day: 0,
          },
          daily: {
            temperature_2m_max: [32.4],
            temperature_2m_min: [23.1],
            precipitation_probability_max: [15],
            sunrise: ["2026-12-26T05:18"],
            sunset: ["2026-12-26T18:43"],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const snap = await fetchOpenMeteoWeather("Rio de Janeiro");
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(snap.cityLabel).toBe("Rio de Janeiro, Rio de Janeiro");
    expect(snap.temperature).toBe(29);
    expect(snap.condition).toBe("Céu limpo");
    expect(snap.isDay).toBe(false);
    expect(snap.sunrise).toBe("05:18");
    expect(snap.sunset).toBe("18:43");
  });

  it("salva localização exata via updateUserLocationByQuery e pelo comando natural da Sexta-Feira", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("geocoding-api.open-meteo.com")) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: "Niterói",
                admin1: "Rio de Janeiro",
                country: "Brasil",
                latitude: -22.8832,
                longitude: -43.1034,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 30.2,
            apparent_temperature: 32.0,
            weather_code: 1,
            wind_speed_10m: 11,
            is_day: 1,
          },
          daily: {
            temperature_2m_max: [33],
            temperature_2m_min: [24],
            precipitation_probability_max: [10],
            sunrise: ["2026-12-26T05:17"],
            sunset: ["2026-12-26T18:42"],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    const direct = await updateUserLocationByQuery("Niterói");
    expect(direct.location.label).toBe("Niterói, Rio de Janeiro");
    const persisted = await loadSavedWeatherLocation();
    expect(persisted?.latitude).toBeCloseTo(-22.8832, 3);

    const chatRes = await runNoAiCommand("Minha localização é Niterói");
    expect(chatRes.executedTools).toContain("set_user_location");
    expect(chatRes.reply).toContain("Niterói");
    expect(useWeatherStore.getState().isDay).toBe(true);
    expect(useWeatherStore.getState().snapshot?.sunrise).toBe("05:17");
  });
});
