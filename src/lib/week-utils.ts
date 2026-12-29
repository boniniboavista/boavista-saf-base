import { addDays, format, startOfWeek, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export const DAY_LABELS = [
  "SEGUNDA FEIRA",
  "TERÇA FEIRA",
  "QUARTA FEIRA",
  "QUINTA FEIRA",
  "SEXTA FEIRA",
  "SÁBADO",
  "DOMINGO",
];

export function mondayOf(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 });
}

export function weekDays(monday: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

export function formatDayNum(d: Date): string {
  return format(d, "dd/MM", { locale: ptBR });
}

export function weekRangeLabel(monday: Date): string {
  const sun = addDays(monday, 6);
  return `${format(monday, "dd/MM/yyyy")} — ${format(sun, "dd/MM/yyyy")}`;
}

export function weekFileName(monday: Date, ext: string): string {
  const sun = addDays(monday, 6);
  return `QTS Semana de ${format(monday, "dd")} a ${format(sun, "dd")}.${ext}`;
}

export function toISODate(d: Date): string {
  return format(d, "yyyy-MM-dd");
}

export function fromISODate(s: string): Date {
  return parseISO(s);
}
