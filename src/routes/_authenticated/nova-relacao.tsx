import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Category } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


export const Route = createFileRoute("/_authenticated/nova-relacao")({
  component: NovaRelacao,
});

function NovaRelacao() {
  const CATEGORIES = useCategories();
  const { profile, isAdmin, session } = useAuth();
  const navigate = useNavigate();
  const [tipo, setTipo] = useState<"18" | "22" | null>(null);
  const [category, setCategory] = useState<Category | "">(profile?.categories.length === 1 ? profile.categories[0] : "");
  const [creating, setCreating] = useState(false);

  const create = async () => {
    if (!tipo) return toast.error("Escolha o tamanho da relação");
    const cat = category;
    if (!cat) return toast.error("Selecione a categoria");
    setCreating(true);
    const { data, error } = await db
      .from("relacoes")
      .insert({ coach_id: session!.user.id, category: cat, tipo })
      .select("id")
      .single();
    if (error || !data) {
      setCreating(false);
      return toast.error(error?.message ?? "Erro ao criar relação");
    }
    await db.from("audit_logs").insert({
      user_id: session!.user.id,
      action: "create",
      entity: "relacao",
      entity_id: data.id,
    });
    navigate({ to: "/relacao/$id", params: { id: data.id } });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-extrabold tracking-tight">Nova Relação</h1>

      {(isAdmin || (profile?.categories.length ?? 0) > 1) && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Categoria</p>
          <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Selecione a categoria" />
            </SelectTrigger>
            <SelectContent>
              {(isAdmin ? CATEGORIES : (profile?.categories ?? [])).map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div>
        <p className="mb-2 text-sm font-medium">Quantidade de atletas</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {(["18", "22"] as const).map((t) => (
            <Card
              key={t}
              onClick={() => setTipo(t)}
              className={`cursor-pointer transition-all ${
                tipo === t ? "ring-2 ring-primary" : "hover:border-primary/50"
              }`}
            >
              <CardContent className="flex flex-col items-center justify-center py-10">
                <span className="text-4xl font-extrabold text-primary">{t}</span>
                <span className="text-sm text-muted-foreground">atletas</span>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Button size="lg" className="w-full" onClick={create} disabled={creating}>
        {creating ? "Criando..." : "Criar relação"}
      </Button>
    </div>
  );
}
