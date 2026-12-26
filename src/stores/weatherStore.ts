import { create } from "zustand";
import { getSetting } from "@/lib/database";
import {
  computeFallbackIsDay,
  detectApproximateLocation,
  fetchOpenMeteoByCoords,
  fetchOpenMeteoWeather,
  loadSavedWeatherLocation,
  saveUserWeatherLocation,
  updateUserLocationByQuery,
  type WeatherLocation,
  type WeatherSnapshot,
} from "@/lib/weatherService";

const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;

interface WeatherStoreState {
  snapshot: WeatherSnapshot | null;
  location: WeatherLocation | null;
  loading: boolean;
  error: string | null;
  /** Dia ou Noite efetivo (usa `snapshot.isDay` da API Open-Meteo ou fallback do relógio local) */
  isDay: boolean;
  refreshWeather: (force?: boolean) => Promise<void>;
  setLocationByName: (query: string) => Promise<{
    location: WeatherLocation;
    weather: WeatherSnapshot;
  }>;
  detectAndSaveLocation: () => Promise<{
    location: WeatherLocation;
    weather: WeatherSnapshot;
  }>;
  applyExternalSnapshot: (snapshot: WeatherSnapshot, location?: WeatherLocation | null) => void;
}

export const useWeatherStore = create<WeatherStoreState>((set, get) => ({
  snapshot: null,
  location: null,
  loading: false,
  error: null,
  isDay: computeFallbackIsDay(),

  refreshWeather: async (force = false) => {
    const state = get();
    if (state.loading) return;
    if (
      !force &&
      state.snapshot &&
      Date.now() - state.snapshot.fetchedAtMs < WEATHER_CACHE_TTL_MS
    ) {
      return;
    }

    // Evita chamadas reais à rede durante testes automatizados não-climáticos
    if (import.meta.env.MODE === "test" && !force) {
      set({ isDay: computeFallbackIsDay() });
      return;
    }

    set({ loading: true, error: null });
    try {
      const savedLoc = await loadSavedWeatherLocation();
      if (savedLoc) {
        const snap = await fetchOpenMeteoByCoords({
          latitude: savedLoc.latitude,
          longitude: savedLoc.longitude,
          cityLabel: savedLoc.label,
        });
        set({
          location: savedLoc,
          snapshot: snap,
          isDay: snap.isDay,
          loading: false,
          error: null,
        });
        return;
      }

      const configuredCity = (await getSetting("weather_city", "")).trim();
      if (configuredCity) {
        const snap = await fetchOpenMeteoWeather(configuredCity);
        const loc: WeatherLocation = {
          name: configuredCity,
          label: snap.cityLabel,
          latitude: snap.latitude,
          longitude: snap.longitude,
          source: "manual",
        };
        set({ location: loc, snapshot: snap, isDay: snap.isDay, loading: false, error: null });
        return;
      }

      // Se o usuário ainda não definiu cidade, tenta detecção automática pela região do IP
      try {
        const detected = await detectApproximateLocation();
        await saveUserWeatherLocation(detected);
        const snap = await fetchOpenMeteoByCoords({
          latitude: detected.latitude,
          longitude: detected.longitude,
          cityLabel: detected.label,
        });
        set({
          location: detected,
          snapshot: snap,
          isDay: snap.isDay,
          loading: false,
          error: null,
        });
      } catch {
        const snap = await fetchOpenMeteoWeather("Rio de Janeiro");
        set({ snapshot: snap, isDay: snap.isDay, loading: false, error: null });
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : "Clima indisponível offline.",
        isDay: computeFallbackIsDay(),
      });
    }
  },

  setLocationByName: async (query: string) => {
    set({ loading: true, error: null });
    try {
      const result = await updateUserLocationByQuery(query);
      set({
        location: result.location,
        snapshot: result.weather,
        isDay: result.weather.isDay,
        loading: false,
        error: null,
      });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível atualizar a localização.";
      set({ loading: false, error: message });
      throw err;
    }
  },

  detectAndSaveLocation: async () => {
    set({ loading: true, error: null });
    try {
      const detected = await detectApproximateLocation();
      const saved = await saveUserWeatherLocation(detected);
      const snap = await fetchOpenMeteoByCoords({
        latitude: saved.latitude,
        longitude: saved.longitude,
        cityLabel: saved.label,
      });
      set({
        location: saved,
        snapshot: snap,
        isDay: snap.isDay,
        loading: false,
        error: null,
      });
      return { location: saved, weather: snap };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Não foi possível detectar sua região.";
      set({ loading: false, error: message });
      throw err;
    }
  },

  applyExternalSnapshot: (snapshot, location) => {
    set((prev) => ({
      snapshot,
      location: location !== undefined ? location : prev.location,
      isDay: snapshot.isDay,
      error: null,
    }));
  },
}));
