import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { QtsBoard } from "@/components/qts/QtsBoard";
import { CellEditor } from "@/components/qts/CellEditor";
import { CloneCategoryDialog } from "@/components/qts/CloneCategoryDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { mondayOf, toISODate, weekRangeLabel, DAY_LABELS, weekDays } from "@/lib/week-utils";
import { emptyActivity, normalizeSchedule, type Activity, type Cell, type Schedule } from "@/lib/qts-types";
import { exportPdf, exportPng, exportJpg } from "@/lib/qts-export";
import { getWeeklyForecast } from "@/lib/weather";
import { applyRecurringToSchedule, fetchRecurring } from "@/lib/recurring";
import { ChevronLeft, ChevronRight, CalendarDays, FileImage, FileText, Copy, Loader2, Repeat } from "lucide-react";
import type { Tables } from "@/lib/db-types";

export const Route = createFileRoute("/_authenticated/qts")({
  component: QtsPage,
  head: () => ({ meta: [{ title: "Quadro Semanal — QTS Boavista SAF" }] }),
});

function QtsPage() {
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const boardRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const { isAdmin } = useAuth();

  const catsQ = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data, error } = await db.from("categories").select("*").order("sort_order");
      if (error) throw error; return data as Tables<"categories">[];
    },
  });
  const locsQ = useQuery({
    queryKey: ["locations"],
    queryFn: async () => (await db.from("locations").select("*").order("name")).data ?? [],
  });
  const compsQ = useQuery({
    queryKey: ["competitions"],
    queryFn: async () => (await db.from("competitions").select("*").order("name")).data ?? [],
  });
  const oppsQ = useQuery({
    queryKey: ["opponents"],
    queryFn: async () => (await db.from("opponents").select("*").order("name")).data ?? [],
  });
  const recurringQ = useQuery({
    queryKey: ["recurring"],
    queryFn: fetchRecurring,
  });

  const weekKey = toISODate(monday);
  const weekQ = useQuery({
    queryKey: ["week", weekKey],
    queryFn: async () => {
      const { data, error } = await db.from("weeks").select("*").eq("week_start", weekKey).maybeSingle();
      if (error) throw error;
      return data as Tables<"weeks"> | null;
    },
  });

  const weatherQ = useQuery({
    queryKey: ["weather", weekKey],
    queryFn: () => getWeeklyForecast(weekKey),
    staleTime: 1000 * 60 * 30,
  });

  const schedule: Schedule = useMemo(
    () => normalizeSchedule(weekQ.data?.schedule),
    [weekQ.data?.schedule],
  );

  const saveMut = useMutation({
    mutationFn: async (nextSchedule: Schedule) => {
      const { data: existing } = await db.from("weeks").select("id").eq("week_start", weekKey).maybeSingle();
      const payload = nextSchedule as unknown as Tables<"weeks">["schedule"];
      if (existing) {
        const { error } = await db.from("weeks").update({ schedule: payload }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("weeks").insert({ week_start: weekKey, schedule: payload });
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["week", weekKey] }); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar"),
  });

  // Aplica programação recorrente automaticamente na primeira vez que uma semana é aberta e está vazia.
  const appliedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!isAdmin || weekQ.isLoading || recurringQ.isLoading) return;
    if (appliedRef.current === weekKey) return;
    const rules = recurringQ.data ?? [];
    if (rules.length === 0) return;
    const isEmpty = !weekQ.data || Object.keys(schedule).length === 0;
    if (!isEmpty) { appliedRef.current = weekKey; return; }
    const next = applyRecurringToSchedule(schedule, rules, weekKey);
    if (Object.keys(next).length > 0) {
      appliedRef.current = weekKey;
      saveMut.mutate(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekKey, weekQ.data, recurringQ.data]);

  const [editing, setEditing] = useState<{ categoryId: string; dayIndex: number; activityId?: string } | null>(null);
  const [cloneFrom, setCloneFrom] = useState<string | null>(null);

  const editingActivity: Activity | null = useMemo(() => {
    if (!editing) return null;
    const cell = schedule[editing.categoryId]?.[editing.dayIndex];
    if (!editing.activityId) return null; // modo "novo"
    return cell?.activities.find((a) => a.id === editing.activityId) ?? null;
  }, [editing, schedule]);

  const editingCategoryName = useMemo(
    () => catsQ.data?.find((c) => c.id === editing?.categoryId)?.name ?? "",
    [catsQ.data, editing],
  );

  function updateCell(catId: string, dayIndex: number, updater: (cell: Cell) => Cell) {
    const next: Schedule = { ...schedule };
    const row = { ...(next[catId] ?? {}) };
    const current: Cell = row[dayIndex] ?? { activities: [] };
    const updated = updater(current);
    if (updated.activities.length === 0) {
      delete row[dayIndex];
    } else {
      row[dayIndex] = { ...updated, fromRecurring: false };
    }
    next[catId] = row;
    saveMut.mutate(next);
  }

  function saveActivity(activity: Activity) {
    if (!editing) return;
    updateCell(editing.categoryId, editing.dayIndex, (cell) => {
      const exists = cell.activities.some((a) => a.id === activity.id);
      const activities = exists
        ? cell.activities.map((a) => (a.id === activity.id ? activity : a))
        : [...cell.activities, activity];
      return { ...cell, activities };
    });
  }

  function addActivity(categoryId: string, dayIndex: number) {
    setEditing({ categoryId, dayIndex, activityId: undefined });
  }

  function duplicateActivity(categoryId: string, dayIndex: number, activityId: string) {
    updateCell(categoryId, dayIndex, (cell) => {
      const src = cell.activities.find((a) => a.id === activityId);
      if (!src) return cell;
      const clone: Activity = { ...src, id: emptyActivity().id };
      const idx = cell.activities.findIndex((a) => a.id === activityId);
      const activities = [...cell.activities];
      activities.splice(idx + 1, 0, clone);
      return { ...cell, activities };
    });
  }

  function deleteActivity(categoryId: string, dayIndex: number, activityId: string) {
    updateCell(categoryId, dayIndex, (cell) => ({
      ...cell,
      activities: cell.activities.filter((a) => a.id !== activityId),
    }));
  }

  function reorderActivity(categoryId: string, dayIndex: number, activityId: string, direction: -1 | 1) {
    updateCell(categoryId, dayIndex, (cell) => {
      const idx = cell.activities.findIndex((a) => a.id === activityId);
      const target = idx + direction;
      if (idx < 0 || target < 0 || target >= cell.activities.length) return cell;
      const activities = [...cell.activities];
      [activities[idx], activities[target]] = [activities[target], activities[idx]];
      return { ...cell, activities };
    });
  }

  function moveCell(from: { c: string; d: number }, to: { c: string; d: number }, copy: boolean) {
    const src = schedule[from.c]?.[from.d];
    if (!src || src.activities.length === 0) return;
    const next: Schedule = { ...schedule };
    const toRow = { ...(next[to.c] ?? {}) };
    toRow[to.d] = { activities: src.activities.map((a) => ({ ...a })), fromRecurring: false };
    next[to.c] = toRow;
    if (!copy) {
      const fromRow = { ...(next[from.c] ?? {}) };
      delete fromRow[from.d];
      next[from.c] = fromRow;
    }
    saveMut.mutate(next, {
      onSuccess: () => toast.success(copy ? "Célula copiada" : "Célula movida"),
    });
  }

  async function duplicatePreviousWeek() {
    const prevKey = toISODate(addDays(monday, -7));
    const { data } = await db.from("weeks").select("schedule").eq("week_start", prevKey).maybeSingle();
    if (!data?.schedule) { toast.info("Semana anterior está vazia."); return; }
    const normalized = normalizeSchedule(data.schedule);
    saveMut.mutate(normalized, { onSuccess: () => toast.success("Semana anterior copiada.") });
  }

  const loading = catsQ.isLoading || weekQ.isLoading;

  return (
    <div className="p-4 md:p-6">
      <div className="mx-auto max-w-[1400px] space-y-4">
        <Card className="p-3 flex flex-wrap items-center gap-2 justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => setMonday(mondayOf(new Date()))}>
              <CalendarDays className="h-4 w-4 mr-1" /> Hoje
            </Button>
            <Button variant="outline" size="icon" onClick={() => setMonday((m) => addDays(m, -7))}><ChevronLeft className="h-4 w-4" /></Button>
            <div className="text-sm font-semibold px-2 min-w-[220px] text-center">
              Semana de {weekRangeLabel(monday)}
            </div>
            <Button variant="outline" size="icon" onClick={() => setMonday((m) => addDays(m, 7))}><ChevronRight className="h-4 w-4" /></Button>
            <Badge variant={weekQ.data?.status === "published" ? "default" : "secondary"}>
              {weekQ.data?.status === "published" ? "Publicado" : "Rascunho"}
            </Badge>
            {saveMut.isPending && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && (
              <>
            <Button asChild variant="outline" size="sm">
              <Link to="/qts/recorrencia"><Repeat className="h-4 w-4 mr-1" /> Recorrência</Link>
            </Button>
            <Button variant="outline" size="sm" onClick={duplicatePreviousWeek}>
              <Copy className="h-4 w-4 mr-1" /> Duplicar semana anterior
            </Button>
              </>
            )}
            <Button size="sm" variant="secondary" onClick={() => boardRef.current && exportPng(boardRef.current, monday)}>
              <FileImage className="h-4 w-4 mr-1" /> PNG
            </Button>
            <Button size="sm" variant="secondary" onClick={() => boardRef.current && exportJpg(boardRef.current, monday)}>
              <FileImage className="h-4 w-4 mr-1" /> JPG
            </Button>
            <Button size="sm" onClick={() => boardRef.current && exportPdf(boardRef.current, monday)}>
              <FileText className="h-4 w-4 mr-1" /> PDF
            </Button>
          </div>
        </Card>

        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <div ref={boardRef} style={{ width: 1400 }}>
            {loading ? (
              <div className="p-12 text-center text-muted-foreground">Carregando...</div>
            ) : (
              <QtsBoard
                readOnly={!isAdmin}
                monday={monday}
                categories={catsQ.data ?? []}
                competitions={compsQ.data ?? []}
                opponents={oppsQ.data ?? []}
                schedule={schedule}
                weather={weatherQ.data}
                onCellClick={(categoryId, dayIndex, activityId) => setEditing({ categoryId, dayIndex, activityId })}
                onAddActivity={addActivity}
                onDuplicateActivity={duplicateActivity}
                onDeleteActivity={deleteActivity}
                onReorderActivity={reorderActivity}
                onCloneCategory={(catId) => setCloneFrom(catId)}
                onMoveCell={moveCell}
              />
            )}
          </div>
        </div>

        {isAdmin && <p className="text-xs text-muted-foreground text-center">
          Clique em uma atividade para editar. Use “+ Atividade” para adicionar outra ao mesmo dia. Arraste a célula
          para mover entre dias/categorias; segure Ctrl (⌘) ao soltar para copiar. Use o ícone
          <Copy className="inline h-3 w-3 mx-1" />
          na linha LOCAL para copiar a programação de uma categoria.
        </p>}
      </div>

      <CellEditor
        open={!!editing}
        onOpenChange={(o) => !o && setEditing(null)}
        activity={editingActivity}
        categoryName={editingCategoryName}
        dayLabel={editing ? `${DAY_LABELS[editing.dayIndex]} — ${format(weekDays(monday)[editing.dayIndex], "dd/MM", { locale: ptBR })}` : ""}
        locations={locsQ.data ?? []}
        competitions={compsQ.data ?? []}
        opponents={oppsQ.data ?? []}
        onSave={saveActivity}
        onDelete={editing?.activityId ? () => deleteActivity(editing.categoryId, editing.dayIndex, editing.activityId as string) : undefined}
        onOpponentUpdated={() => qc.invalidateQueries({ queryKey: ["opponents"] })}
      />

      <CloneCategoryDialog
        open={!!cloneFrom}
        onOpenChange={(o) => !o && setCloneFrom(null)}
        categories={catsQ.data ?? []}
        fromCategoryId={cloneFrom ?? ""}
        schedule={schedule}
        onApply={(next) => saveMut.mutate(next, { onSuccess: () => toast.success("Programação copiada") })}
      />
    </div>
  );
}
