// Weather from Open-Meteo (free, no API key). Fetched by the server and kept for 15 minutes.
// Note: the free Open-Meteo service is for non-commercial use; for commercial use they sell an API key.

export type Weather = {
  city: string;
  unit: "F" | "C";
  current: { temp: number; code: number };
  days: { date: string; max: number; min: number; code: number }[];
  fetchedAt: number;
};

const CACHE_MS = 15 * 60_000;
let cache: { key: string; data: Weather } | null = null;
let lastFailure = 0; // after a failure, wait 5 minutes before trying again (keeps the TV fast)

export async function geocodeCity(query: string): Promise<{ name: string; lat: number; lon: number } | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error("Weather service not reachable");
  const data = (await res.json()) as { results?: { name: string; latitude: number; longitude: number; admin1?: string; country_code?: string }[] };
  const r = data.results?.[0];
  if (!r) return null;
  const region = r.admin1 && r.admin1 !== r.name ? `, ${r.admin1}` : "";
  return { name: `${r.name}${region}`, lat: r.latitude, lon: r.longitude };
}

export async function getWeather(city: string, lat: number, lon: number, unit: "F" | "C"): Promise<Weather | null> {
  const key = `${lat},${lon},${unit}`;
  if (cache && cache.key === key && Date.now() - cache.data.fetchedAt < CACHE_MS) return cache.data;
  if (Date.now() - lastFailure < 5 * 60_000) return cache && cache.key === key ? cache.data : null;
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
      `&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min` +
      `&forecast_days=7&timezone=auto&temperature_unit=${unit === "F" ? "fahrenheit" : "celsius"}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = (await res.json()) as {
      current: { temperature_2m: number; weather_code: number };
      daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
    };
    const data: Weather = {
      city,
      unit,
      current: { temp: Math.round(d.current.temperature_2m), code: d.current.weather_code },
      days: d.daily.time.map((date, i) => ({
        date,
        max: Math.round(d.daily.temperature_2m_max[i]),
        min: Math.round(d.daily.temperature_2m_min[i]),
        code: d.daily.weather_code[i],
      })),
      fetchedAt: Date.now(),
    };
    cache = { key, data };
    lastFailure = 0;
    return data;
  } catch (e) {
    console.warn("[weather]", (e as Error).message);
    lastFailure = Date.now();
    // Keep showing the last known weather if the service is down.
    return cache && cache.key === key ? cache.data : null;
  }
}
