import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/avaliacoes")({ component: EvaluationsPage });

interface Game { id: string; category: string; match_date: string | null; adversario: string | null }
interface Player { athlete_id: string; nome: string }
interface Criterion { id: string; name: string; active: boolean }
const key = (a: string, c: string) => `${a}:${c}`;
const fmt = (d: string | null) => (d ? d.split("-").reverse().join("/") : "sem data");

function EvaluationsPage() {
  const qc = useQueryClient();
  const [gameId, setGameId] = useState("");
  const [scores, setScores] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const games = useQuery({
    queryKey: ["eval-games"],
    queryFn: async () => ((await db.from("relacoes").select("id, category, match_date, adversario").order("match_date", { ascending: false })).data ?? []) as Game[],
  });
  const sheet = useQuery({
    queryKey: ["eval-sheet", gameId],
    enabled: !!gameId,
    queryFn: async () => {
      const [players, criteria, evals] = await Promise.all([
        db.from("relacao_atletas").select("athlete_id, nome").eq("relacao_id", gameId).order("ordem"),
        db.from("criteria").select("*").order("sort_order"),
        db.from("evaluations").select("athlete_id, criterion_id, score").eq("relacao_id", gameId),
      ]);
      const error = players.error ?? criteria.error ?? evals.error;
      if (error) throw new Error(error.message);
      return {
        players: (players.data as Player[]).filter((p) => p.athlete_id),
        criteria: (criteria.data as Criterion[]).filter((c) => c.active),
        evals: evals.data as { athlete_id: string; criterion_id: string; score: number }[],
      };
    },
  });

  useEffect(() => {
    setScores(Object.fromEntries((sheet.data?.evals ?? []).map((e) => [key(e.athlete_id, e.criterion_id), String(e.score)])));
  }, [sheet.data]);

  const save = async () => {
    if (!sheet.data) return;
    const rows: object[] = [];
    const cleared: [string, string][] = [];
    for (const p of sheet.data.players)
      for (const c of sheet.data.criteria) {
        const raw = (scores[key(p.athlete_id, c.id)] ?? "").replace(",", ".").trim();
        if (!raw) {
          if (sheet.data.evals.some((e) => e.athlete_id === p.athlete_id && e.criterion_id === c.id)) cleared.push([p.athlete_id, c.id]);
          continue;
        }
        const score = Number(raw);
        if (!(score >= 0 && score <= 10)) return toast.error(`Nota inválida para ${p.nome}: use de 0 a 10.`);
        rows.push({ relacao_id: gameId, athlete_id: p.athlete_id, criterion_id: c.id, score });
      }
    setBusy(true);
    let error = rows.length
      ? (await db.from("evaluations").upsert(rows, { onConflict: "relacao_id,athlete_id,criterion_id" })).error
      : null;
    for (const [a, c] of cleared)
      error ??= (await db.from("evaluations").delete().eq("relacao_id", gameId).eq("athlete_id", a).eq("criterion_id", c)).error;
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Avaliações salvas");
    await qc.invalidateQueries({ queryKey: ["eval-sheet", gameId] });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h1 className="text-2xl font-extrabold">Avaliação por jogo</h1>
      <select className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={gameId} onChange={(e) => setGameId(e.target.value)}>
        <option value="">Escolha o jogo…</option>
        {games.data?.map((g) => <option key={g.id} value={g.id}>{fmt(g.match_date)} · {g.category} · {g.adversario || "adversário não informado"}</option>)}
      </select>
      {sheet.data && !sheet.data.players.length && <p className="text-sm text-muted-foreground">Esta relação ainda não tem atletas cadastrados.</p>}
      {!!sheet.data?.players.length && (
        <Card>
          <CardContent className="overflow-x-auto p-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="p-2">Atleta</th>
                  {sheet.data.criteria.map((c) => <th key={c.id} className="p-2">{c.name}</th>)}
                </tr>
              </thead>
              <tbody>
                {sheet.data.players.map((p) => (
                  <tr key={p.athlete_id} className="border-t">
                    <td className="p-2 font-medium">{p.nome}</td>
                    {sheet.data.criteria.map((c) => (
                      <td key={c.id} className="p-1">
                        <Input
                          className="w-20" inputMode="decimal" aria-label={`${c.name} de ${p.nome}`}
                          value={scores[key(p.athlete_id, c.id)] ?? ""}
                          onChange={(e) => setScores((s) => ({ ...s, [key(p.athlete_id, c.id)]: e.target.value }))}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <Button className="mt-3" onClick={save} disabled={busy}>Salvar notas</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
