import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { exportPDF } from "@/lib/export";
import {
  PreSumulaDocument,
  FUNCOES,
  FUNCAO_DOC_PREF,
  type PreSumulaAtleta,
  type PreSumulaComissao,
} from "@/components/PreSumulaDocument";

export const Route = createFileRoute("/_authenticated/pre-sumula/$id")({
  component: PreSumula,
});

const NONE = "__none__";

interface RelInfo {
  category: string;
  competition: string | null;
  competition_id: string | null;
  adversario: string | null;
  match_date: string | null;
  local: string | null;
  jogo_time: string | null;
}

interface Member {
  id: string;
  full_name: string;
  doc_type: string;
  doc_number: string | null;
  active: boolean;
  comissao_funcoes: { funcao: string }[];
  comissao_documentos: { doc_type: string; doc_number: string }[];
}

// Resolve which document to display for a member in a given function.
function resolveDoc(m: Member, funcao: string): { doc_type: string; doc_number: string | null } {
  const pref = FUNCAO_DOC_PREF[funcao] ?? [];
  for (const t of pref) {
    const found = (m.comissao_documentos ?? []).find((d) => d.doc_type === t);
    if (found) return { doc_type: found.doc_type, doc_number: found.doc_number };
  }
  // fall back to principal document
  if (m.doc_number) return { doc_type: m.doc_type, doc_number: m.doc_number };
  // last resort: any registered document
  const any = (m.comissao_documentos ?? [])[0];
  if (any) return { doc_type: any.doc_type, doc_number: any.doc_number };
  return { doc_type: m.doc_type, doc_number: null };
}

