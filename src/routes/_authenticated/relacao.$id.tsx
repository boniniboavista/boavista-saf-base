import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  ClipboardList,
  Download,
  FileImage,
  FileText,
  Check,
  Loader2,
  Search,
  Shield,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { db } from "@/lib/db";
import { useAuth, type Category } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { RelacaoDocument } from "@/components/RelacaoDocument";
import { exportPDF, exportImage } from "@/lib/export";
import logo from "@/assets/bsc-logo.png";

function catLabel(c?: string | null) {
  if (!c) return "";
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}

export const Route = createFileRoute("/_authenticated/relacao/$id")({
  component: RelacaoEditor,
});

interface AthleteOption {
  id: string;
  full_name: string;
  jersey_number: string | null;
  position: string | null;
}

interface Linha {
  athlete_id: string | null;
  nome: string;
  numero: string;
  posicao: string;
  is_goalkeeper: boolean;
}

/** Sort: goalkeepers first (alphabetically), then outfield players (alphabetically), then renumber. */
function normalize(linhas: Linha[]): Linha[] {
  return [...linhas]
    .filter((l) => l.nome.trim())
    .sort((a, b) => {
      if (a.is_goalkeeper !== b.is_goalkeeper) return a.is_goalkeeper ? -1 : 1;
      return a.nome.localeCompare(b.nome, "pt-BR");
    })
    .map((l, i) => ({ ...l, numero: String(i + 1) }));
}

