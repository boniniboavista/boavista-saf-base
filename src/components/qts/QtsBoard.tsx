import { useMemo, useState } from "react";
import crest from "@/assets/bsc-logo.png";
import { DAY_LABELS, formatDayNum, weekDays } from "@/lib/week-utils";
import { activityBg, emptyCell, KIND_LABEL, type Activity, type Cell, type Schedule } from "@/lib/qts-types";
import type { Tables } from "@/lib/db-types";
import type { DayForecast } from "@/lib/weather";
import { cn } from "@/lib/utils";
import { WeatherAlerts } from "./WeatherAlerts";
import { Copy, Plus, ArrowUp, ArrowDown, Pencil, Trash2, CopyPlus } from "lucide-react";

import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
} from "@dnd-kit/core";

type Category = Tables<"categories">;
type Competition = Tables<"competitions">;
type Opponent = Tables<"opponents">;

export interface BoardProps {
  monday: Date;
  categories: Category[];
  competitions: Competition[];
  opponents: Opponent[];
  schedule: Schedule;
  weather?: Record<number, DayForecast>;
  onCellClick?: (categoryId: string, dayIndex: number, activityId?: string) => void;
  onAddActivity?: (categoryId: string, dayIndex: number) => void;
  onDuplicateActivity?: (categoryId: string, dayIndex: number, activityId: string) => void;
  onDeleteActivity?: (categoryId: string, dayIndex: number, activityId: string) => void;
  onReorderActivity?: (categoryId: string, dayIndex: number, activityId: string, direction: -1 | 1) => void;
  onCloneCategory?: (categoryId: string) => void;
  onMoveCell?: (from: { c: string; d: number }, to: { c: string; d: number }, copy: boolean) => void;
  readOnly?: boolean;
}

function cellKey(c: string, d: number) { return `${c}::${d}`; }

function joinLocals(cell: Cell): string {
  const uniques: string[] = [];
  for (const a of cell.activities) {
    const l = a.local?.trim();
    if (l && !uniques.includes(l)) uniques.push(l);
  }
  return uniques.join(" / ");
}

