import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth, useCategories } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/recados")({ component: MessagesPage });

interface Message { id: string; sender_id: string; sender_name: string; title: string; body: string; category: string | null; athlete_id: string | null; created_at: string }
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

function MessagesPage() {
  const { profile, isAdmin, isGuardian } = useAuth();
  const categories = useCategories();
  const qc = useQueryClient();
  const [target, setTarget] = useState<"all" | "category" | "athlete">(isAdmin ? "all" : "category");
  const [category, setCategory] = useState("");
  const [athleteId, setAthleteId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  const messages = useQuery({
    queryKey: ["messages"],
    queryFn: async () => {
      const { data, error } = await db.from("messages").select("*").order("created_at", { ascending: false }).limit(200);
      if (error) throw new Error(error.message);
      return data as Message[];
    },
  });
  const athletes = useQuery({
    queryKey: ["message-athletes"],
    queryFn: async () => ((await db.from("athletes").select("id, full_name, category").order("full_name")).data ?? []) as { id: string; full_name: string; category: string }[],
  });
  const nameOf = new Map(athletes.data?.map((a) => [a.id, a.full_name]));
  const mine = isAdmin ? categories : (profile?.categories ?? []);
  const cat = category || (!isAdmin && mine.length === 1 ? mine[0] : "");

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return toast.error("Preencha o título e a mensagem.");
    if (target === "category" && !cat) return toast.error("Escolha a categoria.");
    if (target === "athlete" && !athleteId) return toast.error("Escolha o atleta.");
    setBusy(true);
    const { error } = await db.from("messages").insert({
      title: title.trim(),
      body: body.trim(),
      category: target === "category" ? cat : null,
      athlete_id: target === "athlete" ? athleteId : null,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Recado enviado");
    setTitle("");
    setBody("");
    await qc.invalidateQueries({ queryKey: ["messages"] });
  };

  const audience = (m: Message) =>
    m.athlete_id ? `Individual · ${nameOf.get(m.athlete_id) ?? "atleta"}` : m.category ? `Turma ${m.category}` : "Todos os responsáveis";

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold">Recados</h1>
      {!isGuardian && (
        <Card>
          <CardContent className="p-4">
            <form className="space-y-3" onSubmit={send}>
              <select aria-label="Destinatários" className={selectClass} value={target} onChange={(e) => setTarget(e.target.value as typeof target)}>
                {isAdmin && <option value="all">Todos os responsáveis</option>}
                <option value="category">{isAdmin ? "Uma categoria" : mine.length === 1 ? `Todos da minha turma (${mine[0]})` : "Uma das minhas turmas"}</option>
                <option value="athlete">Responsáveis de um atleta</option>
              </select>
              {target === "category" && (isAdmin || mine.length > 1) && (
                <select aria-label="Categoria" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">Escolha a categoria…</option>
                  {mine.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              {target === "athlete" && (
                <select aria-label="Atleta" className={selectClass} value={athleteId} onChange={(e) => setAthleteId(e.target.value)}>
                  <option value="">Escolha o atleta…</option>
                  {athletes.data?.map((a) => <option key={a.id} value={a.id}>{a.full_name} · {a.category}</option>)}
                </select>
              )}
              <Input placeholder="Título" maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
              <Textarea placeholder="Mensagem" maxLength={5000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} />
              <Button type="submit" disabled={busy}>Enviar recado</Button>
            </form>
          </CardContent>
        </Card>
      )}
      {messages.data && !messages.data.length && <p className="text-sm text-muted-foreground">Nenhum recado por enquanto.</p>}
      {messages.data?.map((m) => (
        <Card key={m.id}>
          <CardContent className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="font-bold">{m.title}</p>
              <Badge variant="secondary">{audience(m)}</Badge>
            </div>
            <p className="whitespace-pre-wrap text-sm">{m.body}</p>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{m.sender_name} · {new Date(m.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</span>
              {(isAdmin || m.sender_id === profile?.id) && (
                <Button variant="ghost" size="sm" onClick={async () => {
                  if (!confirm("Excluir este recado?")) return;
                  const { error } = await db.from("messages").delete().eq("id", m.id);
                  if (error) toast.error(error.message);
                  await qc.invalidateQueries({ queryKey: ["messages"] });
                }}>Excluir</Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