function PreSumula() {
  const { id } = Route.useParams();
  const { isAdmin, loading, session } = useAuth();
  const navigate = useNavigate();
  const docRef = useRef<HTMLDivElement>(null);

  const [loaded, setLoaded] = useState(false);
  const [rel, setRel] = useState<RelInfo | null>(null);
  const [competitionName, setCompetitionName] = useState<string>("");
  const [atletas, setAtletas] = useState<PreSumulaAtleta[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [selection, setSelection] = useState<Record<string, string>>({});
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!loading && !isAdmin) navigate({ to: "/dashboard" });
  }, [loading, isAdmin, navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      const { data: r, error } = await db
        .from("relacoes")
        .select(
          "category, competition, competition_id, adversario, match_date, local, jogo_time",
        )
        .eq("id", id)
        .maybeSingle();
      if (error || !r) {
        toast.error("Relação não encontrada");
        navigate({ to: "/historico" });
        return;
      }
      setRel(r as RelInfo);

      // resolve competition name (linked competition takes priority)
      let compName = r.competition ?? "";
      if (r.competition_id) {
        const { data: c } = await db
          .from("competitions")
          .select("name")
          .eq("id", r.competition_id)
          .maybeSingle();
        if (c?.name) compName = c.name;
      }
      setCompetitionName(compName);

      // athletes with RG + birth date via athlete link
      const { data: ras } = await db
        .from("relacao_atletas")
        .select("nome, numero, ordem, athletes(full_name, rg, birth_date, jersey_number)")
        .eq("relacao_id", id)
        .order("ordem");
      const list: PreSumulaAtleta[] = (ras ?? [])
        .map((a) => {
          const at = a.athletes as unknown as {
            full_name: string;
            rg: string | null;
            birth_date: string | null;
            jersey_number: string | null;
          } | null;
          return {
            nome: at?.full_name ?? a.nome ?? "",
            numero: at?.jersey_number ?? null,
            rg: at?.rg ?? null,
            birth_date: at?.birth_date ?? null,
          };
        })
        .filter((a) => (a.nome ?? "").trim());
      setAtletas(list);

      // active commission members (with functions + documents)
      const { data: mem } = await db
        .from("comissao_tecnica")
        .select(
          "id, full_name, doc_type, doc_number, active, comissao_funcoes(funcao), comissao_documentos(doc_type, doc_number)",
        )
        .eq("active", true)
        .order("full_name");
      setMembers((mem ?? []) as unknown as Member[]);

      // existing saved snapshot -> prefill selection by matching member_id
      const { data: snap } = await db
        .from("relacao_comissao")
        .select("funcao, member_id")
        .eq("relacao_id", id);
      const sel: Record<string, string> = {};
      for (const s of snap ?? []) {
        if (s.member_id) sel[s.funcao] = s.member_id;
      }
      setSelection(sel);
      setLoaded(true);
    })();
  }, [id, isAdmin, navigate]);

  const comissao: PreSumulaComissao[] = useMemo(() => {
    return FUNCOES.map((funcao): PreSumulaComissao | null => {
      const memberId = selection[funcao];
      const m = members.find((x) => x.id === memberId);
      if (!m) return null;
      const doc = resolveDoc(m, funcao);
      return {
        funcao,
        nome: m.full_name,
        doc_type: doc.doc_type,
        doc_number: doc.doc_number,
      };
    }).filter((c): c is PreSumulaComissao => c !== null);
  }, [selection, members]);

  const docData = useMemo(
    () => ({
      category: rel?.category ?? "",
      competition: competitionName || rel?.competition || "",
      adversario: rel?.adversario ?? "",
      match_date: rel?.match_date ?? "",
      local: rel?.local ?? "",
      jogo_time: rel?.jogo_time ?? "",
    }),
    [rel, competitionName],
  );

  const setFuncao = (funcao: string, value: string) =>
    setSelection((prev) => {
      const next = { ...prev };
      if (value === NONE) delete next[funcao];
      else next[funcao] = value;
      return next;
    });

  const membersForFuncao = (funcao: string) =>
    members.filter((m) => (m.comissao_funcoes ?? []).some((f) => f.funcao === funcao));

  const saveSnapshot = async () => {
    await db.from("relacao_comissao").delete().eq("relacao_id", id);
    const rows = comissao.map((c, i) => {
      const m = members.find((x) => x.id === selection[c.funcao]);
      return {
        relacao_id: id,
        member_id: m?.id ?? null,
        funcao: c.funcao,
        nome: c.nome,
        doc_type: c.doc_type ?? null,
        doc_number: c.doc_number ?? null,
        ordem: i,
      };
    });
    if (rows.length) await db.from("relacao_comissao").insert(rows);
  };

  const filename = `pre-sumula-${rel?.adversario || "jogo"}-${rel?.match_date || ""}`.replace(
    /\s+/g,
    "_",
  );

  const doExport = async () => {
    if (!docRef.current) return;
    setExporting(true);
    try {
      await saveSnapshot();
      await exportPDF(docRef.current, filename);
      await db.from("audit_logs").insert({
        user_id: session!.user.id,
        action: "export_pre_sumula",
        entity: "relacao",
        entity_id: id,
      });
      toast.success("Pré-Súmula exportada!");
    } catch {
      toast.error("Falha ao exportar");
    } finally {
      setExporting(false);
    }
  };

  if (!isAdmin) return null;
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
          <Button variant="ghost" size="icon" onClick={() => navigate({ to: "/relacao/$id", params: { id } })}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-extrabold">Pré-Súmula Oficial</h1>
            <p className="text-xs text-muted-foreground">
              {docData.adversario || "Adversário"} · {docData.category}
            </p>
          </div>
        </div>
        <Button onClick={doExport} disabled={exporting}>
          {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Exportar PDF
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Selecionar Comissão Técnica</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          {FUNCOES.map((funcao) => {
            const opts = membersForFuncao(funcao);
            return (
              <div key={funcao} className="space-y-1.5">
                <Label>{funcao}</Label>
                <Select
                  value={selection[funcao] ?? NONE}
                  onValueChange={(v) => setFuncao(funcao, v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>— Nenhum —</SelectItem>
                    {opts.length === 0 && (
                      <div className="px-2 py-1.5 text-sm text-muted-foreground">
                        Nenhum cadastrado
                      </div>
                    )}
                    {opts.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pré-visualização</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-auto rounded-lg border bg-muted/30 p-4">
            <div style={{ transform: "scale(0.8)", transformOrigin: "top left", width: "125%" }}>
              <PreSumulaDocument data={docData} atletas={atletas} comissao={comissao} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Hidden full-size doc for export */}
      <div style={{ position: "fixed", left: -10000, top: 0 }} aria-hidden>
        <PreSumulaDocument ref={docRef} data={docData} atletas={atletas} comissao={comissao} />
      </div>
    </div>
  );
}
