import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Tables } from "@/lib/db-types";
import { emptyActivity, type Activity, type Cell, type Schedule } from "@/lib/qts-types";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  categories: Tables<"categories">[];
  fromCategoryId: string;
  schedule: Schedule;
  onApply: (nextSchedule: Schedule) => void;
}

type Field = "local" | "horarios" | "obs" | "competicoes" | "jogos";

const FIELDS: { key: Field; label: string }[] = [
  { key: "local", label: "Locais" },
  { key: "horarios", label: "Horários (treino, chegada, apresentação, jogo)" },
  { key: "obs", label: "Observações" },
  { key: "competicoes", label: "Competições" },
  { key: "jogos", label: "Jogos (adversário, escudo)" },
];

function copyActivity(src: Activity, opts: Set<Field>): Activity {
  const out = emptyActivity(src.kind);
  if (opts.has("local")) out.local = src.local;
  if (opts.has("horarios")) {
    out.treino = src.treino;
    out.chegada = src.chegada;
    out.apresentacao = src.apresentacao;
    out.jogo = src.jogo;
  }
  if (opts.has("obs")) out.obs = src.obs;
  if (opts.has("competicoes")) out.competitionId = src.competitionId;
  if (opts.has("jogos")) {
    out.opponentId = src.opponentId;
    out.opponentCrestUrlOverride = src.opponentCrestUrlOverride;
  }
  // preserva texto livre e cor
  out.text = src.text;
  out.cellColor = src.cellColor;
  return out;
}

export function CloneCategoryDialog(props: Props) {
  const { open, onOpenChange, categories, fromCategoryId, schedule, onApply } = props;
  const [toId, setToId] = useState<string>("");
  const [fields, setFields] = useState<Set<Field>>(
    new Set(["local", "horarios", "obs", "competicoes", "jogos"] as Field[]),
  );

  const fromName = categories.find((c) => c.id === fromCategoryId)?.name ?? "";
  const others = categories.filter((c) => c.id !== fromCategoryId);

  function toggle(f: Field) {
    setFields((s) => {
      const next = new Set(s);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });
  }

  function apply() {
    if (!toId) return;
    const src = schedule[fromCategoryId] ?? {};
    const nextRow: Record<number, Cell> = {};
    for (const [k, v] of Object.entries(src)) {
      const srcCell = v as Cell;
      nextRow[Number(k)] = {
        activities: srcCell.activities.map((a) => copyActivity(a, fields)),
      };
    }
    const next: Schedule = { ...schedule, [toId]: nextRow };
    onApply(next);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Copiar programação da categoria</DialogTitle>
          <DialogDescription>
            De <strong>{fromName}</strong> para outra categoria (sobrescreve o destino nesta semana).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Categoria destino</Label>
            <Select value={toId} onValueChange={setToId}>
              <SelectTrigger><SelectValue placeholder="Escolha uma categoria" /></SelectTrigger>
              <SelectContent>
                {others.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>O que copiar</Label>
            <div className="space-y-2">
              {FIELDS.map((f) => (
                <label key={f.key} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={fields.has(f.key)} onCheckedChange={() => toggle(f.key)} />
                  {f.label}
                </label>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={apply} disabled={!toId}>Copiar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
