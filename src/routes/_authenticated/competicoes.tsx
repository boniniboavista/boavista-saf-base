import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, MoreVertical, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Category } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/competicoes")({
  component: Competicoes,
});

const ALL = "__all__";

interface Competition {
  id: string;
  name: string;
  year: number;
  category: Category | null;
  active: boolean;
}

function Competicoes() {
  const CATEGORIES = useCategories();
  const { isAdmin, session } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Partial<Competition> | null>(null);
  const [toDelete, setToDelete] = useState<Competition | null>(null);

  const { data } = useQuery({
    queryKey: ["competitions"],
    queryFn: async () => {
      const { data } = await db
        .from("competitions")
        .select("*")
        .order("year", { ascending: false })
        .order("name");
      return (data ?? []) as Competition[];
    },
  });

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md py-20 text-center text-muted-foreground">
        Acesso restrito a administradores.
      </div>
    );
  }

  const openNew = () =>
    setEditing({ name: "", year: new Date().getFullYear(), category: null, active: true });

  const save = async () => {
    if (!editing) return;
    const name = editing.name?.trim();
    if (!name) return toast.error("Informe o nome");
    if (!editing.year) return toast.error("Informe o ano");
    const payload = {
      name,
      year: Number(editing.year),
      category: editing.category ?? null,
      active: editing.active ?? true,
    };
    if (editing.id) {
      const { error } = await db.from("competitions").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Competição atualizada");
    } else {
      const { error } = await db
        .from("competitions")
        .insert({ ...payload, created_by: session!.user.id });
      if (error) return toast.error(error.message);
      toast.success("Competição criada");
    }
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["competitions"] });
  };

  const toggleActive = async (c: Competition) => {
    await db.from("competitions").update({ active: !c.active }).eq("id", c.id);
    qc.invalidateQueries({ queryKey: ["competitions"] });
  };

  const remove = async () => {
    if (!toDelete) return;
    const { error } = await db.from("competitions").delete().eq("id", toDelete.id);
    if (error) toast.error(error.message);
    else toast.success("Competição excluída");
    setToDelete(null);
    qc.invalidateQueries({ queryKey: ["competitions"] });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Competições</h1>
          <p className="text-sm text-muted-foreground">
            {data?.length ?? 0} {(data?.length ?? 0) === 1 ? "competição" : "competições"}
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" /> Nova competição
        </Button>
      </div>

      <Card>
        <CardContent className="divide-y p-0">
          {(data ?? []).length === 0 && (
            <p className="py-12 text-center text-muted-foreground">
              Nenhuma competição cadastrada.
            </p>
          )}
          {(data ?? []).map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Trophy className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{c.name}</span>
                    <Badge variant={c.active ? "default" : "secondary"}>
                      {c.active ? "Ativa" : "Inativa"}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {c.year} · {c.category ?? "Todas as categorias"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={c.active} onCheckedChange={() => toggleActive(c)} />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditing(c)}>
                      <Pencil className="h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setToDelete(c)}
                    >
                      <Trash2 className="h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar competição" : "Nova competição"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nome</Label>
                <Input
                  value={editing.name ?? ""}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ano</Label>
                <Input
                  type="number"
                  value={editing.year ?? ""}
                  onChange={(e) => setEditing({ ...editing, year: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                <Select
                  value={editing.category ?? ALL}
                  onValueChange={(v) =>
                    setEditing({ ...editing, category: v === ALL ? null : (v as Category) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>Todas</SelectItem>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Switch
                  checked={editing.active ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, active: v })}
                />
                <Label>Competição ativa</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={save}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir competição?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.name} será removida permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
