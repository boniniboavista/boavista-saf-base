import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { db } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Trash2, Plus, ArrowUp, ArrowDown, EyeOff, Eye, Upload } from "lucide-react";
import { uploadAsset } from "@/lib/upload";
import type { Tables } from "@/lib/db-types";

export const Route = createFileRoute("/_authenticated/cadastros")({
  component: CadastrosPage,
  head: () => ({ meta: [{ title: "Cadastros — QTS Boavista SAF" }] }),
});

function CadastrosPage() {
  return (
    <div className="p-4 md:p-6 mx-auto max-w-5xl">
      <h1 className="text-2xl font-bold mb-4">Cadastros</h1>
      <Tabs defaultValue="cat">
        <TabsList>
          <TabsTrigger value="cat">Categorias</TabsTrigger>
          <TabsTrigger value="loc">Locais</TabsTrigger>
          <TabsTrigger value="comp">Competições</TabsTrigger>
          <TabsTrigger value="opp">Adversários</TabsTrigger>
        </TabsList>
        <TabsContent value="cat"><CategoriesPanel /></TabsContent>
        <TabsContent value="loc"><LocationsPanel /></TabsContent>
        <TabsContent value="comp"><CompetitionsPanel /></TabsContent>
        <TabsContent value="opp"><OpponentsPanel /></TabsContent>
      </Tabs>
    </div>
  );
}

