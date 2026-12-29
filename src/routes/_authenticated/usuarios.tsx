import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { useAuth, useCategories, type Role } from "@/lib/auth";
import { createUser, deleteUser, setUserPassword, updateUser } from "@/lib/api.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/usuarios")({ component: UsersPage });

const ROLE_LABEL: Record<Role, string> = { admin: "Coordenação", coach: "Professor", guardian: "Responsável" };
const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

interface Form {
  id?: string;
  fullName: string;
  username: string;
  password: string;
  role: Role;
  categories: string[];
  active: boolean;
  athleteIds: string[];
}
const EMPTY: Form = { fullName: "", username: "", password: "", role: "coach", categories: [], active: true, athleteIds: [] };

async function load() {
  const [profiles, roles, links, athletes, coachCats] = await Promise.all([
    db.from("profiles").select("*").order("full_name"),
    db.from("user_roles").select("user_id, role"),
    db.from("guardian_athletes").select("guardian_id, athlete_id"),
    db.from("athletes").select("id, full_name, category").order("full_name"),
    db.from("coach_categories").select("coach_id, category"),
  ]);
  const error = profiles.error ?? roles.error ?? links.error ?? athletes.error ?? coachCats.error;
  if (error) throw new Error(error.message);
  const roleOf = new Map<string, Role>(roles.data.map((r: { user_id: string; role: Role }) => [r.user_id, r.role]));
  return {
    athletes: athletes.data as { id: string; full_name: string; category: string }[],
    users: (profiles.data as { id: string; full_name: string; username: string; active: boolean }[]).map(
      (p) => ({
        ...p,
        role: roleOf.get(p.id) ?? ("guardian" as Role),
        categories: (coachCats.data as { coach_id: string; category: string }[]).filter((c) => c.coach_id === p.id).map((c) => c.category),
        athleteIds: (links.data as { guardian_id: string; athlete_id: string }[])
          .filter((l) => l.guardian_id === p.id)
          .map((l) => l.athlete_id),
      }),
    ),
  };
}

function UsersPage() {
  const { profile } = useAuth();
  const categories = useCategories();
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ["users"], queryFn: load });
  const [form, setForm] = useState<Form | null>(null);
  const [filter, setFilter] = useState<Role | "all">("all");
  const [athleteSearch, setAthleteSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast.success(ok);
      setForm(null);
      await qc.invalidateQueries({ queryKey: ["users"] });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro";
      // erros de validação chegam como JSON do zod
      toast.error(msg.startsWith("[") ? JSON.parse(msg)[0].message : msg);
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!form) return;
    const common = { fullName: form.fullName, categories: form.categories, athleteIds: form.athleteIds };
    void run(async () => {
      if (!form.id) {
        await createUser({ data: { ...common, username: form.username, password: form.password, role: form.role } });
      } else {
        await updateUser({ data: { ...common, userId: form.id, active: form.active } });
        if (form.password) await setUserPassword({ data: { userId: form.id, password: form.password } });
      }
    }, "Usuário salvo");
  };

  const nameOf = new Map(data?.athletes.map((a) => [a.id, a.full_name]));
  const users = (data?.users ?? []).filter((u) => filter === "all" || u.role === filter);
  const set = (patch: Partial<Form>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">Usuários</h1>
        <div className="flex gap-2">
          <select className={selectClass} value={filter} onChange={(e) => setFilter(e.target.value as Role | "all")}>
            <option value="all">Todos</option>
            {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <Button onClick={() => { setAthleteSearch(""); setForm(EMPTY); }}>Novo usuário</Button>
        </div>
      </div>
      {users.map((u) => (
        <Card key={u.id}>
          <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4">
            <div>
              <p className="font-semibold">{u.full_name} {!u.active && <Badge variant="destructive">Inativo</Badge>}</p>
              <p className="text-sm text-muted-foreground">
                @{u.username} · {ROLE_LABEL[u.role]}
                {u.categories.length > 0 && ` · ${u.categories.join(", ")}`}
                {u.role === "guardian" && ` · ${u.athleteIds.map((i) => nameOf.get(i)).join(", ") || "sem atleta"}`}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => { setAthleteSearch(""); setForm({ id: u.id, fullName: u.full_name, username: u.username, password: "", role: u.role, categories: u.categories, active: u.active, athleteIds: u.athleteIds }); }}>
                Editar
              </Button>
              {u.id !== profile?.id && (
                <Button variant="ghost" size="sm" onClick={() => confirm(`Excluir ${u.full_name}?`) && run(() => deleteUser({ data: { userId: u.id } }), "Usuário excluído")}>
                  Excluir
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{form?.id ? "Editar usuário" : "Novo usuário"}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-3">
              <div><Label>Nome completo</Label><Input value={form.fullName} onChange={(e) => set({ fullName: e.target.value })} /></div>
              <div><Label>Usuário (login)</Label><Input value={form.username} disabled={!!form.id} autoCapitalize="none" onChange={(e) => set({ username: e.target.value })} /></div>
              <div><Label>{form.id ? "Nova senha (deixe vazio para manter)" : "Senha (mínimo 8 caracteres)"}</Label><Input type="password" autoComplete="new-password" value={form.password} onChange={(e) => set({ password: e.target.value })} /></div>
              <div>
                <Label>Perfil</Label>
                <select className={selectClass} disabled={!!form.id} value={form.role} onChange={(e) => set({ role: e.target.value as Role })}>
                  {Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
              {form.role === "coach" && (
                <div>
                  <Label>Categorias (pode marcar mais de uma)</Label>
                  <div className="mt-2 flex flex-wrap gap-3 rounded-md border p-2">
                    {categories.map((c) => (
                      <label key={c} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={form.categories.includes(c)}
                          onCheckedChange={(v) => set({ categories: v ? [...form.categories, c] : form.categories.filter((x) => x !== c) })}
                        />
                        {c}
                      </label>
                    ))}
                  </div>
                </div>
              )}
              {form.role === "guardian" && (
                <div>
                  <Label>Atletas vinculados ({form.athleteIds.length})</Label>
                  <Input placeholder="Buscar atleta" value={athleteSearch} onChange={(e) => setAthleteSearch(e.target.value)} />
                  <div className="mt-2 max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                    {data?.athletes
                      .filter((a) => form.athleteIds.includes(a.id) || a.full_name.toLowerCase().includes(athleteSearch.toLowerCase()))
                      .map((a) => (
                        <label key={a.id} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={form.athleteIds.includes(a.id)}
                            onCheckedChange={(v) => set({ athleteIds: v ? [...form.athleteIds, a.id] : form.athleteIds.filter((i) => i !== a.id) })}
                          />
                          {a.full_name} <span className="text-muted-foreground">({a.category})</span>
                        </label>
                      ))}
                  </div>
                </div>
              )}
              {form.id && (
                <label className="flex items-center gap-2 text-sm"><Checkbox checked={form.active} onCheckedChange={(v) => set({ active: !!v })} /> Acesso ativo</label>
              )}
            </div>
          )}
          <DialogFooter><Button onClick={save} disabled={busy}>Salvar</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
