import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Download,
  FileImage,
  FileText,
  Loader2,
  Minus,
  Plus,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { db } from "@/lib/db";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { exportPDF, exportImage } from "@/lib/export";
import { RelatorioDocument, type RelatorioDocData } from "@/components/RelatorioDocument";
import {
  FORMATIONS,
  FORMATIONS_BY_MODALITY,
  DEFAULT_FORMATION,
  DEFAULT_FORMATION_BY_MODALITY,
  DEFAULT_MODALITY,
  MODALITY_LABEL,
  modalityOfFormation,
  type Modality,
} from "@/lib/formations";

export const Route = createFileRoute("/_authenticated/relatorio/$id")({
  component: RelatorioEditor,
});

interface AtletaRel {
  athlete_id: string | null;
  nome: string;
  is_goalkeeper: boolean;
}

interface Highlight {
  athlete_id: string;
  motivo: string;
}

function catLabel(c?: string | null) {
  if (!c) return "";
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}

function RelatorioEditor() {
  const { id: relacaoId } = Route.useParams();
  const { session, profile } = useAuth();
  const navigate = useNavigate();
  const docRef = useRef<HTMLDivElement>(null);

  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [exporting, setExporting] = useState(false);

  const [info, setInfo] = useState({
    competition: "" as string,
    category: "" as string,
    adversario: "" as string,
    match_date: "" as string,
    local: "" as string,
    jogo_time: "" as string,
  });
  const [relacionados, setRelacionados] = useState<AtletaRel[]>([]);
  const [comissao, setComissao] = useState<{ funcao: string; nome: string }[]>([]);

  const [reportId, setReportId] = useState<string | null>(null);
  const [golsMarcados, setGolsMarcados] = useState(0);
  const [golsSofridos, setGolsSofridos] = useState(0);
  const [modality, setModality] = useState<Modality>(DEFAULT_MODALITY);
  const [formation, setFormation] = useState<string>(DEFAULT_FORMATION);
  // slot index -> athlete_id
  const [slots, setSlots] = useState<Record<number, string>>({});
  const [pontosPos, setPontosPos] = useState("");
  const [pontosNeg, setPontosNeg] = useState("");
  const [resumo, setResumo] = useState("");
  const [obs, setObs] = useState("");
  const [destPos, setDestPos] = useState<Highlight[]>([]);
  const [destNeg, setDestNeg] = useState<Highlight[]>([]);

  useEffect(() => {
    (async () => {
      const { data: rel, error } = await db
        .from("relacoes")
        .select("*")
        .eq("id", relacaoId)
        .maybeSingle();
      if (error || !rel) {
        toast.error("Relação não encontrada");
        navigate({ to: "/historico" });
        return;
      }
      setInfo({
        competition: rel.competition ?? "",
        category: rel.category ?? "",
        adversario: rel.adversario ?? "",
        match_date: rel.match_date ?? "",
        local: rel.local ?? "",
        jogo_time: rel.jogo_time ?? "",
      });

      const [{ data: ats }, { data: cts }, { data: existing }] = await Promise.all([
        db
          .from("relacao_atletas")
          .select("athlete_id, nome, ordem, is_goalkeeper, posicao")
          .eq("relacao_id", relacaoId)
          .order("ordem"),
        db
          .from("relacao_comissao")
          .select("funcao, nome, ordem")
          .eq("relacao_id", relacaoId)
          .order("ordem"),
        db
          .from("match_reports")
          .select("*")
          .eq("relacao_id", relacaoId)
          .maybeSingle(),
      ]);

      const relacionadosArr: AtletaRel[] = (ats ?? []).map((a) => ({
        athlete_id: a.athlete_id ?? null,
        nome: a.nome ?? "",
        is_goalkeeper:
          a.is_goalkeeper ?? (a.posicao ?? "").toLowerCase().includes("goleiro"),
      }));
      setRelacionados(relacionadosArr);
      setComissao((cts ?? []).map((c) => ({ funcao: c.funcao, nome: c.nome ?? "" })));

      if (existing) {
        setReportId(existing.id);
        setGolsMarcados(existing.gols_marcados ?? 0);
        setGolsSofridos(existing.gols_sofridos ?? 0);

        const raw = existing.titulares as unknown;
        if (raw && typeof raw === "object") {
          const obj = raw as { modality?: Modality; formation?: string; slots?: (string | null)[] };
          if (obj.formation && FORMATIONS[obj.formation] && Array.isArray(obj.slots)) {
            const mod: Modality =
              obj.modality && FORMATIONS_BY_MODALITY[obj.modality]
                ? obj.modality
                : modalityOfFormation(obj.formation);
            setModality(mod);
            setFormation(obj.formation);
            const s: Record<number, string> = {};
            obj.slots.forEach((v, i) => {
              if (v) s[i] = v;
            });
            setSlots(s);
          }
        }

        setPontosPos(existing.pontos_positivos ?? "");
        setPontosNeg(existing.pontos_negativos ?? "");
        setResumo(existing.resumo ?? "");
        setObs(existing.observacoes ?? "");

        const { data: hs } = await db
          .from("match_report_highlights")
          .select("athlete_id, tipo, motivo")
          .eq("report_id", existing.id);
        setDestPos(
          (hs ?? [])
            .filter((h) => h.tipo === "positivo")
            .map((h) => ({ athlete_id: h.athlete_id, motivo: h.motivo ?? "" })),
        );
        setDestNeg(
          (hs ?? [])
            .filter((h) => h.tipo === "negativo")
            .map((h) => ({ athlete_id: h.athlete_id, motivo: h.motivo ?? "" })),
        );
      }
      setLoaded(true);
    })();
  }, [relacaoId, navigate]);

  const athletesWithId = useMemo(
    () =>
      relacionados.filter(
        (a): a is AtletaRel & { athlete_id: string } => !!a.athlete_id,
      ),
    [relacionados],
  );
  const nameOf = (aid: string) =>
    athletesWithId.find((a) => a.athlete_id === aid)?.nome ?? "";
  const goalkeepers = useMemo(
    () => athletesWithId.filter((a) => a.is_goalkeeper),
    [athletesWithId],
  );

  const formationSlots = FORMATIONS[formation] ?? FORMATIONS[DEFAULT_FORMATION];

  // Map athleteId -> slot index for quick lookup
  const athleteToSlot = useMemo(() => {
    const m = new Map<string, number>();
    Object.entries(slots).forEach(([i, aid]) => {
      if (aid) m.set(aid, Number(i));
    });
    return m;
  }, [slots]);

  // Auto-preselect the goalkeeper in the Goleiro slot when there's exactly one
  // marked in the relação and the slot is still empty.
  useEffect(() => {
    if (!loaded) return;
    const gkSlotIndex = formationSlots.findIndex((p) =>
      p.toLowerCase().includes("goleiro"),
    );
    if (gkSlotIndex < 0) return;
    if (slots[gkSlotIndex]) return;
    if (goalkeepers.length === 1) {
      setSlots((prev) => ({ ...prev, [gkSlotIndex]: goalkeepers[0].athlete_id }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, formation, goalkeepers]);

  const changeFormation = (f: string) => {
    setFormation(f);
    // Preserve existing selections that still fit in the new slot count
    setSlots((prev) => {
      const total = FORMATIONS[f].length;
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([i, aid]) => {
        const idx = Number(i);
        if (idx < total) next[idx] = aid;
      });
      return next;
    });
  };

  const changeModality = (m: Modality) => {
    setModality(m);
    const nextFormation = DEFAULT_FORMATION_BY_MODALITY[m];
    setFormation(nextFormation);
    setSlots((prev) => {
      const total = FORMATIONS_BY_MODALITY[m][nextFormation].length;
      const next: Record<number, string> = {};
      Object.entries(prev).forEach(([i, aid]) => {
        const idx = Number(i);
        if (idx < total) next[idx] = aid;
      });
      return next;
    });
  };

  const pickAthlete = (slotIndex: number, athleteId: string) => {
    setSlots((prev) => {
      const next: Record<number, string> = { ...prev };
      // If already picked in this slot, unpick
      if (next[slotIndex] === athleteId) {
        delete next[slotIndex];
        return next;
      }
      // Remove any other slot holding this athlete (move it here)
      for (const k of Object.keys(next)) {
        if (next[Number(k)] === athleteId) delete next[Number(k)];
      }
      next[slotIndex] = athleteId;
      return next;
    });
  };

  const clearSlot = (slotIndex: number) => {
    setSlots((prev) => {
      const next = { ...prev };
      delete next[slotIndex];
      return next;
    });
  };

  const toggleDestaque = (
    kind: "pos" | "neg",
    athleteId: string,
    checked: boolean,
  ) => {
    const setFn = kind === "pos" ? setDestPos : setDestNeg;
    setFn((prev) => {
      if (checked) {
        if (prev.find((p) => p.athlete_id === athleteId)) return prev;
        return [...prev, { athlete_id: athleteId, motivo: "" }];
      }
      return prev.filter((p) => p.athlete_id !== athleteId);
    });
  };

  const setMotivo = (kind: "pos" | "neg", athleteId: string, motivo: string) => {
    const setFn = kind === "pos" ? setDestPos : setDestNeg;
    setFn((prev) =>
      prev.map((p) => (p.athlete_id === athleteId ? { ...p, motivo } : p)),
    );
  };

  const save = async (): Promise<string | null> => {
    if (!session) return null;
    setSaving(true);
    try {
      const titularesPayload = {
        modality,
        formation,
        slots: formationSlots.map((_, i) => slots[i] ?? null),
      };
      let rid = reportId;
      if (!rid) {
        const { data, error } = await db
          .from("match_reports")
          .insert({
            relacao_id: relacaoId,
            coach_id: session.user.id,
            gols_marcados: golsMarcados,
            gols_sofridos: golsSofridos,
            titulares: titularesPayload,
            pontos_positivos: pontosPos || null,
            pontos_negativos: pontosNeg || null,
            resumo: resumo || null,
            observacoes: obs || null,
          })
          .select("id")
          .single();
        if (error || !data) {
          toast.error(error?.message ?? "Erro ao salvar relatório");
          return null;
        }
        rid = data.id;
        setReportId(rid);
      } else {
        const { error } = await db
          .from("match_reports")
          .update({
            gols_marcados: golsMarcados,
            gols_sofridos: golsSofridos,
            titulares: titularesPayload,
            pontos_positivos: pontosPos || null,
            pontos_negativos: pontosNeg || null,
            resumo: resumo || null,
            observacoes: obs || null,
          })
          .eq("id", rid);
        if (error) {
          toast.error(error.message);
          return null;
        }
      }

      await db.from("match_report_highlights").delete().eq("report_id", rid);
      const rows = [
        ...destPos.map((d) => ({
          report_id: rid!,
          athlete_id: d.athlete_id,
          tipo: "positivo" as const,
          motivo: d.motivo || null,
        })),
        ...destNeg.map((d) => ({
          report_id: rid!,
          athlete_id: d.athlete_id,
          tipo: "negativo" as const,
          motivo: d.motivo || null,
        })),
      ];
      if (rows.length) await db.from("match_report_highlights").insert(rows);

      setSavedAt(new Date());
      return rid;
    } finally {
      setSaving(false);
    }
  };

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!loaded) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), 1200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    loaded,
    golsMarcados,
    golsSofridos,
    modality,
    formation,
    slots,
    pontosPos,
    pontosNeg,
    resumo,
    obs,
    destPos,
    destNeg,
  ]);

  const docData: RelatorioDocData = useMemo(
    () => ({
      competition: info.competition,
      category: info.category,
      adversario: info.adversario,
      match_date: info.match_date,
      local: info.local,
      jogo_time: info.jogo_time,
      coach_name: profile?.full_name ?? null,
      gols_marcados: golsMarcados,
      gols_sofridos: golsSofridos,
      modality,
      modality_label: MODALITY_LABEL[modality],
      formation,
      titulares: formationSlots.map((pos, i) => ({
        posicao: pos,
        nome: slots[i] ? nameOf(slots[i]) : "",
      })),
      relacionados: relacionados.map((a) => a.nome).filter(Boolean),
      comissao,
      destaques_positivos: destPos.map((d) => ({
        nome: nameOf(d.athlete_id),
        motivo: d.motivo,
      })),
      destaques_negativos: destNeg.map((d) => ({
        nome: nameOf(d.athlete_id),
        motivo: d.motivo,
      })),
      pontos_positivos: pontosPos,
      pontos_negativos: pontosNeg,
      resumo,
      observacoes: obs,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      info,
      profile,
      golsMarcados,
      golsSofridos,
      modality,
      formation,
      slots,
      relacionados,
      comissao,
      destPos,
      destNeg,
      pontosPos,
      pontosNeg,
      resumo,
      obs,
    ],
  );

  const filename = `relatorio-${info.adversario || "partida"}-${info.match_date || ""}`.replace(
    /\s+/g,
    "_",
  );

  const doExport = async (kind: "pdf" | "png" | "jpg") => {
    if (!docRef.current) return;
    setExporting(true);
    try {
      await save();
      if (kind === "pdf") await exportPDF(docRef.current, filename);
      else await exportImage(docRef.current, filename, kind);
      toast.success("Exportado!");
    } catch {
      toast.error("Falha ao exportar");
    } finally {
      setExporting(false);
    }
  };

  const duplicate = async () => {
    if (!session) return;
    if (!confirm("Duplicar este relatório? Uma nova relação será criada com os mesmos dados."))
      return;
    const { data: origRel } = await db
      .from("relacoes")
      .select(
        "category, tipo, competition, competition_id, match_date, local, adversario, rg_obrigatorio",
      )
      .eq("id", relacaoId)
      .maybeSingle();
    if (!origRel) return;
    const { data: newRel, error } = await db
      .from("relacoes")
      .insert({ ...origRel, coach_id: session.user.id })
      .select("id")
      .single();
    if (error || !newRel) return toast.error("Erro ao duplicar");
    navigate({ to: "/relatorio/$id", params: { id: newRel.id } });
  };

  if (!loaded) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const filledCount = Object.values(slots).filter(Boolean).length;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate({ to: "/relacao/$id", params: { id: relacaoId } })}
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-extrabold">
              Relatório da Partida · {catLabel(info.category)}
            </h1>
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
          <Button variant="outline" onClick={duplicate}>
            Duplicar
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button disabled={exporting}>
                {exporting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Exportar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => doExport("pdf")}>
                <FileText className="h-4 w-4" /> PDF (A4)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => doExport("jpg")}>
                <FileImage className="h-4 w-4" /> JPG
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => doExport("png")}>
                <FileImage className="h-4 w-4" /> PNG
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Match info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações da partida</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          {[
            ["Competição", info.competition],
            ["Adversário", info.adversario],
            ["Data", info.match_date],
            ["Local", info.local],
            ["Horário do jogo", info.jogo_time],
            ["Treinador", profile?.full_name ?? "—"],
          ].map(([k, v]) => (
            <div key={k}>
              <div className="text-xs font-semibold text-muted-foreground">{k}</div>
              <div className="font-medium">{v || "—"}</div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Resultado */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resultado</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-8">
          <ScoreCounter
            label="Gols marcados"
            value={golsMarcados}
            onChange={setGolsMarcados}
            accent="text-primary"
          />
          <div className="text-3xl font-black text-muted-foreground">×</div>
          <ScoreCounter
            label="Gols sofridos"
            value={golsSofridos}
            onChange={setGolsSofridos}
            accent="text-destructive"
          />
        </CardContent>
      </Card>

      {/* Titulares por formação */}
      <Card>
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">Titulares por posição</CardTitle>
            <p className="text-xs text-muted-foreground">
              Escolha a disposição tática e toque no atleta para cada posição.
              {" "}
              <span className="font-semibold text-primary">
                {filledCount}/{formationSlots.length} definidos
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Label className="text-xs whitespace-nowrap">Modalidade</Label>
            <Select value={modality} onValueChange={(v) => changeModality(v as Modality)}>
              <SelectTrigger className="w-[150px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fut11">{MODALITY_LABEL.fut11}</SelectItem>
                <SelectItem value="fut9">{MODALITY_LABEL.fut9}</SelectItem>
              </SelectContent>
            </Select>
            <Label className="text-xs whitespace-nowrap">Esquema tático</Label>
            <Select value={formation} onValueChange={changeFormation}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.keys(FORMATIONS_BY_MODALITY[modality]).map((f) => (
                  <SelectItem key={f} value={f}>
                    {f}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {athletesWithId.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Adicione atletas na relação para escalar os titulares.
            </p>
          )}
          {formationSlots.map((pos, i) => {
            const currentId = slots[i];
            return (
              <div key={i} className="rounded-lg border p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-black text-primary-foreground">
                      {i + 1}
                    </span>
                    <span className="text-sm font-bold uppercase tracking-wide">
                      {pos}
                    </span>
                  </div>
                  {currentId && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => clearSlot(i)}
                    >
                      Limpar
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {(() => {
                    const isGoalkeeperSlot = pos.toLowerCase().includes("goleiro");
                    const options = isGoalkeeperSlot
                      ? athletesWithId.filter((a) => a.is_goalkeeper)
                      : athletesWithId.filter((a) => !a.is_goalkeeper);
                    if (options.length === 0) {
                      return (
                        <p className="text-xs text-muted-foreground">
                          {isGoalkeeperSlot
                            ? "Nenhum goleiro marcado na relação."
                            : "Nenhum jogador de linha disponível."}
                        </p>
                      );
                    }
                    return options.map((a) => {
                      const takenBy = athleteToSlot.get(a.athlete_id);
                      const isSelected = takenBy === i;
                      const takenElsewhere = takenBy !== undefined && takenBy !== i;
                      return (
                        <button
                          key={a.athlete_id}
                          type="button"
                          onClick={() => pickAthlete(i, a.athlete_id)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground shadow"
                              : takenElsewhere
                                ? "border-dashed border-muted-foreground/40 bg-muted/40 text-muted-foreground opacity-60 hover:opacity-100"
                                : "border-border bg-background hover:bg-accent",
                          )}
                          title={
                            takenElsewhere
                              ? `Escalado como ${formationSlots[takenBy!]} — clique para mover aqui`
                              : undefined
                          }
                        >
                          {a.nome}
                          {takenElsewhere && (
                            <span className="ml-1 opacity-70">
                              ({formationSlots[takenBy!]})
                            </span>
                          )}
                        </button>
                      );
                    });
                  })()}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <HighlightsCard
        title="Destaques individuais positivos"
        icon={<ThumbsUp className="h-4 w-4 text-primary" />}
        athletes={athletesWithId}
        selected={destPos}
        onToggle={(aid, c) => toggleDestaque("pos", aid, c)}
        onMotivo={(aid, m) => setMotivo("pos", aid, m)}
      />

      <HighlightsCard
        title="Destaques individuais negativos"
        icon={<ThumbsDown className="h-4 w-4 text-destructive" />}
        athletes={athletesWithId}
        selected={destNeg}
        onToggle={(aid, c) => toggleDestaque("neg", aid, c)}
        onMotivo={(aid, m) => setMotivo("neg", aid, m)}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pontos positivos da equipe</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea rows={4} value={pontosPos} onChange={(e) => setPontosPos(e.target.value)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pontos negativos da equipe</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea rows={4} value={pontosNeg} onChange={(e) => setPontosNeg(e.target.value)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Resumo da partida</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea rows={8} value={resumo} onChange={(e) => setResumo(e.target.value)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Observações gerais (opcional)</CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea rows={3} value={obs} onChange={(e) => setObs(e.target.value)} />
        </CardContent>
      </Card>

      <div style={{ position: "fixed", left: -10000, top: 0 }} aria-hidden>
        <RelatorioDocument ref={docRef} data={docData} />
      </div>
    </div>
  );
}

function ScoreCounter({
  label,
  value,
  onChange,
  accent,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  accent: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-xs font-semibold uppercase text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <Button size="icon" variant="outline" onClick={() => onChange(Math.max(0, value - 1))}>
          <Minus className="h-4 w-4" />
        </Button>
        <span className={cn("min-w-[3ch] text-center text-4xl font-black", accent)}>{value}</span>
        <Button size="icon" variant="outline" onClick={() => onChange(value + 1)}>
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function HighlightsCard({
  title,
  icon,
  athletes,
  selected,
  onToggle,
  onMotivo,
}: {
  title: string;
  icon: React.ReactNode;
  athletes: { athlete_id: string; nome: string }[];
  selected: Highlight[];
  onToggle: (athleteId: string, checked: boolean) => void;
  onMotivo: (athleteId: string, motivo: string) => void;
}) {
  const map = new Map(selected.map((s) => [s.athlete_id, s]));
  const sorted = [...athletes].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          {icon} {title}
        </CardTitle>
        <p className="text-xs text-muted-foreground">
          Marque os atletas destacados e descreva o motivo.
        </p>
      </CardHeader>
      <CardContent className="space-y-2">
        {sorted.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Adicione atletas na relação para poder destacá-los.
          </p>
        )}
        {sorted.map((a) => {
          const cur = map.get(a.athlete_id);
          const checked = !!cur;
          return (
            <div
              key={a.athlete_id}
              className={cn(
                "rounded-lg border p-2 transition-colors",
                checked ? "border-primary/50 bg-primary/5" : "hover:bg-accent",
              )}
            >
              <label className="flex cursor-pointer items-center gap-3">
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) => onToggle(a.athlete_id, v === true)}
                />
                <span className="flex-1 font-medium">{a.nome}</span>
              </label>
              {checked && (
                <Input
                  className="mt-2"
                  placeholder="Motivo do destaque"
                  value={cur?.motivo ?? ""}
                  onChange={(e) => onMotivo(a.athlete_id, e.target.value)}
                />
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
