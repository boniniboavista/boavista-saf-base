import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TrendingUp, TrendingDown, Users, ClipboardList, Percent } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Category } from "@/lib/auth";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/estatisticas")({
  component: Estatisticas,
});

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const ALL = "all";

interface Relacao {
  id: string;
  category: Category;
  competition: string | null;
  competition_id: string | null;
  match_date: string | null;
}
interface RelAtleta {
  relacao_id: string;
  nome: string | null;
  athlete_id: string | null;
}
interface Athlete {
  id: string;
  full_name: string;
  category: Category;
}

function fmt(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("T")[0].split("-");
  if (!y) return d;
  return `${day}/${m}/${y}`;
}

function Estatisticas() {
  const CATEGORIES = useCategories();
  const { isAdmin, profile } = useAuth();
  const [cat, setCat] = useState(ALL);
  const [comp, setComp] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [month, setMonth] = useState(ALL);

  const { data: relacoes } = useQuery({
    queryKey: ["stats-relacoes"],
    queryFn: async () => {
      const { data } = await db
        .from("relacoes")
        .select("id, category, competition, competition_id, match_date");
      return (data ?? []) as Relacao[];
    },
  });
  const { data: relAtletas } = useQuery({
    queryKey: ["stats-rel-atletas"],
    queryFn: async () => {
      const { data } = await db
        .from("relacao_atletas")
        .select("relacao_id, nome, athlete_id");
      return (data ?? []) as RelAtleta[];
    },
  });
  const { data: athletes } = useQuery({
    queryKey: ["stats-athletes"],
    queryFn: async () => {
      const { data } = await db.from("athletes").select("id, full_name, category");
      return (data ?? []) as Athlete[];
    },
  });
  const { data: competitions } = useQuery({
    queryKey: ["competitions"],
    queryFn: async () => {
      const { data } = await db.from("competitions").select("id, name").order("name");
      return (data ?? []) as { id: string; name: string }[];
    },
  });

  const years = useMemo(() => {
    const s = new Set<string>();
    for (const r of relacoes ?? []) if (r.match_date) s.add(r.match_date.slice(0, 4));
    return Array.from(s).sort().reverse();
  }, [relacoes]);

  // Apply filters
  const filteredRel = useMemo(() => {
    return (relacoes ?? []).filter((r) => {
      if (cat !== ALL && r.category !== cat) return false;
      if (comp !== ALL && r.competition_id !== comp) return false;
      if (year !== ALL && (r.match_date ?? "").slice(0, 4) !== year) return false;
      if (month !== ALL && (r.match_date ?? "").slice(5, 7) !== month) return false;
      return true;
    });
  }, [relacoes, cat, comp, year, month]);

  const relIds = useMemo(() => new Set(filteredRel.map((r) => r.id)), [filteredRel]);
  const relById = useMemo(() => {
    const m = new Map<string, Relacao>();
    for (const r of filteredRel) m.set(r.id, r);
    return m;
  }, [filteredRel]);

  // Total relacoes per category (within filter)
  const totalByCat = useMemo(() => {
    const m: Record<string, number> = {};
    for (const r of filteredRel) m[r.category] = (m[r.category] ?? 0) + 1;
    return m;
  }, [filteredRel]);

  // Participations: for each athlete, set of relacao ids they appear in
  const athleteStats = useMemo(() => {
    const present: Record<string, Set<string>> = {};
    const lastDate: Record<string, string> = {};
    const byId = new Map((athletes ?? []).map((a) => [a.id, a]));
    const byNameCat = new Map((athletes ?? []).map((a) => [`${a.full_name}__${a.category}`, a]));
    for (const ra of relAtletas ?? []) {
      if (!relIds.has(ra.relacao_id)) continue;
      const rel = relById.get(ra.relacao_id)!;
      let athlete: Athlete | undefined;
      if (ra.athlete_id) athlete = byId.get(ra.athlete_id);
      if (!athlete && ra.nome) athlete = byNameCat.get(`${ra.nome.trim()}__${rel.category}`);
      if (!athlete) continue;
      (present[athlete.id] ??= new Set()).add(ra.relacao_id);
      const d = rel.match_date ?? "";
      if (d > (lastDate[athlete.id] ?? "")) lastDate[athlete.id] = d;
    }
    return (athletes ?? [])
      .filter((a) => cat === ALL || a.category === cat)
      .map((a) => {
        const count = present[a.id]?.size ?? 0;
        const total = totalByCat[a.category] ?? 0;
        const pct = total > 0 ? Math.round((count / total) * 100) : 0;
        return { ...a, count, pct, last: lastDate[a.id] || null };
      })
      .filter((a) => (totalByCat[a.category] ?? 0) > 0)
      .sort((x, y) => y.pct - x.pct);
  }, [athletes, relAtletas, relIds, relById, totalByCat, cat]);

  const totalRelacoes = filteredRel.length;
  const totalAtletas = athleteStats.length;
  const avgPct =
    totalAtletas > 0
      ? Math.round(athleteStats.reduce((s, a) => s + a.pct, 0) / totalAtletas)
      : 0;
  const top = athleteStats[0];
  const bottom = athleteStats[athleteStats.length - 1];

  // Per-competition stats
  const compStats = useMemo(() => {
    if (comp === ALL) return null;
    const rels = filteredRel.filter((r) => r.competition_id === comp);
    const ids = new Set(rels.map((r) => r.id));
    const usage: Record<string, number> = {};
    const byId = new Map((athletes ?? []).map((a) => [a.id, a]));
    const byNameCat = new Map((athletes ?? []).map((a) => [`${a.full_name}__${a.category}`, a]));
    const relMap = new Map(rels.map((r) => [r.id, r]));
    for (const ra of relAtletas ?? []) {
      if (!ids.has(ra.relacao_id)) continue;
      const rel = relMap.get(ra.relacao_id)!;
      let athlete: Athlete | undefined = ra.athlete_id ? byId.get(ra.athlete_id) : undefined;
      if (!athlete && ra.nome) athlete = byNameCat.get(`${ra.nome.trim()}__${rel.category}`);
      if (!athlete) continue;
      usage[athlete.id] = (usage[athlete.id] ?? 0) + 1;
    }
    const total = rels.length;
    const list = Object.entries(usage)
      .map(([id, count]) => ({
        athlete: byId.get(id)!,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .filter((x) => x.athlete)
      .sort((a, b) => b.count - a.count);
    return { total, atletas: list.length, list };
  }, [comp, filteredRel, relAtletas, athletes]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Estatísticas</h1>
        <p className="text-sm text-muted-foreground">Presença dos atletas nas relações</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        {(isAdmin || (profile?.categories.length ?? 0) > 1) && (
          <Select value={cat} onValueChange={setCat}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Todas categorias</SelectItem>
              {(isAdmin ? CATEGORIES : (profile?.categories ?? [])).map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select value={comp} onValueChange={setComp}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Competição" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todas competições</SelectItem>
            {(competitions ?? []).map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={year} onValueChange={setYear}>
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Ano" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos anos</SelectItem>
            {years.map((y) => (
              <SelectItem key={y} value={y}>
                {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={month} onValueChange={setMonth}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Mês" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Todos meses</SelectItem>
            {MONTHS.map((m, i) => (
              <SelectItem key={m} value={String(i + 1).padStart(2, "0")}>
                {m}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="geral">
        <TabsList>
          <TabsTrigger value="geral">Painel Geral</TabsTrigger>
          <TabsTrigger value="competicao">Por Competição</TabsTrigger>
        </TabsList>

        <TabsContent value="geral" className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard icon={ClipboardList} label="Total de relações" value={totalRelacoes} />
            <StatCard icon={Users} label="Total de atletas" value={totalAtletas} />
            <StatCard icon={Percent} label="Média de presença" value={`${avgPct}%`} />
            <StatCard
              icon={TrendingUp}
              label="Maior presença"
              value={top ? `${top.pct}%` : "—"}
              sub={top?.full_name}
            />
            <StatCard
              icon={TrendingDown}
              label="Menor presença"
              value={bottom ? `${bottom.pct}%` : "—"}
              sub={bottom?.full_name}
            />
          </div>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nome</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead className="text-center">Relações</TableHead>
                    <TableHead className="text-center">Presença</TableHead>
                    <TableHead>Última</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {athleteStats.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                        Sem dados para os filtros selecionados.
                      </TableCell>
                    </TableRow>
                  )}
                  {athleteStats.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{a.full_name}</TableCell>
                      <TableCell>{a.category}</TableCell>
                      <TableCell className="text-center">{a.count}</TableCell>
                      <TableCell className="text-center font-semibold">{a.pct}%</TableCell>
                      <TableCell className="text-muted-foreground">{fmt(a.last)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="competicao" className="space-y-6">
          {comp === ALL ? (
            <p className="py-10 text-center text-muted-foreground">
              Selecione uma competição no filtro acima para ver as estatísticas.
            </p>
          ) : compStats ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard icon={ClipboardList} label="Relações" value={compStats.total} />
                <StatCard icon={Users} label="Atletas utilizados" value={compStats.atletas} />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <RankCard
                  title="Mais utilizados"
                  rows={compStats.list.slice(0, 10)}
                  total={compStats.total}
                />
                <RankCard
                  title="Menos utilizados"
                  rows={[...compStats.list].reverse().slice(0, 10)}
                  total={compStats.total}
                />
              </div>
            </>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-5">
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-xl font-extrabold">{value}</p>
          {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
        </div>
      </CardContent>
    </Card>
  );
}

function RankCard({
  title,
  rows,
  total,
}: {
  title: string;
  rows: { athlete: { full_name: string }; count: number; pct: number }[];
  total: number;
}) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b px-4 py-3 font-bold">{title}</div>
        <div className="divide-y">
          {rows.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">Sem dados.</p>
          )}
          {rows.map((r, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2.5">
              <span className="truncate font-medium">
                {i + 1}. {r.athlete.full_name}
              </span>
              <span className="text-sm text-muted-foreground">
                {r.count}/{total} · {r.pct}%
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
