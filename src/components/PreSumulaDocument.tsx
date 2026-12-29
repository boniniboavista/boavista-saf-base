import { forwardRef } from "react";
import logo from "@/assets/bsc-logo.png";
import { ABLabsSignature } from "./ABLabsSignature";

const GREEN = "#0B6B22";
const DARK = "#064E18";

export const FUNCOES = [
  "Treinador",
  "Auxiliar Técnico",
  "Preparador de Goleiros",
  "Preparador Físico",
  "Massagista",
  "Médico/Fisioterapeuta",
] as const;

export const DOC_TIPOS = ["RG", "CPF", "CREF", "CREFITO", "CRM"] as const;

// Preferred professional registration document(s) per function.
// When a member holds one of these documents, it is used on the Pré-Súmula;
// otherwise the member's principal document (RG/CPF) is used.
export const FUNCAO_DOC_PREF: Record<string, string[]> = {
  Treinador: ["CREF"],
  "Auxiliar Técnico": ["CREF"],
  "Preparador de Goleiros": ["CREF"],
  "Preparador Físico": ["CREF"],
  Massagista: [],
  "Médico/Fisioterapeuta": ["CRM", "CREFITO"],
};

export interface PreSumulaAtleta {
  numero?: string | null;
  nome?: string | null;
  rg?: string | null;
  birth_date?: string | null;
}

export interface PreSumulaComissao {
  funcao: string;
  nome: string;
  doc_type?: string | null;
  doc_number?: string | null;
}

export interface PreSumulaData {
  category?: string | null;
  competition?: string | null;
  adversario?: string | null;
  match_date?: string | null;
  local?: string | null;
  jogo_time?: string | null;
}

function formatDate(d?: string | null) {
  if (!d) return "—";
  const [y, m, day] = d.split("T")[0].split("-");
  if (!y) return d;
  return `${day}/${m}/${y}`;
}

function catLabel(c?: string | null) {
  if (!c) return "";
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}

interface Props {
  data: PreSumulaData;
  atletas: PreSumulaAtleta[];
  comissao: PreSumulaComissao[];
}

