import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  FilePlus2,
  History,
  Users,
  ArrowRight,
  MoreVertical,
  Eye,
  Pencil,
  Copy,
  FileText,
  FileImage,
  Trash2,
  BarChart3,
  Trophy,
  UserCog,
} from "lucide-react";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Category } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import { RelacaoDocument } from "@/components/RelacaoDocument";
import { exportPDF, exportImage } from "@/lib/export";
import { useRef } from "react";
import { ABLabsSignature } from "@/components/ABLabsSignature";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
});


function catLabel(c: string) {
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}

function fmt(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("-");
  if (!y) return d;
  return `${day}/${m}/${y}`;
}

function Dashboard() {
  const CATEGORIES = useCategories();
  const { profile, isAdmin, session } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [toDelete, setToDelete] = useState<string | null>(null);
  const [exportRel, setExportRel] = useState<{
    data: Record<string, unknown>;
    atletas: { numero?: string | null; nome?: string | null }[];
    kind: "pdf" | "jpg";
    filename: string;
  } | null>(null);
  const exportRef = useRef<HTMLDivElement>(null);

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

  const total = relacoes?.length ?? 0;

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of relacoes ?? []) {
      map[r.category] = (map[r.category] ?? 0) + 1;
    }
    return map;
  }, [relacoes]);

  const visibleCategories = isAdmin ? CATEGORIES : (profile?.categories ?? []);

  const recent = (relacoes ?? []).slice(0, 6);

  const duplicate = async (id: string) => {
    const { data: rel } = await db.from("relacoes").select("*").eq("id", id).maybeSingle();
    if (!rel) return toast.error("Relação não encontrada");
    const { id: _id, created_at, updated_at, ...rest } = rel;
    const { data: novo, error } = await db
      .from("relacoes")
      .insert({ ...rest, coach_id: session!.user.id })
      .select("id")
      .single();
    if (error || !novo) return toast.error("Erro ao duplicar");
    const { data: ats } = await db.from("relacao_atletas").select("*").eq("relacao_id", id);
    if (ats?.length) {
      await db.from("relacao_atletas").insert(
        ats.map((a) => ({
          relacao_id: novo.id,
          numero: a.numero,
          nome: a.nome,
          posicao: a.posicao,
          ordem: a.ordem,
        })),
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

  const doExport = async (id: string, kind: "pdf" | "jpg") => {
    const { data: rel } = await db.from("relacoes").select("*").eq("id", id).maybeSingle();
    if (!rel) return toast.error("Relação não encontrada");
    const { data: ats } = await db
      .from("relacao_atletas")
      .select("*")
      .eq("relacao_id", id)
      .order("ordem");
    const filename = `relacao-${rel.adversario || "jogo"}-${rel.match_date || ""}`.replace(/\s+/g, "_");
    setExportRel({
      data: { ...rel },
      atletas: (ats ?? []).map((a) => ({ numero: a.numero, nome: a.nome })),
      kind,
      filename,
    });
    // wait for render
    setTimeout(async () => {
      if (!exportRef.current) return;
      try {
        if (kind === "pdf") await exportPDF(exportRef.current, filename);
        else await exportImage(exportRef.current, filename, "jpg");
        toast.success("Exportado!");
      } catch {
        toast.error("Falha ao exportar");
      } finally {
        setExportRel(null);
      }
    }, 200);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Olá, {profile?.full_name?.split(" ")[0] ?? "Treinador"} 👋
        </h1>
        <p className="mt-1 text-muted-foreground">
          Você possui {total} {total === 1 ? "relação registrada" : "relações registradas"}.
        </p>
      </div>

      {/* Top action cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link to="/nova-relacao" className="group">
          <div className="flex h-full flex-col justify-between rounded-2xl bg-primary p-6 text-primary-foreground shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl">
            <div className="flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/20">
                <FilePlus2 className="h-6 w-6" />
              </div>
              <ArrowRight className="h-5 w-5 opacity-70 transition-transform group-hover:translate-x-1" />
            </div>
            <div className="mt-6">
              <p className="text-xl font-extrabold">Nova Relação</p>
              <p className="text-sm opacity-90">Criar relação de jogo</p>
            </div>
          </div>
        </Link>

        <Link to="/historico" className="group">
          <div className="flex h-full flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <History className="h-6 w-6" />
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </div>
            <div className="mt-6">
              <p className="text-xl font-extrabold">Histórico</p>
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "relação salva" : "relações salvas"}
              </p>
            </div>
          </div>
        </Link>

        <Link to="/atletas" className="group">
          <div className="flex h-full flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <Users className="h-6 w-6" />
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </div>
            <div className="mt-6">
              <p className="text-xl font-extrabold">Atletas</p>
              <p className="text-sm text-muted-foreground">Gerenciar atletas cadastrados</p>
            </div>
          </div>
        </Link>

        <Link to="/estatisticas" className="group">
          <div className="flex h-full flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <BarChart3 className="h-6 w-6" />
              </div>
              <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
            </div>
            <div className="mt-6">
              <p className="text-xl font-extrabold">Estatísticas</p>
              <p className="text-sm text-muted-foreground">Presença dos atletas</p>
            </div>
          </div>
        </Link>

        {isAdmin && (
          <Link to="/competicoes" className="group">
            <div className="flex h-full flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Trophy className="h-6 w-6" />
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </div>
              <div className="mt-6">
                <p className="text-xl font-extrabold">Competições</p>
                <p className="text-sm text-muted-foreground">Gerenciar competições</p>
              </div>
            </div>
          </Link>
        )}

        {isAdmin && (
          <Link to="/usuarios" className="group">
            <div className="flex h-full flex-col justify-between rounded-2xl border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg">
              <div className="flex items-center justify-between">
                <div className="grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                  <UserCog className="h-6 w-6" />
                </div>
                <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" />
              </div>
              <div className="mt-6">
                <p className="text-xl font-extrabold">Treinadores</p>
                <p className="text-sm text-muted-foreground">Gerenciar acessos</p>
              </div>
            </div>
          </Link>
        )}
      </div>


      {/* Categories */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">Relações por Categoria</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {visibleCategories.map((c) => (
            <Card key={c} className="transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardContent className="flex flex-col items-center justify-center gap-1 py-6">
                <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-bold text-primary">
                  {catLabel(c)}
                </span>
                <span className="text-3xl font-extrabold">{byCategory[c] ?? 0}</span>
                <span className="text-xs text-muted-foreground">
                  {(byCategory[c] ?? 0) === 1 ? "relação" : "relações"}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Recent */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Relações Recentes</h2>
          <Link to="/historico" className="text-sm font-medium text-primary hover:underline">
            Ver todas
          </Link>
        </div>
        <Card>
          <CardContent className="divide-y p-0">
            {recent.length === 0 && (
              <p className="py-12 text-center text-sm text-muted-foreground">
                Nenhuma relação ainda.
              </p>
            )}
            {recent.map((r) => (
              <div
                key={r.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
              >
                <button
                  className="min-w-0 text-left"
                  onClick={() => navigate({ to: "/relacao/$id", params: { id: r.id } })}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary">
                      {catLabel(r.category)}
                    </span>
                    <span className="truncate font-semibold">
                      vs {r.adversario || "—"}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted-foreground">
                    {r.competition || "Sem competição"} · {fmt(r.match_date)}
                  </p>
                </button>
                <DropdownMenu>
                  <DropdownMenuTrigger className="grid h-9 w-9 shrink-0 place-items-center rounded-md hover:bg-muted">
                    <MoreVertical className="h-4 w-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => navigate({ to: "/relacao/$id", params: { id: r.id } })}
                    >
                      <Eye className="h-4 w-4" /> Visualizar
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => navigate({ to: "/relacao/$id", params: { id: r.id } })}
                    >
                      <Pencil className="h-4 w-4" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => duplicate(r.id)}>
                      <Copy className="h-4 w-4" /> Duplicar
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => doExport(r.id, "pdf")}>
                      <FileText className="h-4 w-4" /> Exportar PDF
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => doExport(r.id, "jpg")}>
                      <FileImage className="h-4 w-4" /> Exportar JPG
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => setToDelete(r.id)}
                    >
                      <Trash2 className="h-4 w-4" /> Excluir
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}
          </CardContent>
        </Card>
        <div className="flex justify-end pt-2">
          <p className="text-[10px] text-muted-foreground mr-2 self-center">Sistema desenvolvido por</p>
          <ABLabsSignature opacity={0.5} className="scale-90 origin-right" />
        </div>
      </section>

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

      {/* Hidden export doc */}
      {exportRel && (
        <div style={{ position: "fixed", left: -10000, top: 0 }} aria-hidden>
          <RelacaoDocument
            ref={exportRef}
            data={exportRel.data}
            atletas={exportRel.atletas}
          />
        </div>
      )}
    </div>
  );
}
