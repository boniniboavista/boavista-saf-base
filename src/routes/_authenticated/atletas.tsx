import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, Pencil, Trash2, History, MoreVertical, ArrowUpDown } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Category } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

export const Route = createFileRoute("/_authenticated/atletas")({
  component: Atletas,
});


interface Athlete {
  id: string;
  full_name: string;
  category: Category;
  birth_date: string | null;
  rg: string | null;
  jersey_number: string | null;
  position: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
}

function fmt(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("T")[0].split("-");
  if (!y) return d;
  return `${day}/${m}/${y}`;
}

type SortKey = "full_name" | "category" | "created_at";

function Atletas() {
  const CATEGORIES = useCategories();
  const { isAdmin, profile, session } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("full_name");
  const [editing, setEditing] = useState<Partial<Athlete> | null>(null);
  const [toDelete, setToDelete] = useState<Athlete | null>(null);
  const [historyOf, setHistoryOf] = useState<Athlete | null>(null);

  const { data } = useQuery({
    queryKey: ["all-athletes"],
    queryFn: async () => {
      const { data } = await db.from("athletes").select("*").order("full_name");
      return (data ?? []) as Athlete[];
    },
  });

  const filtered = useMemo(() => {
    let arr = (data ?? []).filter((a) =>
      a.full_name.toLowerCase().includes(q.toLowerCase()),
    );
    if (catFilter !== "all") arr = arr.filter((a) => a.category === catFilter);
    arr = [...arr].sort((a, b) => {
      if (sortKey === "created_at")
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortKey === "category") return a.category.localeCompare(b.category);
      return a.full_name.localeCompare(b.full_name);
    });
    return arr;
  }, [data, q, catFilter, sortKey, isAdmin]);

  const openNew = () =>
    setEditing({
      full_name: "",
      category: undefined,
      active: true,
    });

  const save = async () => {
    if (!editing) return;
    const name = editing.full_name?.trim();
    const cat = editing.category;
    if (!name) return toast.error("Informe o nome completo");
    if (!cat) return toast.error("Selecione a categoria");
    const payload = {
      full_name: name,
      category: cat as Category,
      birth_date: editing.birth_date || null,
      rg: editing.rg || null,
      jersey_number: editing.jersey_number || null,
      position: editing.position || null,
      notes: editing.notes || null,
      active: editing.active ?? true,
    };
    if (editing.id) {
      const { error } = await db.from("athletes").update(payload).eq("id", editing.id);
      if (error) return toast.error(error.message);
      toast.success("Atleta atualizado");
    } else {
      const { error } = await db
        .from("athletes")
        .upsert({ ...payload, created_by: session!.user.id }, {
          onConflict: "full_name,category",
          ignoreDuplicates: false,
        });
      if (error) return toast.error(error.message);
      toast.success("Atleta cadastrado");
    }
    setEditing(null);
    qc.invalidateQueries({ queryKey: ["all-athletes"] });
  };

  const remove = async () => {
    if (!toDelete) return;
    const { error } = await db.from("athletes").delete().eq("id", toDelete.id);
    if (error) toast.error(error.message);
    else toast.success("Atleta excluído");
    setToDelete(null);
    qc.invalidateQueries({ queryKey: ["all-athletes"] });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Atletas Cadastrados</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "atleta" : "atletas"}
          </p>
        </div>
        {isAdmin && (
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" /> Novo atleta
        </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Pesquisar atleta..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {(isAdmin || (profile?.categories.length ?? 0) > 1) && (
          <Select value={catFilter} onValueChange={setCatFilter}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas categorias</SelectItem>
              {(isAdmin ? CATEGORIES : (profile?.categories ?? [])).map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
          <SelectTrigger className="w-44">
            <ArrowUpDown className="h-4 w-4" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="full_name">Nome</SelectItem>
            <SelectItem value="category">Categoria</SelectItem>
            <SelectItem value="created_at">Data de cadastro</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="divide-y p-0">
          {filtered.length === 0 && (
            <p className="py-12 text-center text-muted-foreground">Nenhum atleta encontrado.</p>
          )}
          {filtered.map((a) => (
            <div key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{a.full_name}</span>
                  {!a.active && <Badge variant="secondary">Inativo</Badge>}
                </div>
                <span className="text-xs text-muted-foreground">
                  {a.category}
                  {a.jersey_number ? ` · Camisa ${a.jersey_number}` : ""}
                  {a.position ? ` · ${a.position}` : ""} · Cadastro {fmt(a.created_at)}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setHistoryOf(a)}>
                    <History className="h-4 w-4" /> Histórico
                  </DropdownMenuItem>
                  {isAdmin && (
                  <>
                  <DropdownMenuItem onClick={() => setEditing(a)}>
                    <Pencil className="h-4 w-4" /> Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setToDelete(a)}
                  >
                    <Trash2 className="h-4 w-4" /> Excluir
                  </DropdownMenuItem>
                  </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Edit/Create dialog */}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar atleta" : "Novo atleta"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nome completo</Label>
                <Input
                  value={editing.full_name ?? ""}
                  onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Categoria</Label>
                  <Select
                    value={editing.category ?? ""}
                    onValueChange={(v) => setEditing({ ...editing, category: v as Category })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Data de nascimento</Label>
                <Input
                  type="date"
                  value={editing.birth_date ?? ""}
                  onChange={(e) => setEditing({ ...editing, birth_date: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>RG</Label>
                <Input
                  value={editing.rg ?? ""}
                  onChange={(e) => setEditing({ ...editing, rg: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Número da camisa</Label>
                <Input
                  value={editing.jersey_number ?? ""}
                  onChange={(e) => setEditing({ ...editing, jersey_number: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Posição</Label>
                <Input
                  value={editing.position ?? ""}
                  onChange={(e) => setEditing({ ...editing, position: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Observações</Label>
                <Textarea
                  value={editing.notes ?? ""}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Switch
                  checked={editing.active ?? true}
                  onCheckedChange={(v) => setEditing({ ...editing, active: v })}
                />
                <Label>Atleta ativo</Label>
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

      {/* History dialog */}
      <HistoryDialog athlete={historyOf} onClose={() => setHistoryOf(null)} />

      {/* Delete confirm */}
      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir atleta?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.full_name} será removido permanentemente.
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

function HistoryDialog({
  athlete,
  onClose,
}: {
  athlete: Athlete | null;
  onClose: () => void;
}) {
  const { data } = useQuery({
    queryKey: ["athlete-history", athlete?.id],
    enabled: !!athlete,
    queryFn: async () => {
      if (!athlete) return [];
      const { data } = await db
        .from("relacao_atletas")
        .select("relacao_id, relacoes(adversario, match_date, competition, category)")
        .eq("athlete_id", athlete.id);
      const rows = (data ?? [])
        .map((r) => r.relacoes as unknown as {
          adversario: string | null;
          match_date: string | null;
          competition: string | null;
          category: string;
        } | null)
        .filter((r): r is NonNullable<typeof r> => !!r && r.category === athlete.category);
      return rows.sort(
        (a, b) =>
          new Date(b.match_date ?? 0).getTime() - new Date(a.match_date ?? 0).getTime(),
      );
    },
  });

  return (
    <Dialog open={!!athlete} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Histórico · {athlete?.full_name}</DialogTitle>
        </DialogHeader>
        <div className="max-h-80 space-y-2 overflow-auto">
          {(data ?? []).length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma participação registrada.
            </p>
          )}
          {(data ?? []).map((r, i) => (
            <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2">
              <span className="font-medium">{r.adversario || "Adversário —"}</span>
              <span className="text-sm text-muted-foreground">
                {r.competition ? `${r.competition} · ` : ""}
                {fmt(r.match_date)}
              </span>
            </div>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">
          Total de participações: <strong>{data?.length ?? 0}</strong>
        </p>
      </DialogContent>
    </Dialog>
  );
}
