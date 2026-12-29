import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/criterios")({ component: CriteriaPage });

function CriteriaPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const { data = [] } = useQuery({
    queryKey: ["criteria"],
    queryFn: async () => ((await db.from("criteria").select("*").order("sort_order")).data ?? []) as { id: string; name: string; sort_order: number; active: boolean }[],
  });
  const done = async (r: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await r;
    if (error) toast.error(error.message);
    await qc.invalidateQueries({ queryKey: ["criteria"] });
    return !error;
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-extrabold">Critérios de avaliação</h1>
      <p className="text-sm text-muted-foreground">Notas de 0 a 10. Critérios desativados somem das próximas avaliações, mas as notas já dadas continuam.</p>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim()) return;
          if (await done(db.from("criteria").insert({ name: name.trim(), sort_order: Math.max(0, ...data.map((c) => c.sort_order)) + 1 }))) setName("");
        }}
      >
        <Input placeholder="Novo critério" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">Adicionar</Button>
      </form>
      {data.map((c) => (
        <Card key={c.id}>
          <CardContent className="flex items-center gap-2 p-3">
            <Input
              defaultValue={c.name}
              onBlur={(e) => e.target.value.trim() && e.target.value !== c.name && done(db.from("criteria").update({ name: e.target.value.trim() }).eq("id", c.id))}
            />
            <Button variant="outline" onClick={() => done(db.from("criteria").update({ active: !c.active }).eq("id", c.id))}>
              {c.active ? "Desativar" : "Ativar"}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
