import { getSetting, setSetting } from "@/lib/database";
import { broadcastSettings } from "@/lib/tauriBridge";

export interface WeatherLocation {
  name: string;
  label: string;
  latitude: number;
  longitude: number;
  country?: string;
  admin1?: string;
  source: "manual" | "auto-ip" | "default";
}

export interface WeatherSnapshot {
  cityLabel: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparentTemperature: number;
  windSpeed: number;
  weatherCode: number;
  condition: string;
  maxToday: number | null;
  minToday: number | null;
  rainChance: number | null;
  /** true quando o sol já nasceu e ainda não se pôs na localização do usuário (Open-Meteo `is_day`) */
  isDay: boolean;
  /** Horário local HH:mm do nascer do sol (ex.: "05:24") */
  sunrise: string | null;
  /** Horário local HH:mm do pôr do sol (ex.: "18:42") */
  sunset: string | null;
  fetchedAtMs: number;
}

export const WMO_WEATHER_DESCRIPTIONS: Record<number, string> = {
  0: "Céu limpo",
  1: "Predominantemente limpo",
  2: "Parcialmente nublado",
  3: "Nublado",
  45: "Neblina",
  48: "Nevoeiro",
  51: "Garoa leve",
  53: "Garoa moderada",
  55: "Garoa intensa",
  61: "Chuva fraca",
  63: "Chuva moderada",
  65: "Chuva forte",
  80: "Pancadas de chuva leves",
  81: "Pancadas de chuva moderadas",
  82: "Pancadas fortes",
  95: "Tempestade",
  96: "Tempestade com granizo",
  99: "Tempestade severa",
};

const WEATHER_LAT_KEY = "weather_lat";
const WEATHER_LON_KEY = "weather_lon";
const WEATHER_LABEL_KEY = "weather_label";
const WEATHER_SOURCE_KEY = "weather_location_source";

function extractHHMM(isoLike?: string | null): string | null {
  if (!isoLike) return null;
  const match = isoLike.match(/T(\d{2}:\d{2})/);
  return match ? match[1] : null;
}

export function computeFallbackIsDay(now: Date = new Date()): boolean {
  const hour = now.getHours();
  return hour >= 6 && hour < 18;
}

export async function loadSavedWeatherLocation(): Promise<WeatherLocation | null> {
  const [city, latRaw, lonRaw, label, source] = await Promise.all([
    getSetting("weather_city", ""),
    getSetting(WEATHER_LAT_KEY, ""),
    getSetting(WEATHER_LON_KEY, ""),
    getSetting(WEATHER_LABEL_KEY, ""),
    getSetting(WEATHER_SOURCE_KEY, ""),
  ]);

  const lat = Number.parseFloat(latRaw);
  const lon = Number.parseFloat(lonRaw);
  if (Number.isFinite(lat) && Number.isFinite(lon) && (label || city)) {
    return {
      name: city || label,
      label: label || city,
      latitude: lat,
      longitude: lon,
      source: source === "auto-ip" ? "auto-ip" : "manual",
    };
  }
  return null;
}

export async function saveUserWeatherLocation(location: WeatherLocation): Promise<WeatherLocation> {
  await Promise.all([
    setSetting("weather_city", location.name),
    setSetting(WEATHER_LAT_KEY, String(location.latitude)),
    setSetting(WEATHER_LON_KEY, String(location.longitude)),
    setSetting(WEATHER_LABEL_KEY, location.label),
    setSetting(WEATHER_SOURCE_KEY, location.source),
  ]);
  await broadcastSettings({ aiConfigUpdated: true });
  return location;
}