export const PreSumulaDocument = forwardRef<HTMLDivElement, Props>(
  ({ data, atletas, comissao }, ref) => {
    const rows = [...atletas].sort((a, b) =>
      (a.nome ?? "").localeCompare(b.nome ?? "", "pt-BR"),
    );

    const th: React.CSSProperties = {
      background: DARK,
      color: "#fff",
      fontWeight: 800,
      fontSize: 11,
      padding: "6px 8px",
      textAlign: "left",
      border: "1px solid #063f14",
    };
    const td: React.CSSProperties = {
      fontSize: 12,
      padding: "5px 8px",
      border: "1px solid #bbb",
      color: "#111",
    };

    const info = (label: string, value?: string | null) => (
      <div style={{ flex: 1, border: `1.5px solid ${DARK}`, borderRadius: 8, overflow: "hidden" }}>
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 10, padding: "5px 8px", letterSpacing: 0.4 }}>
          {label}
        </div>
        <div style={{ padding: "7px 9px", minHeight: 18, fontSize: 12, fontWeight: 600, color: "#111" }}>
          {value || "—"}
        </div>
      </div>
    );

    return (
      <div ref={ref} className="relacao-sheet">
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <img src={logo} alt="" width={68} height={68} style={{ width: 68, height: 68 }} />
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 26, fontWeight: 900, color: DARK, lineHeight: 1.05 }}>
              BOAVISTA SC SAF
            </div>
            <div style={{ fontSize: 17, fontWeight: 800, color: GREEN, letterSpacing: 2 }}>
              PRÉ-SÚMULA OFICIAL
            </div>
          </div>
          <div style={{ minWidth: 68, display: "flex", justifyContent: "flex-end" }}>
            <span style={{ background: GREEN, color: "#fff", fontWeight: 900, fontSize: 13, padding: "7px 13px", borderRadius: 999 }}>
              {catLabel(data.category)}
            </span>
          </div>
        </div>

        <div style={{ height: 3, background: GREEN, borderRadius: 2, margin: "12px 0 16px" }} />

        {/* Match info */}
        <div style={{ display: "flex", gap: 7, marginBottom: 8 }}>
          {info("COMPETIÇÃO", data.competition || "Competição não informada")}
          {info("ADVERSÁRIO", data.adversario)}
        </div>
        <div style={{ display: "flex", gap: 7, marginBottom: 18 }}>
          {info("DATA", formatDate(data.match_date))}
          {info("HORÁRIO", data.jogo_time || "—")}
          {info("LOCAL", data.local)}
        </div>

        {/* Athletes */}
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 12, padding: "7px", textAlign: "center", borderRadius: "8px 8px 0 0" }}>
          RELAÇÃO DE ATLETAS ({rows.length})
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18 }}>
          <thead>
            <tr>
              <th style={{ ...th, width: 34, textAlign: "center" }}>ORDEM</th>
              <th style={{ ...th, width: 60, textAlign: "center" }}>Nº CAMISA</th>
              <th style={th}>NOME DO ATLETA</th>
              <th style={{ ...th, width: 120 }}>RG</th>
              <th style={{ ...th, width: 90, textAlign: "center" }}>NASCIMENTO</th>
              <th style={{ ...th, width: 54, textAlign: "center" }}>TITULAR</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a, i) => (
              <tr key={i}>
                <td style={{ ...td, textAlign: "center", color: "#666" }}>{i + 1}</td>
                <td style={{ ...td, textAlign: "center", fontWeight: 800, color: DARK }}>{a.numero ?? ""}</td>
                <td style={{ ...td, fontWeight: 600 }}>{a.nome || ""}</td>
                <td style={td}>{a.rg || ""}</td>
                <td style={{ ...td, textAlign: "center" }}>{a.birth_date ? formatDate(a.birth_date) : ""}</td>
                <td style={{ ...td, textAlign: "center" }}>
                  <span style={{ display: "inline-block", width: 14, height: 14, border: "1.5px solid #333", borderRadius: 3 }} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Commission */}
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 12, padding: "7px", textAlign: "center", borderRadius: "8px 8px 0 0" }}>
          COMISSÃO TÉCNICA
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 26 }}>
          <thead>
            <tr>
              <th style={th}>FUNÇÃO</th>
              <th style={th}>NOME</th>
              <th style={{ ...th, width: 90 }}>DOCUMENTO</th>
              <th style={{ ...th, width: 130 }}>NÚMERO</th>
            </tr>
          </thead>
          <tbody>
            {comissao.length === 0 && (
              <tr>
                <td style={{ ...td, textAlign: "center", color: "#666" }} colSpan={4}>
                  Nenhum membro selecionado
                </td>
              </tr>
            )}
            {comissao.map((c, i) => (
              <tr key={i}>
                <td style={{ ...td, fontWeight: 700, color: DARK }}>{c.funcao}</td>
                <td style={td}>{c.nome}</td>
                <td style={td}>{c.doc_type || ""}</td>
                <td style={td}>{c.doc_number || ""}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Signature */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: 40 }}>
          <div style={{ textAlign: "center", minWidth: 300 }}>
            <div style={{ borderTop: "1.5px solid #111", paddingTop: 6, fontSize: 13, fontWeight: 700, color: "#111" }}>
              Rodrigo Targine
            </div>
            <div style={{ fontSize: 11, color: "#555" }}>Coordenador</div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 26 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: GREEN, letterSpacing: 1 }}>
            BOAVISTA SC SAF — DOCUMENTO OFICIAL
          </div>
          <ABLabsSignature variant="simple" opacity={0.7} />
        </div>
      </div>
    );
  },
);
PreSumulaDocument.displayName = "PreSumulaDocument";
