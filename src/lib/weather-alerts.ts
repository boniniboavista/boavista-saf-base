import type { DayForecast } from "./weather";

export interface WeatherAlert {
  icon: string;
  label: string;
  severity: "info" | "warn" | "danger";
}

/** Regras determinísticas baseadas nos dados diários do Open-Meteo. */
export function computeAlerts(day: DayForecast | undefined): WeatherAlert[] {
  if (!day) return [];
  const out: WeatherAlert[] = [];
  const code = day.code;
  const rain = day.precipitation ?? 0;
  const wind = day.windMax ?? 0;
  const tmax = day.max ?? 0;
  const tmin = day.min ?? 100;

  if (typeof code === "number" && (code === 95 || code === 96 || code === 99)) {
    out.push({ icon: "⚡", label: "Tempestade prevista", severity: "danger" });
  } else if (rain >= 20) {
    out.push({ icon: "🌧", label: `Chuva forte (${rain.toFixed(0)}mm)`, severity: "warn" });
  }
  if (tmax >= 35) out.push({ icon: "🌡", label: `Calor extremo (${Math.round(tmax)}°)`, severity: "warn" });
  if (tmin <= 5) out.push({ icon: "❄", label: `Frio intenso (${Math.round(tmin)}°)`, severity: "warn" });
  if (wind >= 50) out.push({ icon: "💨", label: `Ventania (${Math.round(wind)} km/h)`, severity: "warn" });

  return out;
}
