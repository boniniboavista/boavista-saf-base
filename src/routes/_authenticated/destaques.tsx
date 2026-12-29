import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ThumbsDown, ThumbsUp, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/destaques")({
  component: DestaquesPage,
});

interface AthleteRow {
  id: string;
  full_name: string;
  category: string;
  destaques_positivos_count: number;
  destaques_negativos_count: number;
}

function DestaquesPage() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [rows, setRows] = useState<AthleteRow[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!loading && !isAdmin) navigate({ to: "/dashboard", replace: true });
  }, [loading, isAdmin, navigate]);

  useEffect(() => {
    (async () => {
      const { data } = await db
        .from("athletes")
        .select(
          "id, full_name, category, destaques_positivos_count, destaques_negativos_count",
        )
        .eq("active", true);
      setRows((data as AthleteRow[]) ?? []);
      setReady(true);
    })();
  }, []);

  const byCategory = useMemo(() => {
    const map = new Map<string, { positivos: number; negativos: number }>();
    for (const r of rows) {
      const cur = map.get(r.category) ?? { positivos: 0, negativos: 0 };
      cur.positivos += r.destaques_positivos_count;
      cur.negativos += r.destaques_negativos_count;
      map.set(r.category, cur);
    }
    return Array.from(map, ([category, v]) => ({ category, ...v })).sort((a, b) =>
      a.category.localeCompare(b.category, "pt-BR"),
    );
  }, [rows]);

  const topPos = useMemo(
    () => [...rows].sort((a, b) => b.destaques_positivos_count - a.destaques_positivos_count).slice(0, 10),
    [rows],
  );
  const topNeg = useMemo(
    () => [...rows].sort((a, b) => b.destaques_negativos_count - a.destaques_negativos_count).slice(0, 10),
    [rows],
  );

  if (!ready) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-content-center rounded-xl bg-primary/10 text-primary">
          <Trophy className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold">Análise de Destaques</h1>
          <p className="text-sm text-muted-foreground">
            Panorama comparativo dos destaques individuais por categoria.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Comparativo por categoria</CardTitle>
        </CardHeader>
        <CardContent style={{ height: 340 }}>
          {byCategory.length === 0 ? (
            <p className="pt-10 text-center text-sm text-muted-foreground">
              Ainda não há destaques registrados.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="category" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="positivos" name="Positivos" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                <Bar dataKey="negativos" name="Negativos" fill="hsl(var(--destructive))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <TopList
          title="Top 10 — Destaques Positivos"
          icon={<ThumbsUp className="h-4 w-4 text-primary" />}
          items={topPos}
          field="destaques_positivos_count"
          color="text-primary"
        />
        <TopList
          title="Top 10 — Destaques Negativos"
          icon={<ThumbsDown className="h-4 w-4 text-destructive" />}
          items={topNeg}
          field="destaques_negativos_count"
          color="text-destructive"
        />
      </div>
    </div>
  );
}

function TopList({
  title,
  icon,
  items,
  field,
  color,
}: {
  title: string;
  icon: React.ReactNode;
  items: AthleteRow[];
  field: "destaques_positivos_count" | "destaques_negativos_count";
  color: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon} {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-1">
        {items.filter((i) => i[field] > 0).length === 0 && (
          <p className="text-sm text-muted-foreground">Sem registros ainda.</p>
        )}
        {items
          .filter((i) => i[field] > 0)
          .map((a, i) => (
            <div
              key={a.id}
              className="flex items-center justify-between rounded-lg border p-2 text-sm"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="grid h-7 w-7 shrink-0 place-content-center rounded-md bg-muted text-xs font-bold">
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <div className="truncate font-medium">{a.full_name}</div>
                  <div className="text-xs text-muted-foreground">{a.category}</div>
                </div>
              </div>
              <span className={`font-black ${color}`}>{a[field]}</span>
            </div>
          ))}
      </CardContent>
    </Card>
  );
}