function CategoriesPanel() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await db.from("categories").select("*").order("sort_order")).data ?? [],
  });
  const [name, setName] = useState("");
  const invalidate = () => qc.invalidateQueries({ queryKey: ["categories"] });

  const add = useMutation({
    mutationFn: async () => {
      const maxOrder = Math.max(0, ...(q.data ?? []).map((c) => c.sort_order));
      const { error } = await db.from("categories").insert({ name, sort_order: maxOrder + 1 });
      if (error) throw error;
    },
    onSuccess: () => { setName(""); invalidate(); toast.success("Categoria criada"); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const upd = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Tables<"categories">> }) => {
      const { error } = await db.from("categories").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("categories").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { invalidate(); toast.success("Removida"); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Só admin pode apagar"),
  });

  return (
    <Card className="p-4 mt-4 space-y-4">
      <div className="flex gap-2">
        <Input placeholder="Ex: SUB 11" value={name} onChange={(e) => setName(e.target.value)} />
        <Button onClick={() => add.mutate()} disabled={!name.trim()}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
      </div>
      <div className="space-y-2">
        {(q.data ?? []).map((c, idx, arr) => (
          <div key={c.id} className="flex items-center gap-2 border rounded p-2">
            <span className="font-semibold flex-1">{c.name}</span>
            <div className="flex items-center gap-1">
              <Switch checked={!c.hidden} onCheckedChange={(v) => upd.mutate({ id: c.id, patch: { hidden: !v } })} />
              {c.hidden ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4" />}
            </div>
            <Button variant="ghost" size="icon" disabled={idx === 0}
              onClick={() => {
                const above = arr[idx - 1];
                upd.mutate({ id: c.id, patch: { sort_order: above.sort_order } });
                upd.mutate({ id: above.id, patch: { sort_order: c.sort_order } });
              }}><ArrowUp className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" disabled={idx === arr.length - 1}
              onClick={() => {
                const below = arr[idx + 1];
                upd.mutate({ id: c.id, patch: { sort_order: below.sort_order } });
                upd.mutate({ id: below.id, patch: { sort_order: c.sort_order } });
              }}><ArrowDown className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function LocationsPanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["locations"], queryFn: async () => (await db.from("locations").select("*").order("name")).data ?? [] });
  const [name, setName] = useState("");
  const [addr, setAddr] = useState("");

  const add = useMutation({
    mutationFn: async () => { const { error } = await db.from("locations").insert({ name, address: addr || null }); if (error) throw error; },
    onSuccess: () => { setName(""); setAddr(""); qc.invalidateQueries({ queryKey: ["locations"] }); toast.success("Local criado"); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("locations").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["locations"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Só admin pode apagar"),
  });

  return (
    <Card className="p-4 mt-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_auto] gap-2">
        <Input placeholder="Nome do local" value={name} onChange={(e) => setName(e.target.value)} />
        <Input placeholder="Endereço (opcional)" value={addr} onChange={(e) => setAddr(e.target.value)} />
        <Button onClick={() => add.mutate()} disabled={!name.trim()}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
      </div>
      <div className="space-y-2">
        {(q.data ?? []).map((l) => (
          <div key={l.id} className="flex items-center gap-2 border rounded p-2">
            <div className="flex-1">
              <div className="font-semibold">{l.name}</div>
              {l.address && <div className="text-xs text-muted-foreground">{l.address}</div>}
            </div>
            <Button variant="ghost" size="icon" onClick={() => del.mutate(l.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function CompetitionsPanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["competitions"], queryFn: async () => (await db.from("competitions").select("*").order("name")).data ?? [] });
  const [name, setName] = useState("");
  const [color, setColor] = useState("#f59e0b");
  const [desc, setDesc] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function add() {
    setBusy(true);
    try {
      let logo_url: string | null = null;
      if (file) logo_url = await uploadAsset(file, "competitions");
      const { error } = await db.from("competitions").insert({ name, color, description: desc || null, logo_url });
      if (error) throw error;
      setName(""); setDesc(""); setFile(null);
      qc.invalidateQueries({ queryKey: ["competitions"] });
      toast.success("Competição criada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    } finally { setBusy(false); }
  }
  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("competitions").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["competitions"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Só admin pode apagar"),
  });

  return (
    <Card className="p-4 mt-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="space-y-1"><Label>Nome</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1"><Label>Cor</Label><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full rounded border" /></div>
        <div className="space-y-1 md:col-span-2"><Label>Descrição</Label><Textarea rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <div className="space-y-1 md:col-span-2">
          <Label>Logo</Label>
          <div className="flex items-center gap-2">
            <Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Upload className="h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      </div>
      <Button onClick={add} disabled={!name.trim() || busy}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
      <div className="space-y-2">
        {(q.data ?? []).map((c) => (
          <div key={c.id} className="flex items-center gap-3 border rounded p-2">
            <span className="h-6 w-6 rounded" style={{ background: c.color }} />
            {c.logo_url && <img src={c.logo_url} alt="" className="h-8 w-8 object-contain" />}
            <div className="flex-1">
              <div className="font-semibold">{c.name}</div>
              {c.description && <div className="text-xs text-muted-foreground">{c.description}</div>}
            </div>
            <Button variant="ghost" size="icon" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function OpponentsPanel() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["opponents"], queryFn: async () => (await db.from("opponents").select("*").order("name")).data ?? [] });
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [stateUf, setStateUf] = useState("");
  const [cats, setCats] = useState(""); // comma-separated
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setName(""); setCity(""); setStateUf(""); setCats(""); setFile(null);
  }

  async function add() {
    if (!name.trim() || !city.trim() || !stateUf.trim() || !cats.trim() || !file) {
      toast.error("Preencha nome, cidade, UF, categorias e envie o escudo.");
      return;
    }
    setBusy(true);
    try {
      const crest_url = await uploadAsset(file, "opponents");
      if (!crest_url) throw new Error("Falha ao enviar escudo");
      const { error } = await db.from("opponents").insert({
        name: name.trim(),
        city: city.trim(),
        state: stateUf.trim().toUpperCase(),
        category: cats.trim(), // categorias separadas por vírgula
        crest_url,
      });
      if (error) throw error;
      reset();
      qc.invalidateQueries({ queryKey: ["opponents"] });
      toast.success("Adversário criado");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro");
    } finally { setBusy(false); }
  }

  async function replaceCrest(id: string, file: File) {
    const url = await uploadAsset(file, "opponents");
    if (!url) return;
    const { error } = await db.from("opponents").update({ crest_url: url }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["opponents"] });
    toast.success("Escudo atualizado");
  }

  const del = useMutation({
    mutationFn: async (id: string) => { const { error } = await db.from("opponents").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["opponents"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Só admin pode apagar"),
  });

  return (
    <Card className="p-4 mt-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="space-y-1 md:col-span-2"><Label>Nome do clube *</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="space-y-1"><Label>Cidade *</Label><Input value={city} onChange={(e) => setCity(e.target.value)} /></div>
        <div className="space-y-1"><Label>UF *</Label><Input maxLength={2} value={stateUf} onChange={(e) => setStateUf(e.target.value.toUpperCase())} /></div>
        <div className="space-y-1 md:col-span-2"><Label>Categorias * (separe por vírgula)</Label><Input value={cats} onChange={(e) => setCats(e.target.value)} placeholder="Sub 8, Sub 9, Sub 10" /></div>
        <div className="space-y-1 md:col-span-2"><Label>Escudo *</Label><Input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></div>
      </div>
      <Button onClick={add} disabled={busy}><Plus className="h-4 w-4 mr-1" />Adicionar</Button>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {(q.data ?? []).map((o) => (
          <div key={o.id} className="flex items-center gap-3 border rounded p-2">
            {o.crest_url ? <img src={o.crest_url} alt="" className="h-10 w-10 object-contain" /> : <div className="h-10 w-10 rounded bg-muted" />}
            <div className="flex-1">
              <div className="font-semibold">{o.name}</div>
              <div className="text-xs text-muted-foreground">{[o.city, o.state, o.category].filter(Boolean).join(" · ")}</div>
            </div>
            <label className="inline-flex">
              <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) replaceCrest(o.id, f); e.target.value = ""; }} />
              <Button asChild variant="ghost" size="icon" title="Substituir escudo"><span><Upload className="h-4 w-4" /></span></Button>
            </label>
            <Button variant="ghost" size="icon" onClick={() => del.mutate(o.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
        ))}
      </div>
    </Card>
  );
}
