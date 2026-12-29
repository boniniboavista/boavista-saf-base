import { forwardRef } from "react";
import logo from "@/assets/bsc-logo.png";
import { ABLabsSignature } from "./ABLabsSignature";

const GREEN = "#0B6B22";
const DARK = "#064E18";

export const POSICOES = [
  "Goleiro",
  "Lateral Direito",
  "Zagueiro Direito",
  "Zagueiro Esquerdo",
  "Lateral Esquerdo",
  "Volante",
  "Meio Campo",
  "Meia Ofensivo",
  "Ponta Direita",
  "Ponta Esquerda",
  "Centroavante",
] as const;
export type Posicao = (typeof POSICOES)[number];

export interface TitularSlot {
  posicao: string;
  nome: string;
}

export interface RelatorioDocData {
  competition?: string | null;
  category?: string | null;
  adversario?: string | null;
  match_date?: string | null;
  local?: string | null;
  jogo_time?: string | null;
  coach_name?: string | null;
  gols_marcados: number;
  gols_sofridos: number;
  modality?: "fut11" | "fut9" | null;
  modality_label?: string | null;
  formation?: string | null;
  titulares: TitularSlot[];
  relacionados: string[];
  comissao: { funcao: string; nome: string }[];
  destaques_positivos: { nome: string; motivo: string }[];
  destaques_negativos: { nome: string; motivo: string }[];
  pontos_positivos?: string | null;
  pontos_negativos?: string | null;
  resumo?: string | null;
  observacoes?: string | null;
}


function fmtDate(d?: string | null) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return y ? `${day}/${m}/${y}` : d;
}
function catLabel(c?: string | null) {
  if (!c) return "";
  const n = c.replace(/\D/g, "");
  return `Sub-${n.padStart(2, "0")}`;
}
function resultBadge(gm: number, gs: number) {
  if (gm > gs) return { txt: "VITÓRIA", bg: "#0B6B22" };
  if (gm < gs) return { txt: "DERROTA", bg: "#B91C1C" };
  return { txt: "EMPATE", bg: "#B45309" };
}

interface Props {
  data: RelatorioDocData;
}