export function QtsBoard(props: BoardProps) {
  const {
    monday, categories, competitions, opponents, schedule, weather,
    onCellClick, onAddActivity, onDuplicateActivity, onDeleteActivity, onReorderActivity,
    onCloneCategory, onMoveCell, readOnly,
  } = props;
  const days = useMemo(() => weekDays(monday), [monday]);
  const compMap = useMemo(() => new Map(competitions.map((c) => [c.id, c])), [competitions]);
  const oppMap = useMemo(() => new Map(opponents.map((o) => [o.id, o])), [opponents]);

  const visibleCats = categories.filter((c) => !c.hidden).sort((a, b) => a.sort_order - b.sort_order);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [dragging, setDragging] = useState<{ c: string; d: number } | null>(null);

  function handleDragStart(e: DragStartEvent) {
    const [c, d] = String(e.active.id).split("::");
    setDragging({ c, d: Number(d) });
  }
  function handleDragEnd(e: DragEndEvent) {
    setDragging(null);
    if (!e.over) return;
    const [fc, fd] = String(e.active.id).split("::");
    const [tc, td] = String(e.over.id).split("::");
    if (fc === tc && fd === td) return;
    const ev = (e.activatorEvent as MouseEvent | KeyboardEvent);
    const copy = !!(ev as MouseEvent)?.ctrlKey || !!(ev as MouseEvent)?.metaKey;
    onMoveCell?.({ c: fc, d: Number(fd) }, { c: tc, d: Number(td) }, copy);
  }

  const draggingCell = dragging ? (schedule[dragging.c]?.[dragging.d] ?? null) : null;

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd} onDragCancel={() => setDragging(null)}>
      <div className="qts-board mx-auto w-full max-w-[1400px]">
        <div className="flex items-center gap-4 p-4">
          <img src={crest} alt="BSC" crossOrigin="anonymous" className="h-24 w-24 object-contain shrink-0" />
          <div className="flex-1 rounded-full border-2 border-bsc-green px-6 py-3 text-center bg-white">
            <h1 className="qts-title text-3xl font-extrabold text-bsc-green-dark tracking-wide">QTS BOAVISTA SAF BASE</h1>
            <p className="qts-title text-lg font-semibold text-bsc-green-dark">SUB 6 AO SUB 10</p>
            <p className="qts-title text-sm font-semibold text-bsc-green-dark">COORDENAÇÃO: RODRIGO TARGINE</p>
          </div>
          <img src={crest} alt="BSC" crossOrigin="anonymous" className="h-24 w-24 object-contain shrink-0" />
        </div>

        <div className="overflow-x-auto px-4 pb-4">
          <table className="w-full min-w-[1070px] border-collapse text-sm" style={{ tableLayout: "fixed" }}>
            <colgroup>
              <col style={{ width: 90 }} />
              {days.map((_, i) => <col key={i} style={{ minWidth: 140 }} />)}
            </colgroup>
            <thead>
              <tr className="bg-[color:var(--color-qts-header)]">
                <th rowSpan={2} className="border border-neutral-400 px-2 py-2 text-xs font-bold uppercase">SEMANA</th>
                {days.map((d, i) => (
                  <th key={i} className="border border-neutral-400 px-2 py-1 text-xs font-bold uppercase align-top">
                    <div>{DAY_LABELS[i]}</div>
                    {weather?.[i] && (
                      <div className="text-xs opacity-80 mt-0.5">
                        {weather[i].icon} {weather[i].min}° / {weather[i].max}°
                      </div>
                    )}
                    <WeatherAlerts forecast={weather?.[i]} />
                  </th>
                ))}
              </tr>
              <tr className="bg-[color:var(--color-qts-header)]">
                {days.map((d, i) => (
                  <th key={i} className="border border-neutral-400 px-2 py-1 text-xs font-bold">{formatDayNum(d)}</th>
                ))}
              </tr>
            </thead>
            {visibleCats.map((cat) => {
              const catRow = schedule[cat.id] ?? {};
              return (
                <tbody key={cat.id}>
                  <tr key={`${cat.id}-local`} className="bg-[color:var(--color-qts-local-bg)]">
                    <td className="border border-neutral-400 px-2 py-1 text-xs font-bold uppercase">
                      <div className="flex items-center justify-between gap-1">
                        <span>LOCAL</span>
                        {!readOnly && onCloneCategory && (
                          <button
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onCloneCategory(cat.id); }}
                            title="Copiar programação desta categoria"
                            className="opacity-60 hover:opacity-100 transition"
                            data-html2canvas-ignore="true"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                    {days.map((_, i) => {
                      const cell = (catRow[i] ?? emptyCell()) as Cell;
                      return (
                        <td key={i} className="border border-neutral-400 px-2 py-1 text-center align-middle text-xs font-semibold uppercase leading-tight whitespace-normal break-words">
                          <div className="whitespace-normal break-words">{joinLocals(cell)}</div>
                        </td>
                      );
                    })}

                  </tr>
                  <tr key={cat.id} className="qts-activity-row h-px">
                    <td className="border border-neutral-400 bg-[color:var(--color-qts-header)] px-2 py-4 text-center font-extrabold text-sm uppercase align-middle">
                      {cat.name}
                    </td>
                    {days.map((_, i) => {
                      const cell = (catRow[i] ?? emptyCell()) as Cell;
                      return (
                        <DroppableTd
                          key={i}
                          id={cellKey(cat.id, i)}
                          readOnly={!!readOnly}
                        >
                          <DraggableInner id={cellKey(cat.id, i)} disabled={!!readOnly || cell.activities.length === 0}>
                            <div className="qts-cell-content relative flex h-full min-h-[60px] flex-col gap-1">
                              {cell.activities.length === 0 && (
                                <div
                                  data-html2canvas-ignore={!readOnly ? "true" : undefined}
                                  data-edit-only={!readOnly ? "true" : undefined}
                                  className={cn("flex-1 min-h-[60px] flex items-center justify-center text-neutral-400 font-normal normal-case",
                                    !readOnly && "cursor-pointer hover:bg-neutral-100")}
                                  onClick={() => !readOnly && onAddActivity?.(cat.id, i)}
                                >
                                  {!readOnly && <span className="text-[11px]"><Plus className="inline h-3 w-3 mr-0.5" />Adicionar</span>}
                                </div>
                              )}

                              {cell.activities.map((act, idx) => (
                                <ActivityBlock
                                  key={act.id}
                                  activity={act}
                                  index={idx}
                                  total={cell.activities.length}
                                  compMap={compMap}
                                  oppMap={oppMap}
                                  readOnly={!!readOnly}
                                  onEdit={() => onCellClick?.(cat.id, i, act.id)}
                                  onDuplicate={() => onDuplicateActivity?.(cat.id, i, act.id)}
                                  onDelete={() => onDeleteActivity?.(cat.id, i, act.id)}
                                  onMoveUp={() => onReorderActivity?.(cat.id, i, act.id, -1)}
                                  onMoveDown={() => onReorderActivity?.(cat.id, i, act.id, 1)}
                                />
                              ))}
                              {!readOnly && cell.activities.length > 0 && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onAddActivity?.(cat.id, i); }}
                                  onPointerDown={(e) => e.stopPropagation()}
                                  className="absolute inset-x-0 bottom-0 z-10 text-[10px] font-semibold normal-case text-primary/80 hover:text-primary hover:bg-primary/5 py-1 flex items-center justify-center gap-1 border-t border-dashed border-primary/40 bg-white/70"
                                  data-html2canvas-ignore="true"
                                  data-edit-only="true"
                                  title="Adicionar nova atividade neste dia"
                                >
                                  <Plus className="h-3 w-3" /> Atividade
                                </button>
                              )}
                            </div>

                          </DraggableInner>
                        </DroppableTd>
                      );
                    })}
                  </tr>
                </tbody>
              );
            })}
          </table>

          <div className="mt-3 rounded-full border-2 border-bsc-green px-6 py-2 text-center bg-white">
            <p className="qts-title text-base font-bold text-bsc-green-dark uppercase tracking-wide">
              CT Boavista SAF — Estrada dos Bandeirantes, 28609 — Vargem Grande
            </p>
          </div>
        </div>
      </div>

      <DragOverlay dropAnimation={{ duration: 180 }}>
        {draggingCell && draggingCell.activities.length > 0 && (
          <div className="rounded-md border-2 border-primary bg-white/95 px-3 py-2 shadow-xl text-xs font-bold uppercase text-center">
            {draggingCell.activities.length === 1
              ? (draggingCell.activities[0].kind === "folga" ? "FOLGA"
                  : (draggingCell.activities[0].treino || draggingCell.activities[0].local || KIND_LABEL[draggingCell.activities[0].kind]))
              : `${draggingCell.activities.length} atividades`}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function DroppableTd({ id, readOnly, children }: {
  id: string; readOnly: boolean; children: React.ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <td
      ref={setNodeRef}
      className={cn(
        "qts-activity-cell h-full min-h-[60px] border border-neutral-400 p-0 align-top text-xs font-bold uppercase transition",
        isOver && "ring-2 ring-primary ring-inset",
      )}
    >
      {children}
    </td>
  );
}

function DraggableInner({ id, disabled, children }: { id: string; disabled: boolean; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn("qts-cell-drag h-full min-h-[60px] outline-none", isDragging && "opacity-30")}
    >
      {children}
    </div>
  );
}


function ActivityBlock({
  activity, index, total, compMap, oppMap, readOnly,
  onEdit, onDuplicate, onDelete, onMoveUp, onMoveDown,
}: {
  activity: Activity;
  index: number;
  total: number;
  compMap: Map<string, Competition>;
  oppMap: Map<string, Opponent>;
  readOnly: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}) {
  const comp = activity.competitionId ? compMap.get(activity.competitionId) : undefined;
  const opp = activity.opponentId ? oppMap.get(activity.opponentId) : undefined;
  const bg = comp?.color ?? activityBg(activity.kind, activity.cellColor);
  const opponentUrl = activity.opponentCrestUrlOverride ?? opp?.crest_url ?? null;
  const homeUrl = activity.homeCrestUrlOverride ?? crest;

  const stop = (e: React.SyntheticEvent) => { e.stopPropagation(); };

  return (
    <div
      className={cn(
        "qts-activity-card group h-full min-h-[60px] flex-1 px-2 py-2 text-center flex flex-col items-center justify-center whitespace-normal break-words",
        index > 0 && "border-t-2 border-neutral-500/60",
        !readOnly && "cursor-pointer hover:ring-2 hover:ring-primary/60 hover:ring-inset",
      )}
      style={{ background: bg }}
      onClick={onEdit}
    >
      <CellContent activity={activity} homeUrl={homeUrl} opponentUrl={opponentUrl} competitionName={comp?.name} opponentName={opp?.name} />


      {!readOnly && (
        <div
          className="mb-1 flex self-end gap-0.5 opacity-0 group-hover:opacity-100 transition bg-white/95 rounded shadow border p-0.5"
          data-html2canvas-ignore="true"
          onClick={stop}
          onPointerDown={stop}
        >
          {total > 1 && index > 0 && (
            <button type="button" title="Mover para cima" onClick={onMoveUp} className="p-0.5 hover:bg-neutral-100 rounded">
              <ArrowUp className="h-3 w-3" />
            </button>
          )}
          {total > 1 && index < total - 1 && (
            <button type="button" title="Mover para baixo" onClick={onMoveDown} className="p-0.5 hover:bg-neutral-100 rounded">
              <ArrowDown className="h-3 w-3" />
            </button>
          )}
          <button type="button" title="Editar" onClick={onEdit} className="p-0.5 hover:bg-neutral-100 rounded">
            <Pencil className="h-3 w-3" />
          </button>
          <button type="button" title="Duplicar" onClick={onDuplicate} className="p-0.5 hover:bg-neutral-100 rounded">
            <CopyPlus className="h-3 w-3" />
          </button>
          <button type="button" title="Excluir" onClick={onDelete} className="p-0.5 hover:bg-red-100 text-red-600 rounded">
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}

function CellContent({ activity, homeUrl, opponentUrl, competitionName, opponentName }: {
  activity: Activity; homeUrl: string; opponentUrl: string | null; competitionName?: string; opponentName?: string;
}) {
  if (activity.kind === "folga") return <span className="text-destructive font-extrabold text-base">FOLGA</span>;

  if (activity.kind === "jogo") {
    const size = activity.crestSize ?? 40;
    const gap = activity.crestGap ?? 8;
    const showHome = !activity.hideHomeCrest;
    const showOpp = !activity.hideOpponentCrest && !!opponentUrl;
    const homeName = "BOAVISTA SAF";
    const oppName = opponentName ?? "";
    const longest = Math.max(homeName.length, oppName.length);
    const nameSize = longest > 18 ? 9 : longest > 12 ? 10 : 11;
    return (
      <div className="flex w-full min-w-0 flex-col items-center leading-tight whitespace-normal">
        {competitionName && <div className="mb-1 w-full whitespace-normal break-words text-[10px] font-semibold">{competitionName}</div>}
        <div className="flex items-end justify-center w-full" style={{ gap }}>
          {activity.isAway ? (
            <>
              {showOpp && (
                <div className="flex min-w-0 flex-col items-center" style={{ maxWidth: "45%" }}>
                  <img src={opponentUrl!} alt="Adversário" crossOrigin="anonymous" style={{ width: size, height: size, objectFit: "contain" }} />
                  <div className="font-extrabold uppercase text-center leading-tight mt-0.5 break-words" style={{ fontSize: nameSize }}>{oppName}</div>
                </div>
              )}
              {(showHome && showOpp) && (
                <div className="font-extrabold self-center pb-4" style={{ fontSize: 12 }}>×</div>
              )}
              {showHome && (
                <div className="flex min-w-0 flex-col items-center" style={{ maxWidth: "45%" }}>
                  <img src={homeUrl} alt="BSC" crossOrigin="anonymous" style={{ width: size, height: size, objectFit: "contain" }} />
                  <div className="font-extrabold uppercase text-center leading-tight mt-0.5 break-words" style={{ fontSize: nameSize }}>{homeName}</div>
                </div>
              )}
            </>
          ) : (
            <>
              {showHome && (
                <div className="flex min-w-0 flex-col items-center" style={{ maxWidth: "45%" }}>
                  <img src={homeUrl} alt="BSC" crossOrigin="anonymous" style={{ width: size, height: size, objectFit: "contain" }} />
                  <div className="font-extrabold uppercase text-center leading-tight mt-0.5 break-words" style={{ fontSize: nameSize }}>{homeName}</div>
                </div>
              )}
              {(showHome && showOpp) && (
                <div className="font-extrabold self-center pb-4" style={{ fontSize: 12 }}>×</div>
              )}
              {showOpp && (
                <div className="flex min-w-0 flex-col items-center" style={{ maxWidth: "45%" }}>
                  <img src={opponentUrl!} alt="Adversário" crossOrigin="anonymous" style={{ width: size, height: size, objectFit: "contain" }} />
                  <div className="font-extrabold uppercase text-center leading-tight mt-0.5 break-words" style={{ fontSize: nameSize }}>{oppName}</div>
                </div>
              )}
            </>
          )}
        </div>
        {activity.local && <div className="mt-1 w-full whitespace-normal break-words text-[10px] font-semibold uppercase">{activity.local}</div>}
        {activity.apresentacao && <div className="w-full whitespace-normal break-words mt-0.5">APRES: {activity.apresentacao}</div>}
        {activity.jogo && <div className="w-full whitespace-normal break-words">JOGO: {activity.jogo}</div>}
        {activity.obs && <div className="w-full whitespace-normal break-words text-[10px] font-normal normal-case">{activity.obs}</div>}
      </div>
    );
  }

  if (activity.kind === "confirmar") return (
    <div className="w-full whitespace-normal break-words leading-tight">
      <div className="font-extrabold">JOGO A</div>
      <div className="font-extrabold">CONFIRMAR</div>
      {activity.obs && <div className="text-[10px] font-normal normal-case mt-1">{activity.obs}</div>}
    </div>
  );

  if (activity.kind === "livre") return <span className="whitespace-pre-wrap normal-case font-normal">{activity.text}</span>;

  // treino, viagem, reuniao, avaliacao
  const showLabel = activity.kind !== "treino";
  return (
    <div className="leading-tight">
      {showLabel && <div className="font-extrabold">{KIND_LABEL[activity.kind].toUpperCase()}</div>}
      {activity.treino && <div>{activity.kind === "treino" ? "TREINO" : "HORA"}: {activity.treino}</div>}
      {activity.chegada && <div>CHEGADA: {activity.chegada}</div>}
      {activity.obs && <div className="text-[10px] font-normal normal-case mt-1">{activity.obs}</div>}
      {!activity.treino && !activity.chegada && !activity.obs && !showLabel && (
        <span className="text-neutral-500 font-normal normal-case">{KIND_LABEL[activity.kind]}</span>
      )}
    </div>
  );
}
