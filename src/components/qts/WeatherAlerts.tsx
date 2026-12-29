import { Alert, AlertDescription } from "@/components/ui/alert";
import { computeAlerts } from "@/lib/weather-alerts";
import type { DayForecast } from "@/lib/weather";
import { cn } from "@/lib/utils";

export function WeatherAlerts({ forecast }: { forecast?: DayForecast }) {
  const alerts = computeAlerts(forecast);
  if (alerts.length === 0) return null;
  return (
    <div className="space-y-1 mt-1">
      {alerts.map((a, i) => (
        <Alert
          key={i}
          className={cn(
            "py-1 px-2 border",
            a.severity === "danger" && "border-destructive/60 bg-destructive/10 text-destructive",
            a.severity === "warn" && "border-amber-500/60 bg-amber-500/10 text-amber-900 dark:text-amber-100",
          )}
        >
          <AlertDescription className="text-[10px] font-semibold flex items-center gap-1 justify-center">
            <span>{a.icon}</span>
            <span>{a.label}</span>
          </AlertDescription>
        </Alert>
      ))}
    </div>
  );
}
