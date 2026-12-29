import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { KIND_LABEL, type ActivityKind, type Activity, emptyActivity } from "@/lib/qts-types";
import type { Tables } from "@/lib/db-types";
import { uploadAsset } from "@/lib/upload";
import crest from "@/assets/bsc-logo.png";
import { toast } from "sonner";
import { db } from "@/lib/db";
import { Upload, Trash2, X, Plane, Home } from "lucide-react";
import { Switch } from "@/components/ui/switch";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  activity: Activity | null;
  categoryName: string;
  dayLabel: string;
  locations: Tables<"locations">[];
  competitions: Tables<"competitions">[];
  opponents: Tables<"opponents">[];
  onSave: (activity: Activity) => void;
  onDelete?: () => void;
  onOpponentUpdated?: () => void;
}

export function CellEditor(props: Props) {
  const { open, onOpenChange, activity, categoryName, dayLabel, locations, competitions, opponents, onSave, onDelete, onOpponentUpdated } = props;
  const [draft, setDraft] = useState<Activity>(() => emptyActivity("treino"));
  const [uploadingOppPersist, setUploadingOppPersist] = useState(false);
  const [uploadingOppTemp, setUploadingOppTemp] = useState(false);
  const [uploadingHome, setUploadingHome] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(activity ? { ...activity } : emptyActivity("treino"));
  }, [activity, open]);

  function set<K extends keyof Activity>(k: K, v: Activity[K]) { setDraft((d) => ({ ...d, [k]: v })); }

  const selectedOpp = draft.opponentId ? opponents.find((o) => o.id === draft.opponentId) : undefined;
  const opponentUrl = draft.opponentCrestUrlOverride ?? selectedOpp?.crest_url ?? null;
  const homeUrl = draft.homeCrestUrlOverride ?? crest;

  async function persistOpponentCrest(file: File) {
    if (!selectedOpp) return;
    setUploadingOppPersist(true);
    try {
      const url = await uploadAsset(file, "opponents");
      if (!url) return;
      const { error } = await db.from("opponents").update({ crest_url: url }).eq("id", selectedOpp.id);
      if (error) throw error;
      toast.success("Escudo cadastrado no adversário.");
      onOpponentUpdated?.();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar escudo");
    } finally { setUploadingOppPersist(false); }
  }

  async function uploadTempOpp(file: File) {
    setUploadingOppTemp(true);
    try {
      const url = await uploadAsset(file, "opponents");
      if (url) set("opponentCrestUrlOverride", url);
    } finally { setUploadingOppTemp(false); }
  }

  async function uploadHomeOverride(file: File) {
    setUploadingHome(true);
    try {
      const url = await uploadAsset(file, "opponents");
      if (url) set("homeCrestUrlOverride", url);
    } finally { setUploadingHome(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{categoryName} — {dayLabel}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo de atividade</Label>
            <Select value={draft.kind} onValueChange={(v) => set("kind", v as ActivityKind)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(KIND_LABEL) as ActivityKind[]).map((k) => (
                  <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Local</Label>
            <Input list="loc-list" value={draft.local ?? ""} onChange={(e) => set("local", e.target.value)}
              placeholder="Ex: CT Boavista SAF" />
            <datalist id="loc-list">
              {locations.map((l) => <option key={l.id} value={l.name} />)}
            </datalist>
          </div>

          {draft.kind === "treino" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Horário do treino</Label>
                <Input value={draft.treino ?? ""} onChange={(e) => set("treino", e.target.value)} placeholder="16:15" />
              </div>
              <div className="space-y-2">
                <Label>Chegada</Label>
                <Input value={draft.chegada ?? ""} onChange={(e) => set("chegada", e.target.value)} placeholder="16:00" />
              </div>
            </div>
          )}

          {(draft.kind === "reuniao" || draft.kind === "avaliacao" || draft.kind === "viagem") && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Horário</Label>
                <Input value={draft.treino ?? ""} onChange={(e) => set("treino", e.target.value)} placeholder="11:30" />
              </div>
              <div className="space-y-2">
                <Label>Chegada (opcional)</Label>
                <Input value={draft.chegada ?? ""} onChange={(e) => set("chegada", e.target.value)} />
              </div>
            </div>
          )}

          {draft.kind === "jogo" && (
            <>
              <div className="flex items-center space-x-2 bg-muted/40 p-2 rounded-md border border-dashed border-primary/20">
                <Switch
                  id="is-away"
                  checked={!!draft.isAway}
                  onCheckedChange={(v) => set("isAway", v)}
                />
                <Label htmlFor="is-away" className="flex items-center gap-1.5 cursor-pointer font-bold text-xs uppercase text-primary">
                  {draft.isAway ? <Plane className="h-3.5 w-3.5" /> : <Home className="h-3.5 w-3.5" />}
                  Boavista é Visitante
                </Label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Apresentação</Label>
                  <Input value={draft.apresentacao ?? ""} onChange={(e) => set("apresentacao", e.target.value)} placeholder="08:00" />
                </div>
                <div className="space-y-2">
                  <Label>Horário do jogo</Label>
                  <Input value={draft.jogo ?? ""} onChange={(e) => set("jogo", e.target.value)} placeholder="09:30" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Competição</Label>
                <Select value={draft.competitionId ?? "none"} onValueChange={(v) => set("competitionId", v === "none" ? null : v)}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— nenhuma —</SelectItem>
                    {competitions.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Adversário</Label>
                <Select value={draft.opponentId ?? "none"} onValueChange={(v) => {
                  set("opponentId", v === "none" ? null : v);
                  set("opponentCrestUrlOverride", null);
                }}>
                  <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— nenhum —</SelectItem>
                    {opponents.map((o) => <SelectItem key={o.id} value={o.id}>{o.name}{o.crest_url ? "" : " (sem escudo)"}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-md border p-3 space-y-3 bg-muted/30">
                <Label className="text-xs uppercase tracking-wide">Escudos da célula</Label>
                <div className="flex items-center justify-center gap-3 bg-white rounded p-3 border">
                  {draft.isAway ? (
                    <>
                      {!draft.hideOpponentCrest && opponentUrl && (
                        <img src={opponentUrl} alt="Adv" className="object-contain" style={{ width: draft.crestSize ?? 40, height: draft.crestSize ?? 40 }} />
                      )}
                      {!opponentUrl && !draft.hideOpponentCrest && (
                        <div className="text-xs text-muted-foreground italic">Adv</div>
                      )}
                      <div className="font-bold text-xs">×</div>
                      {!draft.hideHomeCrest && (
                        <img src={homeUrl} alt="BSC" className="object-contain" style={{ width: draft.crestSize ?? 40, height: draft.crestSize ?? 40 }} />
                      )}
                    </>
                  ) : (
                    <>
                      {!draft.hideHomeCrest && (
                        <img src={homeUrl} alt="BSC" className="object-contain" style={{ width: draft.crestSize ?? 40, height: draft.crestSize ?? 40 }} />
                      )}
                      <div className="font-bold text-xs">×</div>
                      {!draft.hideOpponentCrest && opponentUrl && (
                        <img src={opponentUrl} alt="Adv" className="object-contain" style={{ width: draft.crestSize ?? 40, height: draft.crestSize ?? 40 }} />
                      )}
                      {!opponentUrl && !draft.hideOpponentCrest && (
                        <div className="text-xs text-muted-foreground italic">Adv</div>
                      )}
                    </>
                  )}
                </div>

                {draft.opponentId && !selectedOpp?.crest_url && !draft.opponentCrestUrlOverride && (
                  <div className="space-y-2">
                    <div className="text-xs text-muted-foreground">Este adversário ainda não possui escudo cadastrado.</div>
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex">
                        <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) persistOpponentCrest(f); e.target.value = ""; }} />
                        <Button asChild type="button" size="sm" disabled={uploadingOppPersist}>
                          <span><Upload className="h-4 w-4 mr-1" />{uploadingOppPersist ? "Enviando..." : "Adicionar escudo (salvar no cadastro)"}</span>
                        </Button>
                      </label>
                      <label className="inline-flex">
                        <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadTempOpp(f); e.target.value = ""; }} />
                        <Button asChild type="button" size="sm" variant="outline" disabled={uploadingOppTemp}>
                          <span><Upload className="h-4 w-4 mr-1" />{uploadingOppTemp ? "Enviando..." : "Usar escudo temporário"}</span>
                        </Button>
                      </label>
                    </div>
                  </div>
                )}

                {(draft.opponentCrestUrlOverride || opponentUrl) && (
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex">
                      <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadTempOpp(f); e.target.value = ""; }} />
                      <Button asChild type="button" size="sm" variant="outline" disabled={uploadingOppTemp}>
                        <span><Upload className="h-4 w-4 mr-1" />Substituir escudo (temp)</span>
                      </Button>
                    </label>
                    {draft.opponentCrestUrlOverride && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => set("opponentCrestUrlOverride", null)}>
                        <X className="h-4 w-4 mr-1" />Remover substituição
                      </Button>
                    )}
                    <Button type="button" size="sm" variant="ghost" onClick={() => set("hideOpponentCrest", !draft.hideOpponentCrest)}>
                      <Trash2 className="h-4 w-4 mr-1" />{draft.hideOpponentCrest ? "Mostrar" : "Ocultar"} adversário
                    </Button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2 border-t">
                  <label className="inline-flex">
                    <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadHomeOverride(f); e.target.value = ""; }} />
                    <Button asChild type="button" size="sm" variant="outline" disabled={uploadingHome}>
                      <span><Upload className="h-4 w-4 mr-1" />Trocar escudo Boavista (só esta célula)</span>
                    </Button>
                  </label>
                  {draft.homeCrestUrlOverride && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => set("homeCrestUrlOverride", null)}>
                      <X className="h-4 w-4 mr-1" />Voltar ao padrão
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="ghost" onClick={() => set("hideHomeCrest", !draft.hideHomeCrest)}>
                    <Trash2 className="h-4 w-4 mr-1" />{draft.hideHomeCrest ? "Mostrar" : "Ocultar"} Boavista
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1">
                    <Label className="text-xs">Tamanho dos escudos: {draft.crestSize ?? 40}px</Label>
                    <Slider min={20} max={90} step={2} value={[draft.crestSize ?? 40]}
                      onValueChange={(v) => set("crestSize", v[0])} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Espaço entre escudos: {draft.crestGap ?? 8}px</Label>
                    <Slider min={0} max={40} step={1} value={[draft.crestGap ?? 8]}
                      onValueChange={(v) => set("crestGap", v[0])} />
                  </div>
                </div>
              </div>
            </>
          )}

          {draft.kind === "livre" && (
            <div className="space-y-2">
              <Label>Texto livre</Label>
              <Textarea value={draft.text ?? ""} onChange={(e) => set("text", e.target.value)} rows={3} />
            </div>
          )}

          <div className="space-y-2">
            <Label>Observações</Label>
            <Textarea value={draft.obs ?? ""} onChange={(e) => set("obs", e.target.value)} rows={2} />
          </div>

          <div className="space-y-2">
            <Label>Cor de fundo (opcional)</Label>
            <div className="flex gap-2 items-center">
              <input type="color" value={draft.cellColor ?? "#ffffff"}
                onChange={(e) => set("cellColor", e.target.value)}
                className="h-9 w-16 rounded border" />
              <Button type="button" variant="outline" size="sm" onClick={() => set("cellColor", null)}>
                Usar cor automática
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter className="sm:justify-between">
          {activity && onDelete && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!window.confirm("Apagar esta atividade?")) return;
                onDelete();
                onOpenChange(false);
              }}
            >
              Apagar atividade
            </Button>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={() => { onSave(draft); onOpenChange(false); }}>Salvar</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
