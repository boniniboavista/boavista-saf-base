import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/desempenho")({ component: PerformancePage });

const fmt = (d: string) => d.split("-").reverse().join("/");
const avg = (n: number[]) => (n.length ? (n.reduce((a, b) => a + b, 0) / n.length).toFixed(1).replace(".", ",") : "–");

function PerformancePage() {
  const { isGuardian } = useAuth();
  const [selected, setSelected] = useState("");
  const athletes = useQuery({
    queryKey: ["perf-athletes"],
    queryFn: async () => ((await db.from("athletes").select("id, full_name, category").order("full_name")).data ?? []) as { id: string; full_name: string; category: string }[],
  });
  const athleteId = selected || athletes.data?.[0]?.id || "";

  const { data } = useQuery({
    queryKey: ["perf", athleteId],
    enabled: !!athleteId,
    queryFn: async () => {
      const [games, evals, criteria] = await Promise.all([
        db.athleteGames(athleteId),
        db.from("evaluations").select("relacao_id, criterion_id, score").eq("athlete_id", athleteId),
        db.from("criteria").select("id, name, sort_order").order("sort_order"),
      ]);
      return {
        games,
        evals: (evals.data ?? []) as { relacao_id: string; criterion_id: string; score: number }[],
        criteria: (criteria.data ?? []) as { id: string; name: string }[],
      };
    },
  });

  const called = data?.games.filter((g) => g.relacionado).length ?? 0;
  const total = data?.games.length ?? 0;
  const used = data?.criteria.filter((c) => data.evals.some((e) => e.criterion_id === c.id)) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-extrabold">{isGuardian ? "Meus atletas" : "Desempenho do atleta"}</h1>
      {athletes.data && !athletes.data.length && <p className="text-sm text-muted-foreground">Nenhum atleta disponível. Fale com a coordenação.</p>}
      {(athletes.data?.length ?? 0) > 1 && (
        <select className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={athleteId} onChange={(e) => setSelected(e.target.value)}>
          {athletes.data!.map((a) => <option key={a.id} value={a.id}>{a.full_name} · {a.category}</option>)}
        </select>
      )}
      {athletes.data?.length === 1 && <p className="font-semibold">{athletes.data[0].full_name} · {athletes.data[0].category}</p>}

      {data && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Card><CardContent className="p-4"><p className="text-3xl font-extrabold">{called} de {total}</p><p className="text-sm text-muted-foreground">jogos em que foi relacionado</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-3xl font-extrabold">{total ? Math.round((called / total) * 100) : 0}%</p><p className="text-sm text-muted-foreground">de presença nas relações</p></CardContent></Card>
            <Card><CardContent className="p-4"><p className="text-3xl font-extrabold">{avg(data.evals.map((e) => e.score))}</p><p className="text-sm text-muted-foreground">média geral</p></CardContent></Card>
          </div>
          <Card>
            <CardHeader><CardTitle>Jogo a jogo</CardTitle></CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="p-2">Data</th><th className="p-2">Adversário</th><th className="p-2">Relacionado</th>
                    {used.map((c) => <th key={c.id} className="p-2">{c.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {data.games.map((g) => (
                    <tr key={g.relacao_id} className="border-t">
                      <td className="p-2">{fmt(g.match_date)}</td>
                      <td className="p-2">{g.adversario ?? "–"}{g.competition && <span className="block text-xs text-muted-foreground">{g.competition}</span>}</td>
                      <td className="p-2">{g.relacionado ? "Sim" : "Não"}</td>
                      {used.map((c) => {
                        const e = data.evals.find((x) => x.relacao_id === g.relacao_id && x.criterion_id === c.id);
                        return <td key={c.id} className="p-2">{e ? String(e.score).replace(".", ",") : "–"}</td>;
                      })}
                    </tr>
                  ))}
                  {!!used.length && (
                    <tr className="border-t font-bold">
                      <td className="p-2" colSpan={3}>Média</td>
                      {used.map((c) => <td key={c.id} className="p-2">{avg(data.evals.filter((e) => e.criterion_id === c.id).map((e) => e.score))}</td>)}
                    </tr>
                  )}
                </tbody>
              </table>
              {!data.games.length && <p className="p-2 text-sm text-muted-foreground">Ainda não há jogos realizados.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
