import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Plus, Pencil, Trash2 } from "lucide-react";
import { KIND_LABEL, type ActivityKind } from "@/lib/qts-types";
import { fetchRecurring, type RecurringRow, type RecurringInsert } from "@/lib/recurring";
import type { Tables } from "@/lib/db-types";

export const Route = createFileRoute("/_authenticated/qts/recorrencia")({
  component: RecurringPage,
  head: () => ({ meta: [{ title: "Programação Recorrente — QTS" }] }),
});

const WEEKDAYS = [
  { v: 1, l: "Segunda" },
  { v: 2, l: "Terça" },
  { v: 3, l: "Quarta" },
  { v: 4, l: "Quinta" },
  { v: 5, l: "Sexta" },
  { v: 6, l: "Sábado" },
  { v: 0, l: "Domingo" },
];

type Draft = Partial<RecurringInsert> & { id?: string };

function emptyDraft(): Draft {
  return { weekday: 1, kind: "treino", active: true };
}

function RecurringPage() {
  const qc = useQueryClient();
  const rulesQ = useQuery({ queryKey: ["recurring"], queryFn: fetchRecurring });
  const catsQ = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await db.from("categories").select("*").order("sort_order")).data ?? [],
  });

  const [draft, setDraft] = useState<Draft | null>(null);

  const upsertMut = useMutation({
    mutationFn: async (d: Draft) => {
      if (!d.category_id) throw new Error("Selecione a categoria.");
      if (d.weekday === undefined || d.weekday === null) throw new Error("Selecione o dia da semana.");
      if (!d.kind) throw new Error("Selecione o tipo.");
      const payload: RecurringInsert = {
        category_id: d.category_id,
        weekday: d.weekday,
        kind: d.kind,
        local: d.local ?? null,
        treino: d.treino ?? null,
        chegada: d.chegada ?? null,
        apresentacao: d.apresentacao ?? null,
        jogo: d.jogo ?? null,
        obs: d.obs ?? null,
        active: d.active ?? true,
        start_date: d.start_date ?? null,
        end_date: d.end_date ?? null,
      };
      if (d.id) {
        const { error } = await db.from("recurring_activities").update(payload).eq("id", d.id);
        if (error) throw error;
      } else {
        const { error } = await db.from("recurring_activities").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recurring"] });
      toast.success("Recorrência salva");
      setDraft(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar"),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from("recurring_activities").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["recurring"] });
      toast.success("Recorrência removida");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao remover"),
  });

  const toggleMut = useMutation({
    mutationFn: async (r: RecurringRow) => {
      const { error } = await db.from("recurring_activities").update({ active: !r.active }).eq("id", r.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["recurring"] }),
  });

  const cats = catsQ.data ?? [];
  const catMap = new Map<string, Tables<"categories">>(cats.map((c) => [c.id, c as Tables<"categories">]));
  const rules = rulesQ.data ?? [];

  const byWeekday = new Map<number, RecurringRow[]>();
  for (const r of rules) {
    const list = byWeekday.get(r.weekday) ?? [];
    list.push(r);
    byWeekday.set(r.weekday, list);
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-3">
            <Button asChild variant="ghost" size="sm">
              <Link to="/qts"><ArrowLeft className="h-4 w-4 mr-1" /> Voltar ao quadro</Link>
            </Button>
            <div>
              <h1 className="text-2xl font-bold">Programação Recorrente</h1>
              <p className="text-sm text-muted-foreground">
                Atividades que se repetem toda semana e preenchem novas semanas automaticamente.
              </p>
            </div>
          </div>
          <Button onClick={() => setDraft(emptyDraft())}>
            <Plus className="h-4 w-4 mr-1" /> Nova recorrência
          </Button>
        </div>

        {WEEKDAYS.map(({ v, l }) => {
          const list = byWeekday.get(v) ?? [];
          return (
            <Card key={v} className="p-4">
              <h2 className="font-semibold text-base mb-3 uppercase text-bsc-green-dark">{l}</h2>
              {list.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">Nenhuma recorrência.</p>
              ) : (
                <div className="space-y-2">
                  {list.map((r) => {
                    const cat = catMap.get(r.category_id);
                    return (
                      <div key={r.id} className={`flex items-center gap-3 p-2 rounded border ${r.active ? "" : "opacity-50"}`}>
                        <Switch checked={r.active} onCheckedChange={() => toggleMut.mutate(r)} />
                        <div className="flex-1 text-sm">
                          <div className="font-semibold">
                            {cat?.name ?? "—"} · <span className="text-primary">{KIND_LABEL[r.kind as ActivityKind] ?? r.kind}</span>
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {[r.local, r.treino && `Treino ${r.treino}`, r.chegada && `Chegada ${r.chegada}`, r.jogo && `Jogo ${r.jogo}`]
                              .filter(Boolean).join(" · ") || "—"}
                          </div>
                        </div>
                        <Button size="icon" variant="ghost" onClick={() => setDraft({ ...r })}><Pencil className="h-4 w-4" /></Button>
                        <Button size="icon" variant="ghost" onClick={() => {
                          if (confirm("Remover esta recorrência?")) deleteMut.mutate(r.id);
                        }}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar recorrência" : "Nova recorrência"}</DialogTitle>
          </DialogHeader>
          {draft && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Dia da semana</Label>
                  <Select value={String(draft.weekday ?? 1)} onValueChange={(v) => setDraft({ ...draft, weekday: Number(v) })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {WEEKDAYS.map((w) => <SelectItem key={w.v} value={String(w.v)}>{w.l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Categoria</Label>
                  <Select value={draft.category_id ?? ""} onValueChange={(v) => setDraft({ ...draft, category_id: v })}>
                    <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                    <SelectContent>
                      {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <Select value={draft.kind ?? "treino"} onValueChange={(v) => setDraft({ ...draft, kind: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(KIND_LABEL) as ActivityKind[]).map((k) => (
                      <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Local</Label>
                <Input value={draft.local ?? ""} onChange={(e) => setDraft({ ...draft, local: e.target.value })} placeholder="CT Boavista SAF" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Horário do treino</Label>
                  <Input value={draft.treino ?? ""} onChange={(e) => setDraft({ ...draft, treino: e.target.value })} placeholder="16:30" />
                </div>
                <div className="space-y-1.5">
                  <Label>Chegada</Label>
                  <Input value={draft.chegada ?? ""} onChange={(e) => setDraft({ ...draft, chegada: e.target.value })} placeholder="16:15" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Observações</Label>
                <Textarea rows={2} value={draft.obs ?? ""} onChange={(e) => setDraft({ ...draft, obs: e.target.value })} />
              </div>

              <div className="flex items-center gap-2">
                <Switch checked={draft.active ?? true} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
                <Label>Ativa</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)}>Cancelar</Button>
            <Button onClick={() => draft && upsertMut.mutate(draft)} disabled={upsertMut.isPending}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
