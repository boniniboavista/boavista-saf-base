import { db } from "@/lib/db";
import type { Tables, TablesInsert } from "@/lib/db-types";
import { emptyActivity, type Activity, type Cell, type Schedule, type ActivityKind } from "./qts-types";

export type RecurringRow = Tables<"recurring_activities">;
export type RecurringInsert = TablesInsert<"recurring_activities">;

const KIND_SET: ReadonlySet<ActivityKind> = new Set([
  "treino", "folga", "confirmar", "jogo", "viagem", "reuniao", "avaliacao", "livre",
]);

function toKind(v: string): ActivityKind {
  return KIND_SET.has(v as ActivityKind) ? (v as ActivityKind) : "treino";
}

/** Converte uma linha da tabela em Activity. */
export function recurringToActivity(r: RecurringRow): Activity {
  const a = emptyActivity(toKind(r.kind));
  a.local = r.local ?? undefined;
  a.treino = r.treino ?? undefined;
  a.chegada = r.chegada ?? undefined;
  a.apresentacao = r.apresentacao ?? undefined;
  a.jogo = r.jogo ?? undefined;
  a.obs = r.obs ?? undefined;
  return a;
}

/**
 * Aplica todas as recorrências ativas às células da semana.
 * - Célula vazia: adiciona a atividade.
 * - Célula existente originada de recorrência (fromRecurring): adiciona (append).
 * - Célula preenchida manualmente: não modifica.
 */
export function applyRecurringToSchedule(
  base: Schedule,
  rules: RecurringRow[],
  weekStart: string,
): Schedule {
  const out: Schedule = { ...base };
  const start = new Date(weekStart + "T00:00:00Z").getTime();
  const dayMs = 86400000;

  for (const r of rules) {
    if (!r.active) continue;
    if (r.start_date && new Date(r.start_date + "T00:00:00Z").getTime() > start + 6 * dayMs) continue;
    if (r.end_date && new Date(r.end_date + "T00:00:00Z").getTime() < start) continue;

    const dayIndex = r.weekday === 0 ? 6 : r.weekday - 1;

    const catRow = { ...(out[r.category_id] ?? {}) };
    const existing = catRow[dayIndex] as Cell | undefined;
    const activity = recurringToActivity(r);
    if (!existing || existing.activities.length === 0) {
      catRow[dayIndex] = { activities: [activity], fromRecurring: true };
      out[r.category_id] = catRow;
    } else if (existing.fromRecurring) {
      catRow[dayIndex] = { activities: [...existing.activities, activity], fromRecurring: true };
      out[r.category_id] = catRow;
    }
  }

  return out;
}

export async function fetchRecurring(): Promise<RecurringRow[]> {
  const { data, error } = await db
    .from("recurring_activities")
    .select("*")
    .order("weekday");
  if (error) throw error;
  return data ?? [];
}