export const RelatorioDocument = forwardRef<HTMLDivElement, Props>(
  ({ data }, ref) => {
    const r = resultBadge(data.gols_marcados, data.gols_sofridos);
    const infoCard = (label: string, value?: string | null) => (
      <div style={{ flex: 1, border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden" }}>
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 10, padding: "5px 8px", letterSpacing: 0.5 }}>
          {label}
        </div>
        <div style={{ padding: "8px 10px", minHeight: 20, fontSize: 12, fontWeight: 600, color: "#111" }}>
          {value || "—"}
        </div>
      </div>
    );

    const section = (title: string, children: React.ReactNode) => (
      <div style={{ marginBottom: 14 }}>
        <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 12, padding: "7px 10px", borderRadius: "8px 8px 0 0", letterSpacing: 0.5 }}>
          {title}
        </div>
        <div style={{ border: `2px solid ${DARK}`, borderTop: "none", borderRadius: "0 0 8px 8px", padding: 10, background: "#fff" }}>
          {children}
        </div>
      </div>
    );

    return (
      <div
        ref={ref}
        style={{
          width: 794,
          minHeight: 1123,
          padding: 32,
          background: "#fff",
          fontFamily: "Arial, Helvetica, sans-serif",
          color: "#111",
          boxSizing: "border-box",
        }}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <img src={logo} alt="" width={64} height={64} style={{ width: 64, height: 64 }} />
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 26, fontWeight: 900, color: DARK, lineHeight: 1.05 }}>
              BOAVISTA SC SAF
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: GREEN, letterSpacing: 2 }}>
              RELATÓRIO TÉCNICO DA PARTIDA
            </div>
          </div>
          <span style={{ background: GREEN, color: "#fff", fontWeight: 900, fontSize: 13, padding: "7px 12px", borderRadius: 999 }}>
            {catLabel(data.category)}
          </span>
        </div>

        <div style={{ height: 3, background: GREEN, borderRadius: 2, margin: "12px 0 16px" }} />

        {/* Match info */}
        <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
          {infoCard("COMPETIÇÃO", data.competition)}
          {infoCard("ADVERSÁRIO", data.adversario)}
          {infoCard("DATA", fmtDate(data.match_date))}
          {infoCard("LOCAL", data.local)}
          {infoCard("HORÁRIO", data.jogo_time)}
        </div>

        {/* Result */}
        <div style={{ display: "flex", alignItems: "stretch", gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden", textAlign: "center" }}>
            <div style={{ background: DARK, color: "#fff", fontWeight: 800, fontSize: 11, padding: "6px" }}>
              PLACAR — BOAVISTA × ADVERSÁRIO
            </div>
            <div style={{ padding: "12px", fontSize: 30, fontWeight: 900, color: DARK, letterSpacing: 2 }}>
              {data.gols_marcados}
              <span style={{ margin: "0 12px", color: GREEN }}>×</span>
              {data.gols_sofridos}
            </div>
          </div>
          <div style={{ width: 180, border: `2px solid ${r.bg}`, borderRadius: 10, overflow: "hidden", textAlign: "center", background: r.bg, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 20 }}>
            {r.txt}
          </div>
        </div>

        {/* Titulares + Relacionados lado a lado */}
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 12, marginBottom: 14 }}>
          {/* Titulares */}
          <div style={{ border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden", background: "#fff" }}>
            <div style={{ background: `linear-gradient(90deg, ${DARK}, ${GREEN})`, color: "#fff", padding: "8px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 12, letterSpacing: 0.5 }}>TITULARES</span>
              <span style={{ display: "flex", gap: 6 }}>
                {data.modality_label && (
                  <span style={{ background: "rgba(255,255,255,0.18)", padding: "3px 8px", borderRadius: 999, fontSize: 10, fontWeight: 800 }}>
                    {data.modality_label.toUpperCase()}
                  </span>
                )}
                {data.formation && (
                  <span style={{ background: "#fff", color: DARK, padding: "3px 8px", borderRadius: 999, fontSize: 10, fontWeight: 900 }}>
                    {data.formation}
                  </span>
                )}
              </span>
            </div>
            <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 4 }}>
              {data.titulares.map((t, i) => (
                <div key={i} style={{ display: "flex", alignItems: "stretch", borderRadius: 6, overflow: "hidden", border: "1px solid #E5E7EB", background: i % 2 === 0 ? "#F9FAFB" : "#fff" }}>
                  <div style={{ width: 26, background: GREEN, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 11 }}>
                    {i + 1}
                  </div>
                  <div style={{ background: "#F0F7EE", color: DARK, padding: "6px 8px", fontSize: 10, fontWeight: 800, width: 118, display: "flex", alignItems: "center", letterSpacing: 0.3 }}>
                    {t.posicao.toUpperCase()}
                  </div>
                  <div style={{ flex: 1, padding: "6px 10px", fontSize: 12, fontWeight: 700, color: "#111", display: "flex", alignItems: "center" }}>
                    {t.nome || "—"}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Relacionados */}
          <div style={{ border: `2px solid ${DARK}`, borderRadius: 10, overflow: "hidden", background: "#fff" }}>
            <div style={{ background: DARK, color: "#fff", padding: "8px 12px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontWeight: 800, fontSize: 12, letterSpacing: 0.5 }}>RELACIONADOS</span>
              <span style={{ background: GREEN, color: "#fff", padding: "3px 8px", borderRadius: 999, fontSize: 10, fontWeight: 900 }}>
                {data.relacionados.length}
              </span>
            </div>
            <div style={{ padding: 8, display: "flex", flexDirection: "column", gap: 3 }}>
              {data.relacionados.map((n, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 8px", borderRadius: 6, background: i % 2 === 0 ? "#F9FAFB" : "#fff", border: "1px solid #F1F5F9" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minWidth: 22, height: 22, borderRadius: 999, background: GREEN, color: "#fff", fontSize: 10, fontWeight: 900 }}>
                    {i + 1}
                  </span>
                  <span style={{ fontSize: 11, fontWeight: 600, color: "#111", lineHeight: 1.2 }}>{n}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Comissão */}
        {data.comissao.length > 0 &&
          section(
            "COMISSÃO TÉCNICA",
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, fontSize: 11 }}>
              {data.comissao.map((c, i) => (
                <div key={i}>
                  <span style={{ color: DARK, fontWeight: 800 }}>{c.funcao}:</span> {c.nome}
                </div>
              ))}
            </div>,
          )}

        {/* Destaques positivos */}
        {section(
          "DESTAQUES INDIVIDUAIS POSITIVOS",
          data.destaques_positivos.length === 0 ? (
            <p style={{ margin: 0, fontSize: 11, color: "#666" }}>Nenhum destaque registrado.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
              {data.destaques_positivos.map((d, i) => (
                <li key={i} style={{ marginBottom: 4 }}>
                  <b style={{ color: GREEN }}>{d.nome}</b>
                  {d.motivo ? ` — ${d.motivo}` : ""}
                </li>
              ))}
            </ul>
          ),
        )}

        {/* Destaques negativos */}
        {section(
          "DESTAQUES INDIVIDUAIS NEGATIVOS",
          data.destaques_negativos.length === 0 ? (
            <p style={{ margin: 0, fontSize: 11, color: "#666" }}>Nenhum destaque registrado.</p>
          ) : (
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12 }}>
              {data.destaques_negativos.map((d, i) => (
                <li key={i} style={{ marginBottom: 4 }}>
                  <b style={{ color: "#B91C1C" }}>{d.nome}</b>
                  {d.motivo ? ` — ${d.motivo}` : ""}
                </li>
              ))}
            </ul>
          ),
        )}

        {section(
          "PONTOS POSITIVOS DA EQUIPE",
          <p style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>{data.pontos_positivos || "—"}</p>,
        )}
        {section(
          "PONTOS NEGATIVOS DA EQUIPE",
          <p style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>{data.pontos_negativos || "—"}</p>,
        )}
        {section(
          "RESUMO DA PARTIDA",
          <p style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{data.resumo || "—"}</p>,
        )}
        {data.observacoes &&
          section(
            "OBSERVAÇÕES GERAIS",
            <p style={{ margin: 0, fontSize: 12, whiteSpace: "pre-wrap" }}>{data.observacoes}</p>,
          )}

        {/* Footer */}
        <div style={{ marginTop: 18, display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 11 }}>
          <div>
            <div style={{ color: "#555" }}>Treinador responsável</div>
            <div style={{ fontWeight: 800, color: DARK, marginTop: 2 }}>{data.coach_name || "—"}</div>
          </div>
          <div style={{ textAlign: "right", color: "#555" }}>
            Elaborado em {new Date().toLocaleDateString("pt-BR")}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 10 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: GREEN, letterSpacing: 1 }}>
            BOAVISTA SC SAF — DOCUMENTO OFICIAL
          </div>
          <ABLabsSignature variant="simple" opacity={0.7} />
        </div>
      </div>
    );
  },
);
RelatorioDocument.displayName = "RelatorioDocument";