function RelacaoEditor() {
  const { id } = Route.useParams();
  const { session, isAdmin } = useAuth();
  const navigate = useNavigate();
  const docRef = useRef<HTMLDivElement>(null);

  const [loaded, setLoaded] = useState(false);
  const [category, setCategory] = useState<Category | "">("");
  const [tipo, setTipo] = useState<"18" | "22">("18");
  const [form, setForm] = useState({
    competition: "",
    match_date: "",
    local: "",
    adversario: "",
    apresentacao_time: "",
    prelecao_time: "",
    aquecimento_time: "",
    vestiario_time: "",
    jogo_time: "",
    taxa_jogo: "",
    observacoes: "",
  });
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [rgObrigatorio, setRgObrigatorio] = useState(false);
  const [competitionId, setCompetitionId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [exporting, setExporting] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [errors, setErrors] = useState<Set<string>>(new Set());

  const max = tipo === "22" ? 22 : 18;

  // Load
  useEffect(() => {
    (async () => {
      const { data: rel, error } = await db
        .from("relacoes")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error || !rel) {
        toast.error("Relação não encontrada");
        navigate({ to: "/historico" });
        return;
      }
      setCategory(rel.category);
      setTipo(rel.tipo);
      setForm({
        competition: rel.competition ?? "",
        match_date: rel.match_date ?? "",
        local: rel.local ?? "",
        adversario: rel.adversario ?? "",
        apresentacao_time: rel.apresentacao_time ?? "",
        prelecao_time: rel.prelecao_time ?? "",
        aquecimento_time: rel.aquecimento_time ?? "",
        vestiario_time: rel.vestiario_time ?? "",
        jogo_time: rel.jogo_time ?? "",
        taxa_jogo: rel.taxa_jogo ?? "",
        observacoes: rel.observacoes ?? "",
      });
      setRgObrigatorio(rel.rg_obrigatorio ?? false);
      setCompetitionId(rel.competition_id ?? "");
      const { data: ats } = await db
        .from("relacao_atletas")
        .select("*")
        .eq("relacao_id", id)
        .order("ordem");
      const arr: Linha[] = (ats ?? [])
        .filter((a) => (a.nome ?? "").trim())
        .map((a) => ({
          athlete_id: a.athlete_id ?? null,
          nome: a.nome ?? "",
          numero: a.numero ?? "",
          posicao: a.posicao ?? "",
          is_goalkeeper:
            a.is_goalkeeper ?? (a.posicao ?? "").toLowerCase().includes("goleiro"),
        }));
      setLinhas(normalize(arr));
      setLoaded(true);
    })();
  }, [id, navigate]);

  // Athletes for the picker (category scoped)
  const { data: athletes, refetch: refetchAthletes } = useQuery({
    queryKey: ["athletes", category],
    queryFn: async () => {
      if (!category) return [];
      const { data } = await db
        .from("athletes")
        .select("id, full_name, jersey_number, position")
        .eq("category", category as Category)
        .order("full_name");
      return (data ?? []) as AthleteOption[];
    },
    enabled: !!category,
  });

  // Active competitions for this category (Select)
  const { data: competitions } = useQuery({
    queryKey: ["rel-competitions", category],
    queryFn: async () => {
      if (!category) return [];
      const { data } = await db
        .from("competitions")
        .select("id, name, year, category, active")
        .order("year", { ascending: false })
        .order("name");
      return (data ?? []).filter(
        (c) => c.active && (c.category === null || c.category === category),
      );
    },
    enabled: !!category,
  });

  // Debounced autosave
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!loaded) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void save(), 1000);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, linhas, rgObrigatorio, competitionId, loaded]);

  const save = async () => {
    setSaving(true);
    try {
      const selectedComp = competitions?.find((c) => c.id === competitionId);
      await db
        .from("relacoes")
        .update({
          competition: selectedComp?.name ?? form.competition ?? null,
          competition_id: competitionId || null,
          rg_obrigatorio: rgObrigatorio,
          match_date: form.match_date || null,
          local: form.local || null,
          adversario: form.adversario || null,
          apresentacao_time: form.apresentacao_time || null,
          prelecao_time: form.prelecao_time || null,
          aquecimento_time: form.aquecimento_time || null,
          vestiario_time: form.vestiario_time || null,
          jogo_time: form.jogo_time || null,
          taxa_jogo: form.taxa_jogo || null,
          observacoes: form.observacoes || null,
        })
        .eq("id", id);

      const ordered = normalize(linhas);
      await db.from("relacao_atletas").delete().eq("relacao_id", id);
      const rows = ordered.map((l, i) => ({
        relacao_id: id,
        numero: l.numero || String(i + 1),
        nome: l.nome || null,
        posicao: l.posicao || null,
        ordem: i,
        athlete_id: l.athlete_id,
        is_goalkeeper: l.is_goalkeeper,
      }));
      if (rows.length) await db.from("relacao_atletas").insert(rows);

      setSavedAt(new Date());
    } finally {
      setSaving(false);
    }
  };

  const setPosicao = (athlete_id: string | null, i: number, value: string) => {
    setLinhas((prev) =>
      prev.map((l, idx) => (idx === i ? { ...l, posicao: value } : l)),
    );
  };

  const removeLinha = (i: number) => {
    setLinhas((prev) => normalize(prev.filter((_, idx) => idx !== i)));
  };

  const applySelection = (selected: AthleteOption[]) => {
    const existing = new Map(linhas.map((l) => [l.athlete_id, l]));
    const next: Linha[] = selected.map((a) => {
      const prev = existing.get(a.id);
      const posicao = prev?.posicao ?? a.position ?? "";
      return {
        athlete_id: a.id,
        nome: a.full_name,
        numero: "",
        posicao,
        is_goalkeeper:
          prev?.is_goalkeeper ?? posicao.toLowerCase().includes("goleiro"),
      };
    });
    setLinhas(normalize(next));
  };

  const toggleGoleiro = (i: number, value: boolean) => {
    setLinhas((prev) =>
      normalize(
        prev.map((l, idx) => (idx === i ? { ...l, is_goalkeeper: value } : l)),
      ),
    );
  };

  const validate = (): string[] => {
    const missing: string[] = [];
    const errKeys = new Set<string>();
    const req = (key: string, ok: boolean, label: string) => {
      if (!ok) {
        errKeys.add(key);
        missing.push(label);
      }
    };
    req("competition", !!competitionId, "Competição");
    req("adversario", !!form.adversario.trim(), "Adversário");
    req("match_date", !!form.match_date, "Data");
    req("local", !!form.local.trim(), "Local");
    req("apresentacao_time", !!form.apresentacao_time, "Horário de apresentação");
    req("prelecao_time", !!form.prelecao_time, "Horário da preleção");
    req("aquecimento_time", !!form.aquecimento_time, "Horário do aquecimento");
    req("vestiario_time", !!form.vestiario_time, "Horário do vestiário");
    req("jogo_time", !!form.jogo_time, "Horário do jogo");
    const filled = normalize(linhas);
    req(
      "atletas",
      filled.length >= 1,
      "É necessário relacionar pelo menos um atleta para salvar ou exportar a relação.",
    );
    req(
      "goleiro",
      filled.some((l) => l.is_goalkeeper),
      "É necessário marcar pelo menos um atleta como Goleiro.",
    );
    setErrors(errKeys);
    return missing;
  };

  const docData = useMemo(() => {
    const selectedComp = competitions?.find((c) => c.id === competitionId);
    const competition = selectedComp?.name || form.competition || "";
    return { ...form, competition, tipo, category, rg_obrigatorio: rgObrigatorio };
  }, [form, tipo, category, rgObrigatorio, competitions, competitionId]);
  const filename = `relacao-${form.adversario || "jogo"}-${form.match_date || ""}`.replace(/\s+/g, "_");

  const doExport = async (kind: "pdf" | "png" | "jpg") => {
    const missing = validate();
    if (missing.length) {
      toast.error(
        "Existem campos obrigatórios não preenchidos. Complete todas as informações para salvar ou exportar a relação.",
        { description: missing.join(", ") },
      );
      return;
    }
    if (!docRef.current) return;
    setExporting(true);
    try {
      await save();
      if (kind === "pdf") await exportPDF(docRef.current, filename);
      else await exportImage(docRef.current, filename, kind);
      await db.from("audit_logs").insert({
        user_id: session!.user.id,
        action: `export_${kind}`,
        entity: "relacao",
        entity_id: id,
      });
      toast.success("Exportado!");
    } catch {
      toast.error("Falha ao exportar");
    } finally {
      setExporting(false);
    }
  };

  const ordered = useMemo(() => normalize(linhas), [linhas]);

  if (!loaded) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/historico" })}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-extrabold">Relação · {category}</h1>
            <p className="text-xs text-muted-foreground">
              {saving ? (
                <span className="inline-flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" /> Salvando...
                </span>
              ) : savedAt ? (
                <span className="inline-flex items-center gap-1 text-primary">
                  <Check className="h-3 w-3" /> Salvo automaticamente
                </span>
              ) : (
                "Auto save ativo"
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate({ to: "/relatorio/$id", params: { id } })}
          >
            <FileText className="h-4 w-4" /> Criar Relatório da Partida
          </Button>
          <Button variant="outline" onClick={() => navigate({ to: "/avaliacoes" })}>
            Avaliar atletas
          </Button>
          {isAdmin && (
            <Button
              variant="outline"
              onClick={() => navigate({ to: "/pre-sumula/$id", params: { id } })}
            >
              <ClipboardList className="h-4 w-4" /> Gerar Pré-Súmula
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button disabled={exporting}>
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Exportar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => doExport("pdf")}>
                <FileText className="h-4 w-4" /> PDF (A4)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => doExport("jpg")}>
                <FileImage className="h-4 w-4" /> JPG (alta resolução)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => doExport("png")}>
                <FileImage className="h-4 w-4" /> PNG (alta resolução)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Branded banner */}
      <div className="flex items-center justify-between gap-4 rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex min-w-0 items-center gap-4">
          <img src={logo} alt="Boavista SC SAF" className="h-14 w-14 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold leading-tight text-primary">
              BOAVISTA SC SAF
            </p>
            <p className="text-sm font-semibold tracking-wide text-muted-foreground">
              RELAÇÃO DE JOGO
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-extrabold text-primary-foreground">
          {catLabel(category)}
        </span>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do jogo</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Competição</Label>
            <Select value={competitionId} onValueChange={setCompetitionId}>
              <SelectTrigger className={cn(errors.has("competition") && "border-destructive ring-destructive")}>
                <SelectValue placeholder="Selecione a competição" />
              </SelectTrigger>
              <SelectContent>
                {(competitions ?? []).length === 0 && (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    Nenhuma competição ativa
                  </div>
                )}
                {(competitions ?? []).map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({c.year})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Field label="Adversário" value={form.adversario} error={errors.has("adversario")} onChange={(v) => setForm({ ...form, adversario: v })} />
          <Field label="Data" type="date" value={form.match_date} error={errors.has("match_date")} onChange={(v) => setForm({ ...form, match_date: v })} />
          <Field label="Local" value={form.local} error={errors.has("local")} onChange={(v) => setForm({ ...form, local: v })} />
          <Field label="Taxa administrativa (R$)" value={form.taxa_jogo} onChange={(v) => setForm({ ...form, taxa_jogo: v })} />
          <div className="flex items-center gap-3 rounded-lg border p-3 sm:col-span-2">
            <Switch checked={rgObrigatorio} onCheckedChange={setRgObrigatorio} />
            <div>
              <Label>RG Obrigatório</Label>
              <p className="text-xs text-muted-foreground">
                Quando "Sim", aparece na relação exportada (PDF e JPG).
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Cronograma de jogo</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Field label="Apresentação" type="time" value={form.apresentacao_time} error={errors.has("apresentacao_time")} onChange={(v) => setForm({ ...form, apresentacao_time: v })} />
          <Field label="Preleção" type="time" value={form.prelecao_time} error={errors.has("prelecao_time")} onChange={(v) => setForm({ ...form, prelecao_time: v })} />
          <Field label="Aquecimento" type="time" value={form.aquecimento_time} error={errors.has("aquecimento_time")} onChange={(v) => setForm({ ...form, aquecimento_time: v })} />
          <Field label="Vestiário" type="time" value={form.vestiario_time} error={errors.has("vestiario_time")} onChange={(v) => setForm({ ...form, vestiario_time: v })} />
          <Field label="Jogo" type="time" value={form.jogo_time} error={errors.has("jogo_time")} onChange={(v) => setForm({ ...form, jogo_time: v })} />
        </CardContent>
      </Card>

      <Card className={cn(errors.has("atletas") && "border-destructive")}>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Atletas relacionados</CardTitle>
            <p className={cn("text-xs", ordered.length === max ? "text-primary" : "text-muted-foreground")}>
              {ordered.length} de {max} atletas selecionados
            </p>
          </div>
          <Button size="sm" onClick={() => setPickerOpen(true)}>
            <Users className="h-4 w-4" /> Adicionar Atletas
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {ordered.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum atleta selecionado. Clique em "Adicionar Atletas".
            </p>
          )}
          {ordered.map((l, i) => (
            <div key={l.athlete_id ?? i} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid h-9 w-9 shrink-0 place-content-center rounded-md text-sm font-bold",
                  l.is_goalkeeper
                    ? "bg-amber-500/15 text-amber-600"
                    : "bg-primary/10 text-primary",
                )}
              >
                {i + 1}
              </span>
              <span className="flex flex-1 min-w-0 items-center gap-1.5">
                {l.is_goalkeeper && (
                  <Shield className="h-4 w-4 shrink-0 text-amber-600" aria-label="Goleiro" />
                )}
                <span className="truncate font-medium">{l.nome}</span>
              </span>
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors",
                  l.is_goalkeeper
                    ? "border-amber-500 bg-amber-500/10 text-amber-700"
                    : "hover:bg-accent",
                )}
                title="Marcar como goleiro"
              >
                <Checkbox
                  checked={l.is_goalkeeper}
                  onCheckedChange={(v) => toggleGoleiro(i, v === true)}
                />
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Goleiro</span>
              </label>
              <Input
                className="w-28"
                placeholder="Posição"
                value={l.posicao}
                onChange={(e) => setPosicao(l.athlete_id, i, e.target.value)}
              />
              <Button variant="ghost" size="icon" onClick={() => removeLinha(i)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Observações da comissão técnica</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Notas internas (não aparecem na versão impressa)"
            value={form.observacoes}
            onChange={(e) => setForm({ ...form, observacoes: e.target.value })}
          />
        </CardContent>
      </Card>

      {/* Hidden printable doc */}
      <div style={{ position: "fixed", left: -10000, top: 0 }} aria-hidden>
        <RelacaoDocument
          ref={docRef}
          data={docData}
          atletas={ordered.map((l) => ({ numero: l.numero, nome: l.nome, is_goalkeeper: l.is_goalkeeper }))}
        />
      </div>

      <AthletePicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        athletes={athletes ?? []}
        max={max}
        category={category as Category}
        initialIds={ordered.map((l) => l.athlete_id).filter((x): x is string => !!x)}
        isAdmin={isAdmin}
        canCreate={isAdmin}
        createdBy={session!.user.id}
        onCreated={() => refetchAthletes()}
        onConfirm={applySelection}
      />
    </div>
  );
}

