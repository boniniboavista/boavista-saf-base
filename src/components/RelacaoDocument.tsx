import { forwardRef } from "react";
import logo from "@/assets/bsc-logo.png";
import { ABLabsSignature } from "./ABLabsSignature";

export interface RelacaoData {
  competition?: string | null;
  match_date?: string | null;
  local?: string | null;
  adversario?: string | null;
  apresentacao_time?: string | null;
  prelecao_time?: string | null;
  aquecimento_time?: string | null;
  vestiario_time?: string | null;
  jogo_time?: string | null;
  taxa_jogo?: string | null;
  observacoes?: string | null;
  instrucoes?: string | null;
  category?: string | null;
  tipo?: "18" | "22";
  rg_obrigatorio?: boolean | null;
}

export interface AtletaLinha {
  numero?: string | null;
  nome?: string | null;
  is_goalkeeper?: boolean | null;
}

const CRONO = [
  { label: "APRESENTAÇÃO", key: "apresentacao_time" },
  { label: "PRELEÇÃO", key: "prelecao_time" },
  { label: "AQUECIMENTO", key: "aquecimento_time" },
  { label: "VESTIÁRIO", key: "vestiario_time" },
  { label: "JOGO", key: "jogo_time" },
] as const;

const DEFAULT_INSTRUCOES =
  "APRESENTAÇÃO COM UNIFORME DE TREINO\nLEVAR OS DOIS KITS NOVOS\nGOLEIROS: AMARELO E AZUL\nJOGADORES: VERDE E BRANCO";

function formatDate(d?: string | null) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  if (!y) return d;
  return `${day}/${m}/${y}`;
}

function catLabel(c?: string | null) {
  if (!c) return "";
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}

const GREEN = "#0B6B22";
const DARK = "#064E18";

interface Props {
  data: RelacaoData;
  atletas: AtletaLinha[];
}

