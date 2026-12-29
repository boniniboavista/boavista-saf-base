export type Modality = "fut11" | "fut9";

export const MODALITY_LABEL: Record<Modality, string> = {
  fut11: "Futebol 11",
  fut9: "Futebol 9",
};

export const FORMATIONS_FUT11: Record<string, string[]> = {
  "4-4-2": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Volante",
    "Meia",
    "Meia",
    "Volante",
    "Atacante",
    "Atacante",
  ],
  "4-3-3": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Volante",
    "Meio Campo",
    "Meio Campo",
    "Ponta Direita",
    "Centroavante",
    "Ponta Esquerda",
  ],
  "4-2-3-1": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Volante",
    "Volante",
    "Meia Ofensivo",
    "Ponta Direita",
    "Ponta Esquerda",
    "Centroavante",
  ],
  "3-5-2": [
    "Goleiro",
    "Zagueiro",
    "Zagueiro",
    "Zagueiro",
    "Ala Direito",
    "Volante",
    "Meio Campo",
    "Volante",
    "Ala Esquerdo",
    "Atacante",
    "Atacante",
  ],
  "3-4-3": [
    "Goleiro",
    "Zagueiro",
    "Zagueiro",
    "Zagueiro",
    "Ala Direito",
    "Volante",
    "Volante",
    "Ala Esquerdo",
    "Ponta Direita",
    "Centroavante",
    "Ponta Esquerda",
  ],
  "5-3-2": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Volante",
    "Meio Campo",
    "Volante",
    "Atacante",
    "Atacante",
  ],
  "4-1-4-1": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Volante",
    "Meia Direita",
    "Meio Campo",
    "Meio Campo",
    "Meia Esquerda",
    "Centroavante",
  ],
};

export const FORMATIONS_FUT9: Record<string, string[]> = {
  "3-3-2": [
    "Goleiro",
    "Zagueiro",
    "Zagueiro",
    "Zagueiro",
    "Meia",
    "Meia",
    "Meia",
    "Atacante",
    "Atacante",
  ],
  "3-4-1": [
    "Goleiro",
    "Zagueiro",
    "Zagueiro",
    "Zagueiro",
    "Meia",
    "Meia",
    "Meia",
    "Meia",
    "Atacante",
  ],
  "4-3-1": [
    "Goleiro",
    "Lateral Direito",
    "Zagueiro",
    "Zagueiro",
    "Lateral Esquerdo",
    "Meia",
    "Meia",
    "Meia",
    "Atacante",
  ],
  "2-3-3": [
    "Goleiro",
    "Zagueiro",
    "Zagueiro",
    "Meia",
    "Meia",
    "Meia",
    "Ponta Direita",
    "Centroavante",
    "Ponta Esquerda",
  ],
};

export const FORMATIONS_BY_MODALITY: Record<Modality, Record<string, string[]>> = {
  fut11: FORMATIONS_FUT11,
  fut9: FORMATIONS_FUT9,
};

// Backward compatibility: combined map (all schemes across modalities)
export const FORMATIONS: Record<string, string[]> = {
  ...FORMATIONS_FUT11,
  ...FORMATIONS_FUT9,
};

export const DEFAULT_FORMATION_BY_MODALITY: Record<Modality, string> = {
  fut11: "4-4-2",
  fut9: "3-3-2",
};

export type FormationName = keyof typeof FORMATIONS;
export const DEFAULT_MODALITY: Modality = "fut11";
export const DEFAULT_FORMATION: FormationName = "4-4-2";

export function modalityOfFormation(f: string): Modality {
  return FORMATIONS_FUT9[f] ? "fut9" : "fut11";
}
