import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: Configuracoes,
});

function Configuracoes() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [clubName, setClubName] = useState("");
  const [primary, setPrimary] = useState("#0B6B22");
  const [dark, setDark] = useState("#064E18");
  const [logoUrl, setLogoUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !isAdmin) navigate({ to: "/dashboard", replace: true });
  }, [loading, isAdmin, navigate]);

  useEffect(() => {
    db.from("app_settings").select("*").eq("id", 1).maybeSingle().then(({ data }) => {
      if (data) {
        setClubName(data.club_name);
        setPrimary(data.primary_color);
        setDark(data.dark_color);
        setLogoUrl(data.logo_url ?? "");
      }
    });
  }, []);

  const { data: stats } = useQuery({
    queryKey: ["admin-stats"],
    enabled: isAdmin,
    queryFn: async () => {
      const [{ data: athletes }, { data: relacoes }, { data: profiles }, { data: logs }] =
        await Promise.all([
          db.from("athletes").select("category"),
          db.from("relacoes").select("coach_id, category"),
          db.from("profiles").select("id, full_name"),
          db
            .from("audit_logs")
            .select("action, created_at, entity")
            .order("created_at", { ascending: false })
            .limit(15),
        ]);
      const byCat: Record<string, number> = {};
      athletes?.forEach((a) => (byCat[a.category] = (byCat[a.category] ?? 0) + 1));
      const nameById = new Map<string, string>(profiles?.map((p) => [p.id, p.full_name]));
      const byCoach: Record<string, number> = {};
      relacoes?.forEach((r) => {
        const n = nameById.get(r.coach_id) ?? "—";
        byCoach[n] = (byCoach[n] ?? 0) + 1;
      });
      return { byCat, byCoach, logs: logs ?? [] };
    },
  });

  const save = async () => {
    setSaving(true);
    const { error } = await db
      .from("app_settings")
      .update({ club_name: clubName, primary_color: primary, dark_color: dark, logo_url: logoUrl || null })
      .eq("id", 1);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Configurações salvas");
  };

  if (!loading && !isAdmin) {
    return (
      <div className="mx-auto max-w-md py-20 text-center text-muted-foreground">
        Acesso restrito a administradores.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Configurações</h1>


      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Identidade visual</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nome do clube</Label>
              <Input value={clubName} onChange={(e) => setClubName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>URL do logo (opcional)</Label>
              <Input value={logoUrl} onChange={(e) => setLogoUrl(e.target.value)} placeholder="https://..." />
            </div>
            <div className="flex gap-4">
              <div className="space-y-1.5">
                <Label>Cor principal</Label>
                <Input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-10 w-20 p-1" />
              </div>
              <div className="space-y-1.5">
                <Label>Cor escura</Label>
                <Input type="color" value={dark} onChange={(e) => setDark(e.target.value)} className="h-10 w-20 p-1" />
              </div>
            </div>
            <Button onClick={save} disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Atletas por categoria</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(stats?.byCat ?? {}).map(([cat, n]) => (
              <div key={cat} className="flex justify-between text-sm">
                <span>{cat}</span>
                <span className="font-semibold">{n}</span>
              </div>
            ))}
            {!Object.keys(stats?.byCat ?? {}).length && (
              <p className="text-sm text-muted-foreground">Sem dados</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Relações por treinador</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {Object.entries(stats?.byCoach ?? {}).map(([n, c]) => (
              <div key={n} className="flex justify-between text-sm">
                <span>{n}</span>
                <span className="font-semibold">{c}</span>
              </div>
            ))}
            {!Object.keys(stats?.byCoach ?? {}).length && (
              <p className="text-sm text-muted-foreground">Sem dados</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Logs recentes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {stats?.logs.map((l, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span>{l.action} · {l.entity}</span>
                <span className="text-muted-foreground">
                  {new Date(l.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
            ))}
            {!stats?.logs.length && <p className="text-sm text-muted-foreground">Sem registros</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
