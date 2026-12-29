// Client-side Open-Meteo forecast (no API key required, CORS enabled).
// Vargem Grande / CT Boavista SAF
const LAT = -22.9736;
const LON = -43.4747;

export interface DayForecast {
  min?: number;
  max?: number;
  icon?: string;
  label?: string;
  code?: number;
  precipitation?: number;
  windMax?: number;
}

function wmo(code: number): { icon: string; label: string } {
  if (code === 0) return { icon: "☀️", label: "Céu limpo" };
  if (code === 1) return { icon: "🌤️", label: "Predomínio de sol" };
  if (code === 2) return { icon: "⛅", label: "Parc. nublado" };
  if (code === 3) return { icon: "☁️", label: "Nublado" };
  if (code === 45 || code === 48) return { icon: "🌫️", label: "Neblina" };
  if (code >= 51 && code <= 57) return { icon: "🌦️", label: "Garoa" };
  if (code >= 61 && code <= 67) return { icon: "🌧️", label: "Chuva" };
  if (code >= 71 && code <= 77) return { icon: "❄️", label: "Neve" };
  if (code >= 80 && code <= 82) return { icon: "🌧️", label: "Pancadas" };
  if (code >= 85 && code <= 86) return { icon: "🌨️", label: "Neve" };
  if (code >= 95) return { icon: "⛈️", label: "Trovoadas" };
  return { icon: "🌤️", label: "Previsão" };
}

function addDaysISO(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export async function getWeeklyForecast(weekStart: string): Promise<Record<number, DayForecast>> {
  const end = addDaysISO(weekStart, 6);
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${LAT}&longitude=${LON}` +
    `&daily=temperature_2m_max,temperature_2m_min,weathercode,precipitation_sum,windspeed_10m_max` +
    `&timezone=America%2FSao_Paulo` +
    `&start_date=${weekStart}&end_date=${end}`;

  const res = await fetch(url);
  if (!res.ok) {
    console.warn("[weather] request failed", res.status);
    return {};
  }
  const json = (await res.json()) as {
    daily?: {
      time: string[];
      temperature_2m_max: number[];
      temperature_2m_min: number[];
      weathercode: number[];
      precipitation_sum?: number[];
      windspeed_10m_max?: number[];
    };
  };
  const d = json.daily;
  if (!d?.time) return {};

  const out: Record<number, DayForecast> = {};
  const byDate = new Map<string, DayForecast>();
  for (let i = 0; i < d.time.length; i++) {
    const code = d.weathercode[i] ?? -1;
    const w = wmo(code);
    byDate.set(d.time[i], {
      min: Math.round(d.temperature_2m_min[i]),
      max: Math.round(d.temperature_2m_max[i]),
      icon: w.icon,
      label: w.label,
      code,
      precipitation: d.precipitation_sum?.[i],
      windMax: d.windspeed_10m_max?.[i],
    });
  }
  for (let i = 0; i < 7; i++) {
    const key = addDaysISO(weekStart, i);
    const f = byDate.get(key);
    if (f) out[i] = f;
  }
  return out;
}
