import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, Copy, Pencil, Trash2, Search } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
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

export const Route = createFileRoute("/_authenticated/historico")({
  component: Historico,
});

function fmt(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}

function Historico() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [ano, setAno] = useState("");
  const [mes, setMes] = useState("");
  const [toDelete, setToDelete] = useState<string | null>(null);

  const { data: relacoes } = useQuery({
    queryKey: ["relacoes"],
    queryFn: async () => {
      const { data } = await db
        .from("relacoes")
        .select("*")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    return (relacoes ?? []).filter((r) => {
      if (q && !`${r.competition ?? ""} ${r.adversario ?? ""} ${r.local ?? ""}`.toLowerCase().includes(q.toLowerCase()))
        return false;
      if (ano && (r.match_date ?? "").slice(0, 4) !== ano) return false;
      if (mes && (r.match_date ?? "").slice(5, 7) !== mes.padStart(2, "0")) return false;
      return true;
    });
  }, [relacoes, q, ano, mes]);

  const duplicate = async (id: string) => {
    const { data: rel } = await db.from("relacoes").select("*").eq("id", id).maybeSingle();
    if (!rel) return toast.error("Relação não encontrada");
    const { id: _id, created_at, updated_at, ...rest } = rel;
    const { data: novo, error } = await db
      .from("relacoes")
      .insert({ ...rest, coach_id: session!.user.id, competition: rel.competition })
      .select("id")
      .single();
    if (error || !novo) return toast.error("Erro ao duplicar");
    const { data: ats } = await db.from("relacao_atletas").select("*").eq("relacao_id", id);
    if (ats?.length) {
      await db.from("relacao_atletas").insert(
        ats.map((a) => ({ relacao_id: novo.id, numero: a.numero, nome: a.nome, posicao: a.posicao, ordem: a.ordem })),
      );
    }
    toast.success("Relação duplicada");
    navigate({ to: "/relacao/$id", params: { id: novo.id } });
  };

  const remove = async () => {
    if (!toDelete) return;
    await db.from("relacoes").delete().eq("id", toDelete);
    await db.from("audit_logs").insert({
      user_id: session!.user.id,
      action: "delete",
      entity: "relacao",
      entity_id: toDelete,
    });
    setToDelete(null);
    qc.invalidateQueries({ queryKey: ["relacoes"] });
    toast.success("Relação excluída");
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Histórico</h1>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-50">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar competição, adversário..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Input className="w-28" placeholder="Ano" value={ano} onChange={(e) => setAno(e.target.value)} />
        <Input className="w-28" placeholder="Mês" value={mes} onChange={(e) => setMes(e.target.value)} />
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <p className="py-12 text-center text-muted-foreground">Nenhuma relação encontrada.</p>
        )}
        {filtered.map((r) => (
          <Card key={r.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p className="font-semibold">
                  {r.competition || "Sem competição"} · {r.category}
                </p>
                <p className="text-sm text-muted-foreground">
                  vs {r.adversario || "—"} · {fmt(r.match_date)} · {r.local || "—"}
                </p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" title="Abrir" onClick={() => navigate({ to: "/relacao/$id", params: { id: r.id } })}>
                  <Eye className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" title="Editar" onClick={() => navigate({ to: "/relacao/$id", params: { id: r.id } })}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" title="Duplicar" onClick={() => duplicate(r.id)}>
                  <Copy className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" title="Excluir" onClick={() => setToDelete(r.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir relação?</AlertDialogTitle>
            <AlertDialogDescription>Esta ação não pode ser desfeita.</AlertDialogDescription>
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