export async function searchWeatherLocations(query: string): Promise<WeatherLocation[]> {
  const safeQuery = query.trim();
  if (!safeQuery) return [];
  const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(safeQuery)}&count=5&language=pt&format=json`;
  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) {
    throw new Error("Não foi possível consultar o serviço de geolocalização Open-Meteo.");
  }
  const geoJson = (await geoRes.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  return (geoJson.results ?? []).map((place) => ({
    name: place.name,
    label: place.admin1 ? `${place.name}, ${place.admin1}` : place.name,
    latitude: place.latitude,
    longitude: place.longitude,
    admin1: place.admin1,
    country: place.country,
    source: "manual" as const,
  }));
}

/**
 * Detecta automaticamente a região aproximada do usuário (via GeoJS HTTPS sem chave)
 * para inicializar o clima e o ciclo Dia/Noite mesmo antes de configurar a cidade exata.
 */
export async function detectApproximateLocation(): Promise<WeatherLocation> {
  const res = await fetch("https://get.geojs.io/v1/ip/geo.json");
  if (!res.ok) {
    throw new Error("Não foi possível detectar sua região automaticamente.");
  }
  const json = (await res.json()) as {
    city?: string;
    region?: string;
    country?: string;
    latitude?: string | number;
    longitude?: string | number;
  };
  const lat = Number(json.latitude);
  const lon = Number(json.longitude);
  const name = json.city?.trim() || json.region?.trim() || "Rio de Janeiro";
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error("Coordenadas indisponíveis na detecção automática.");
  }
  return {
    name,
    label: json.region?.trim() && json.region !== name ? `${name}, ${json.region.trim()}` : name,
    latitude: lat,
    longitude: lon,
    admin1: json.region?.trim(),
    country: json.country?.trim(),
    source: "auto-ip",
  };
}

export async function fetchOpenMeteoByCoords(params: {
  latitude: number;
  longitude: number;
  cityLabel: string;
}): Promise<WeatherSnapshot> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${params.latitude}&longitude=${params.longitude}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
    `&timezone=auto&forecast_days=2`;

  const weatherRes = await fetch(forecastUrl);
  if (!weatherRes.ok) {
    throw new Error("Não foi possível obter a previsão do tempo no Open-Meteo.");
  }
  const weatherJson = (await weatherRes.json()) as {
    current?: {
      temperature_2m: number;
      apparent_temperature: number;
      weather_code: number;
      wind_speed_10m: number;
      is_day?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
      sunrise?: string[];
      sunset?: string[];
    };
  };

  const curr = weatherJson.current;
  if (!curr) {
    throw new Error("Dados climáticos indisponíveis no momento.");
  }

  const isDay =
    typeof curr.is_day === "number" ? curr.is_day === 1 : computeFallbackIsDay();

  return {
    cityLabel: params.cityLabel,
    latitude: params.latitude,
    longitude: params.longitude,
    temperature: Math.round(curr.temperature_2m),
    apparentTemperature: Math.round(curr.apparent_temperature),
    windSpeed: Math.round(curr.wind_speed_10m),
    weatherCode: curr.weather_code,
    condition: WMO_WEATHER_DESCRIPTIONS[curr.weather_code] ?? "Tempo variável",
    maxToday:
      typeof weatherJson.daily?.temperature_2m_max?.[0] === "number"
        ? Math.round(weatherJson.daily.temperature_2m_max[0])
        : null,
    minToday:
      typeof weatherJson.daily?.temperature_2m_min?.[0] === "number"
        ? Math.round(weatherJson.daily.temperature_2m_min[0])
        : null,
    rainChance:
      typeof weatherJson.daily?.precipitation_probability_max?.[0] === "number"
        ? Math.round(weatherJson.daily.precipitation_probability_max[0])
        : null,
    isDay,
    sunrise: extractHHMM(weatherJson.daily?.sunrise?.[0]),
    sunset: extractHHMM(weatherJson.daily?.sunset?.[0]),
    fetchedAtMs: Date.now(),
  };
}

export async function fetchOpenMeteoWeather(city: string): Promise<WeatherSnapshot> {
  const safeCity = city.trim() || "São Paulo";
  const matches = await searchWeatherLocations(safeCity);
  const place = matches[0];
  if (!place) {
    throw new Error(`Cidade "${safeCity}" não encontrada no Open-Meteo.`);
  }
  return fetchOpenMeteoByCoords({
    latitude: place.latitude,
    longitude: place.longitude,
    cityLabel: place.label,
  });
}

/**
 * Resolve e salva uma localização exata informada pelo usuário (por chat ou Configurações)
 * e já retorna o clima + ciclo Dia/Noite atualizado.
 */
export async function updateUserLocationByQuery(query: string): Promise<{
  location: WeatherLocation;
  weather: WeatherSnapshot;
}> {
  const matches = await searchWeatherLocations(query);
  const place = matches[0];
  if (!place) {
    throw new Error(`Não encontrei a localização "${query.trim()}". Tente informar cidade e estado (ex.: Rio de Janeiro, RJ).`);
  }
  const saved = await saveUserWeatherLocation({ ...place, source: "manual" });
  const weather = await fetchOpenMeteoByCoords({
    latitude: saved.latitude,
    longitude: saved.longitude,
    cityLabel: saved.label,
  });
  return { location: saved, weather };
}