export const RelacaoDocument = forwardRef<HTMLDivElement, Props>(
  ({ data, atletas }, ref) => {
    const count = data.tipo === "22" ? 22 : 18;
    const rows = Array.from({ length: count }, (_, i) => atletas[i] ?? {});
    const half = Math.ceil(count / 2);
    const colA = rows.slice(0, half);
    const colB = rows.slice(half);
    const instrucoes = (data.instrucoes || DEFAULT_INSTRUCOES).split("\n").filter(Boolean);

    const infoCard = (label: string, value?: string | null) => (
      <div style={{ flex: 1, border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden" }}>
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 11, padding: "6px 10px", letterSpacing: 0.5 }}>
          {label}
        </div>
        <div style={{ padding: "10px", minHeight: 22, fontSize: 13, fontWeight: 600, color: "#111" }}>
          {value || ""}
        </div>
      </div>
    );

    const athleteCol = (list: AtletaLinha[], offset: number) => (
      <div style={{ flex: 1, border: `2px solid #111`, borderRadius: 8, overflow: "hidden" }}>
        {list.map((r, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              borderBottom: i === list.length - 1 ? "none" : "1px solid #ccc",
              height: 26,
              alignItems: "center",
               fontSize: 11,
               whiteSpace: "nowrap",
              background: r.is_goalkeeper ? "#FFF7E0" : "transparent",
            }}
          >
            <div style={{ width: 30, textAlign: "center", borderRight: "1px solid #ccc", fontWeight: 800, color: DARK, alignSelf: "stretch", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {r.numero || offset + i + 1}
            </div>
            <div style={{ flex: 1, padding: "0 8px", fontWeight: 600, color: "#111", display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
              {r.is_goalkeeper && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 18,
                    height: 18,
                    borderRadius: 4,
                    background: "#B45309",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 900,
                    flexShrink: 0,
                  }}
                  title="Goleiro"
                >
                  G
                </span>
              )}
              <span style={{ fontSize: (r.nome?.length || 0) > 25 ? '9px' : 'inherit' }}>{r.nome || ""}</span>
            </div>
          </div>
        ))}
      </div>
    );

    return (
      <div ref={ref} className="relacao-sheet">
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <img src={logo} alt="" width={72} height={72} style={{ width: 72, height: 72 }} />
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 30, fontWeight: 900, color: DARK, lineHeight: 1.05 }}>
              BOAVISTA SC SAF
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: GREEN, letterSpacing: 2 }}>
              RELAÇÃO DE JOGO
            </div>
          </div>
          <div style={{ minWidth: 72, display: "flex", justifyContent: "flex-end" }}>
            <span style={{ background: GREEN, color: "#fff", fontWeight: 900, fontSize: 14, padding: "8px 14px", borderRadius: 999 }}>
              {catLabel(data.category)}
            </span>
          </div>
        </div>

        <div style={{ height: 3, background: GREEN, borderRadius: 2, margin: "14px 0 18px" }} />

        {/* Info cards */}
        <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
          {infoCard("COMPETIÇÃO", data.competition || "Competição não informada")}
          {infoCard("ADVERSÁRIO", data.adversario)}
          {infoCard("DATA", formatDate(data.match_date))}
          {infoCard("LOCAL", data.local)}
        </div>

        {/* Athletes */}
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 13, padding: "8px", textAlign: "center", borderRadius: "8px 8px 0 0" }}>
          ATLETAS RELACIONADOS ({count})
        </div>
        <div style={{ display: "flex", gap: 8, padding: "8px 0 18px" }}>
          {athleteCol(colA, 0)}
          {athleteCol(colB, half)}
        </div>

        {/* Cronograma */}
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 13, padding: "8px", textAlign: "center", borderRadius: "8px 8px 0 0" }}>
          CRONOGRAMA
        </div>
        <div style={{ display: "flex", gap: 6, padding: "8px 0 18px" }}>
          {CRONO.map((c) => (
            <div key={c.key} style={{ flex: 1, border: `2px solid ${GREEN}`, borderRadius: 8, overflow: "hidden", textAlign: "center" }}>
              <div style={{ background: GREEN, color: "#fff", fontWeight: 800, fontSize: 10, padding: "5px 2px" }}>
                {c.label}
              </div>
              <div style={{ padding: "8px 2px", fontSize: 14, fontWeight: 800, color: DARK }}>
                {(data[c.key] as string) || "--:--"}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom info cards */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
          <div style={{ flex: 1, border: `2px solid ${GREEN}`, borderRadius: 8, overflow: "hidden", textAlign: "center" }}>
            <div style={{ background: GREEN, color: "#fff", fontWeight: 800, fontSize: 11, padding: "6px" }}>RG ORIGINAL</div>
            <div style={{ padding: "10px", fontSize: 13, fontWeight: 700, color: DARK }}>{data.rg_obrigatorio ? "OBRIGATÓRIO" : "NÃO OBRIGATÓRIO"}</div>
          </div>
          <div style={{ flex: 1, border: `2px solid ${GREEN}`, borderRadius: 8, overflow: "hidden", textAlign: "center" }}>
            <div style={{ background: GREEN, color: "#fff", fontWeight: 800, fontSize: 11, padding: "6px" }}>TAXA ADMINISTRATIVA</div>
            <div style={{ padding: "10px", fontSize: 13, fontWeight: 700, color: DARK }}>R$ {data.taxa_jogo || "0,00"}</div>
          </div>
          <div style={{ flex: 1, border: `2px solid ${GREEN}`, borderRadius: 8, overflow: "hidden", textAlign: "center" }}>
            <div style={{ background: GREEN, color: "#fff", fontWeight: 800, fontSize: 11, padding: "6px" }}>OBSERVAÇÕES</div>
            <div style={{ padding: "10px", fontSize: 12, fontWeight: 600, color: "#111", minHeight: 18 }}>{data.observacoes || "—"}</div>
          </div>
        </div>

        {/* Instructions */}
        <div style={{ border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
          <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 12, padding: "8px", textAlign: "center" }}>
            INSTRUÇÕES
          </div>
          <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: 6 }}>
            {instrucoes.map((line, i) => (
              <div key={i} style={{ fontSize: 13, fontWeight: 700, color: "#111", textAlign: "center" }}>
                {line}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: GREEN, letterSpacing: 1 }}>
            BOAVISTA SC SAF — DOCUMENTO OFICIAL
          </div>
          <ABLabsSignature variant="simple" opacity={0.7} />
        </div>
      </div>
    );
  },
);
RelacaoDocument.displayName = "RelacaoDocument";
