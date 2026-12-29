import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Plus, Pencil, Trash2, MoreVertical, X } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FUNCOES, DOC_TIPOS } from "@/components/PreSumulaDocument";

export const Route = createFileRoute("/_authenticated/comissao-tecnica")({
  component: ComissaoTecnica,
});

interface DocItem {
  id?: string;
  doc_type: string;
  doc_number: string;
}

interface Member {
  id: string;
  full_name: string;
  birth_date: string | null;
  doc_type: string;
  doc_number: string | null;
  phone: string | null;
  email: string | null;
  active: boolean;
  created_at: string;
  comissao_funcoes: { funcao: string }[];
  comissao_documentos: DocItem[];
}

interface EditState {
  id?: string;
  full_name: string;
  birth_date: string;
  doc_type: string;
  doc_number: string;
  phone: string;
  email: string;
  active: boolean;
  funcoes: string[];
  documentos: DocItem[];
}

const emptyEdit = (): EditState => ({
  full_name: "",
  birth_date: "",
  doc_type: "RG",
  doc_number: "",
  phone: "",
  email: "",
  active: true,
  funcoes: [],
  documentos: [],
});

function ComissaoTecnica() {
  const { isAdmin, session, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [funcaoFilter, setFuncaoFilter] = useState<string>("all");
  const [editing, setEditing] = useState<EditState | null>(null);
  const [toDelete, setToDelete] = useState<Member | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!loading && !isAdmin) navigate({ to: "/dashboard" });
  }, [loading, isAdmin, navigate]);

  const { data } = useQuery({
    queryKey: ["comissao-tecnica"],
    enabled: isAdmin,
    queryFn: async () => {
      const { data } = await db
        .from("comissao_tecnica")
        .select(
          "*, comissao_funcoes(funcao), comissao_documentos(id, doc_type, doc_number)",
        )
        .order("full_name");
      return (data ?? []) as unknown as Member[];
    },
  });

  const filtered = useMemo(() => {
    let arr = (data ?? []).filter((m) =>
      m.full_name.toLowerCase().includes(q.toLowerCase()),
    );
    if (funcaoFilter !== "all")
      arr = arr.filter((m) =>
        (m.comissao_funcoes ?? []).some((f) => f.funcao === funcaoFilter),
      );
    return arr;
  }, [data, q, funcaoFilter]);

  const openNew = () => setEditing(emptyEdit());

  const openEdit = (m: Member) =>
    setEditing({
      id: m.id,
      full_name: m.full_name,
      birth_date: m.birth_date ?? "",
      doc_type: m.doc_type ?? "RG",
      doc_number: m.doc_number ?? "",
      phone: m.phone ?? "",
      email: m.email ?? "",
      active: m.active,
      funcoes: (m.comissao_funcoes ?? []).map((f) => f.funcao),
      documentos: (m.comissao_documentos ?? []).map((d) => ({
        id: d.id,
        doc_type: d.doc_type,
        doc_number: d.doc_number,
      })),
    });

  const toggleFuncao = (f: string) =>
    setEditing((e) =>
      !e
        ? e
        : {
            ...e,
            funcoes: e.funcoes.includes(f)
              ? e.funcoes.filter((x) => x !== f)
              : [...e.funcoes, f],
          },
    );

  const addDoc = () =>
    setEditing((e) =>
      !e ? e : { ...e, documentos: [...e.documentos, { doc_type: "RG", doc_number: "" }] },
    );
  const updateDoc = (i: number, patch: Partial<DocItem>) =>
    setEditing((e) =>
      !e
        ? e
        : {
            ...e,
            documentos: e.documentos.map((d, idx) => (idx === i ? { ...d, ...patch } : d)),
          },
    );
  const removeDoc = (i: number) =>
    setEditing((e) =>
      !e ? e : { ...e, documentos: e.documentos.filter((_, idx) => idx !== i) },
    );

  const save = async () => {
    if (!editing) return;
    const name = editing.full_name.trim();
    if (!name) return toast.error("Informe o nome completo");
    if (editing.funcoes.length === 0)
      return toast.error("Selecione pelo menos uma função");
    if (!editing.doc_type) return toast.error("Selecione o tipo do documento principal");

    const docs = editing.documentos
      .map((d) => ({ doc_type: d.doc_type, doc_number: d.doc_number.trim() }))
      .filter((d) => d.doc_number);

    setSaving(true);
    try {
      const memberPayload = {
        full_name: name,
        birth_date: editing.birth_date || null,
        doc_type: editing.doc_type,
        doc_number: editing.doc_number.trim() || null,
        phone: editing.phone.trim() || null,
        email: editing.email.trim() || null,
        active: editing.active,
      };

      let memberId = editing.id;
      if (memberId) {
        const { error } = await db
          .from("comissao_tecnica")
          .update(memberPayload)
          .eq("id", memberId);
        if (error) throw error;
      } else {
        const { data: created, error } = await db
          .from("comissao_tecnica")
          .insert({ ...memberPayload, created_by: session!.user.id })
          .select("id")
          .single();
        if (error) throw error;
        memberId = created.id;
      }

      // sync funcoes
      await db.from("comissao_funcoes").delete().eq("member_id", memberId);
      if (editing.funcoes.length)
        await db
          .from("comissao_funcoes")
          .insert(editing.funcoes.map((funcao) => ({ member_id: memberId!, funcao })));

      // sync documentos
      await db.from("comissao_documentos").delete().eq("member_id", memberId);
      if (docs.length)
        await db
          .from("comissao_documentos")
          .insert(docs.map((d) => ({ member_id: memberId!, ...d })));

      toast.success(editing.id ? "Profissional atualizado" : "Profissional cadastrado");
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["comissao-tecnica"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const { error } = await db.from("comissao_tecnica").delete().eq("id", toDelete.id);
    if (error) toast.error(error.message);
    else toast.success("Profissional excluído");
    setToDelete(null);
    qc.invalidateQueries({ queryKey: ["comissao-tecnica"] });
  };

  if (!isAdmin) return null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Comissão Técnica</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "profissional" : "profissionais"}
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="h-4 w-4" /> Novo profissional
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Pesquisar por nome..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Select value={funcaoFilter} onValueChange={setFuncaoFilter}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="Função" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as funções</SelectItem>
            {FUNCOES.map((f) => (
              <SelectItem key={f} value={f}>
                {f}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="divide-y p-0">
          {filtered.length === 0 && (
            <p className="py-12 text-center text-muted-foreground">
              Nenhum profissional encontrado.
            </p>
          )}
          {filtered.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate font-medium">{m.full_name}</span>
                  {!m.active && <Badge variant="secondary">Inativo</Badge>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(m.comissao_funcoes ?? []).map((f) => (
                    <Badge key={f.funcao} variant="outline" className="text-[10px]">
                      {f.funcao}
                    </Badge>
                  ))}
                </div>
                <span className="text-xs text-muted-foreground">
                  {(m.comissao_documentos ?? []).length > 0
                    ? (m.comissao_documentos ?? [])
                        .map((d) => `${d.doc_type} ${d.doc_number}`)
                        .join(" · ")
                    : `${m.doc_type}${m.doc_number ? ` ${m.doc_number}` : ""}`}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => openEdit(m)}>
                    <Pencil className="h-4 w-4" /> Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => setToDelete(m)}
                  >
                    <Trash2 className="h-4 w-4" /> Excluir
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar profissional" : "Novo profissional"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Nome completo</Label>
                  <Input
                    value={editing.full_name}
                    onChange={(e) => setEditing({ ...editing, full_name: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Data de nascimento (opcional)</Label>
                  <Input
                    type="date"
                    value={editing.birth_date}
                    onChange={(e) => setEditing({ ...editing, birth_date: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Telefone (opcional)</Label>
                  <Input
                    value={editing.phone}
                    onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>E-mail (opcional)</Label>
                  <Input
                    type="email"
                    value={editing.email}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Documento principal</Label>
                  <Select
                    value={editing.doc_type}
                    onValueChange={(v) => setEditing({ ...editing, doc_type: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      {DOC_TIPOS.map((d) => (
                        <SelectItem key={d} value={d}>
                          {d}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Número do documento principal</Label>
                  <Input
                    value={editing.doc_number}
                    onChange={(e) => setEditing({ ...editing, doc_number: e.target.value })}
                  />
                </div>
              </div>

              {/* Funções */}
              <div className="space-y-2 rounded-lg border p-3">
                <Label className="text-sm font-semibold">Funções Exercidas</Label>
                <div className="grid gap-2 sm:grid-cols-2">
                  {FUNCOES.map((f) => (
                    <label key={f} className="flex cursor-pointer items-center gap-2 text-sm">
                      <Checkbox
                        checked={editing.funcoes.includes(f)}
                        onCheckedChange={() => toggleFuncao(f)}
                      />
                      {f}
                    </label>
                  ))}
                </div>
              </div>

              {/* Documentos */}
              <div className="space-y-3 rounded-lg border p-3">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Documentos</Label>
                  <Button type="button" size="sm" variant="outline" onClick={addDoc}>
                    <Plus className="h-4 w-4" /> Adicionar
                  </Button>
                </div>
                {editing.documentos.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Nenhum documento adicional. O documento principal será utilizado.
                  </p>
                )}
                {editing.documentos.map((d, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <Select value={d.doc_type} onValueChange={(v) => updateDoc(i, { doc_type: v })}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {DOC_TIPOS.map((t) => (
                          <SelectItem key={t} value={t}>
                            {t}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      className="flex-1"
                      placeholder="Número"
                      value={d.doc_number}
                      onChange={(e) => updateDoc(i, { doc_number: e.target.value })}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => removeDoc(i)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <Switch
                  checked={editing.active}
                  onCheckedChange={(v) => setEditing({ ...editing, active: v })}
                />
                <Label>Profissional ativo</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir profissional?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.full_name} será removido permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
