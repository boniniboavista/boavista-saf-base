export type ActivityKind =
  | "treino"
  | "folga"
  | "confirmar"
  | "jogo"
  | "viagem"
  | "reuniao"
  | "avaliacao"
  | "livre";

export interface Activity {
  id: string;
  kind: ActivityKind;
  local?: string;
  treino?: string;
  chegada?: string;
  apresentacao?: string;
  jogo?: string;
  obs?: string;
  text?: string;
  competitionId?: string | null;
  opponentId?: string | null;
  cellColor?: string | null;
  // Escudos — overrides visuais
  opponentCrestUrlOverride?: string | null;
  homeCrestUrlOverride?: string | null;
  hideHomeCrest?: boolean;
  hideOpponentCrest?: boolean;
  crestSize?: number | null;
  crestGap?: number | null;
  isAway?: boolean;
}

export interface Cell {
  activities: Activity[];
  /** Marca se a célula foi originada da programação recorrente. */
  fromRecurring?: boolean;
}

export type Schedule = Record<string, Record<number, Cell>>;

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function emptyActivity(kind: ActivityKind = "folga"): Activity {
  return { id: makeId(), kind };
}

export function emptyCell(): Cell {
  return { activities: [] };
}

/**
 * Aceita tanto o novo formato ({activities:[...]}) quanto o antigo
 * (campos direto na Cell) e sempre devolve o novo.
 */
export function normalizeCell(raw: unknown): Cell {
  if (!raw || typeof raw !== "object") return emptyCell();
  const r = raw as Record<string, unknown> & Partial<Cell> & Partial<Activity>;
  if (Array.isArray(r.activities)) {
    const acts = (r.activities as Activity[])
      .filter((a) => a && typeof a === "object")
      .map((a) => ({ ...a, id: a.id ?? makeId() }));
    return { activities: acts, fromRecurring: r.fromRecurring };
  }
  // Legacy: campos diretamente na cell
  const kind = (r.kind as ActivityKind | undefined) ?? "folga";
  const legacy: Activity = {
    id: makeId(),
    kind,
    local: r.local as string | undefined,
    treino: r.treino as string | undefined,
    chegada: r.chegada as string | undefined,
    apresentacao: r.apresentacao as string | undefined,
    jogo: r.jogo as string | undefined,
    obs: r.obs as string | undefined,
    text: r.text as string | undefined,
    competitionId: (r.competitionId as string | null | undefined) ?? null,
    opponentId: (r.opponentId as string | null | undefined) ?? null,
    cellColor: (r.cellColor as string | null | undefined) ?? null,
    opponentCrestUrlOverride: (r.opponentCrestUrlOverride as string | null | undefined) ?? null,
    homeCrestUrlOverride: (r.homeCrestUrlOverride as string | null | undefined) ?? null,
    hideHomeCrest: r.hideHomeCrest as boolean | undefined,
    hideOpponentCrest: r.hideOpponentCrest as boolean | undefined,
    crestSize: (r.crestSize as number | null | undefined) ?? null,
    crestGap: (r.crestGap as number | null | undefined) ?? null,
    isAway: r.isAway as boolean | undefined,
  };
  const hasAnyContent =
    legacy.local || legacy.treino || legacy.chegada || legacy.apresentacao ||
    legacy.jogo || legacy.obs || legacy.text || legacy.competitionId ||
    legacy.opponentId || kind !== "folga";
  return {
    activities: hasAnyContent ? [legacy] : [],
    fromRecurring: r.fromRecurring as boolean | undefined,
  };
}

export function normalizeSchedule(raw: unknown): Schedule {
  const out: Schedule = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [catId, days] of Object.entries(raw as Record<string, unknown>)) {
    if (!days || typeof days !== "object") continue;
    const row: Record<number, Cell> = {};
    for (const [k, v] of Object.entries(days as Record<string, unknown>)) {
      row[Number(k)] = normalizeCell(v);
    }
    out[catId] = row;
  }
  return out;
}

export function activityBg(kind: ActivityKind, override?: string | null): string | undefined {
  if (override) return override;
  switch (kind) {
    case "treino": return "var(--color-qts-treino)";
    case "folga": return "var(--color-qts-folga)";
    case "confirmar": return "var(--color-qts-confirmar)";
    case "jogo": return "var(--color-qts-jogo)";
    case "viagem": return "var(--color-qts-viagem)";
    case "reuniao": return "var(--color-qts-reuniao)";
    case "avaliacao": return "var(--color-qts-avaliacao)";
    default: return undefined;
  }
}

export const KIND_LABEL: Record<ActivityKind, string> = {
  treino: "Treino",
  folga: "Folga",
  confirmar: "A confirmar",
  jogo: "Jogo",
  viagem: "Viagem",
  reuniao: "Reunião",
  avaliacao: "Avaliação",
  livre: "Texto livre",
};