function AthletePicker({
  open,
  onOpenChange,
  athletes,
  max,
  category,
  initialIds,
  createdBy,
  onCreated,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  athletes: AthleteOption[];
  max: number;
  category: Category;
  initialIds: string[];
  isAdmin: boolean;
  canCreate: boolean;
  createdBy: string;
  onCreated: () => void;
  onConfirm: (selected: AthleteOption[]) => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [newName, setNewName] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [savingNew, setSavingNew] = useState(false);

  useEffect(() => {
    if (open) {
      setSelected(new Set(initialIds));
      setQ("");
      setShowNew(false);
      setNewName("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const sorted = useMemo(
    () => [...athletes].sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR")),
    [athletes],
  );
  const filtered = useMemo(
    () => sorted.filter((a) => a.full_name.toLowerCase().includes(q.toLowerCase())),
    [sorted, q],
  );

  const atLimit = selected.size >= max;

  const toggle = (aid: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(aid)) {
        next.delete(aid);
      } else {
        if (next.size >= max) {
          toast.error("Limite máximo de atletas atingido.");
          return prev;
        }
        next.add(aid);
      }
      return next;
    });
  };

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((a) => selected.has(a.id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filtered.forEach((a) => next.delete(a.id));
      } else {
        for (const a of filtered) {
          if (next.size >= max) {
            toast.error("Limite máximo de atletas atingido.");
            break;
          }
          next.add(a.id);
        }
      }
      return next;
    });
  };

  const createAthlete = async () => {
    const name = newName.trim();
    if (!name) return toast.error("Informe o nome do atleta");
    setSavingNew(true);
    const { data, error } = await db
      .from("athletes")
      .upsert(
        { full_name: name, category, created_by: createdBy, active: true },
        { onConflict: "full_name,category", ignoreDuplicates: false },
      )
      .select("id, full_name, jersey_number, position")
      .single();
    setSavingNew(false);
    if (error || !data) return toast.error(error?.message ?? "Erro ao cadastrar");
    onCreated();
    setSelected((prev) => {
      if (prev.has(data.id)) return prev;
      if (prev.size >= max) {
        toast.error("Limite máximo de atletas atingido.");
        return prev;
      }
      return new Set(prev).add(data.id);
    });
    setNewName("");
    setShowNew(false);
    toast.success("Atleta cadastrado e selecionado");
  };

  const confirm = () => {
    const chosen = athletes.filter((a) => selected.has(a.id));
    onConfirm(chosen);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Selecionar atletas · {category}</DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Pesquisar atleta..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowNew((v) => !v)}>
            <UserPlus className="h-4 w-4" /> Novo Atleta
          </Button>
        </div>

        {showNew && (
          <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2">
            <Input
              placeholder="Nome completo do novo atleta"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && createAthlete()}
            />
            <Button size="sm" onClick={createAthlete} disabled={savingNew}>
              {savingNew ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
            </Button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={toggleAll} disabled={filtered.length === 0}>
            {allVisibleSelected ? "Desmarcar todos" : "Selecionar todos"}
          </Button>
          <span className={cn("text-sm font-semibold", atLimit ? "text-primary" : "text-muted-foreground")}>
            {selected.size} de {max} selecionados
          </span>
        </div>

        <div className="max-h-72 space-y-1 overflow-auto rounded-lg border p-1">
          {filtered.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum atleta encontrado.
            </p>
          )}
          {filtered.map((a) => {
            const checked = selected.has(a.id);
            const disabled = !checked && atLimit;
            return (
              <label
                key={a.id}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 transition-colors",
                  checked ? "bg-primary/10" : "hover:bg-accent",
                  disabled && "cursor-not-allowed opacity-50",
                )}
              >
                <Checkbox checked={checked} disabled={disabled} onCheckedChange={() => toggle(a.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.full_name}</span>
                  {(a.jersey_number || a.position) && (
                    <span className="block truncate text-xs text-muted-foreground">
                      {a.jersey_number ? `Camisa ${a.jersey_number}` : ""}
                      {a.jersey_number && a.position ? " · " : ""}
                      {a.position ?? ""}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={confirm}>Adicionar Selecionados ({selected.size})</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  error?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(error && "border-destructive ring-destructive")}
      />
    </div>
  );
}
