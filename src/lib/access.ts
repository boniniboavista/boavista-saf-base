import type { Role } from "./auth";

const STAFF: Role[] = ["admin", "coach"];
const ALL: Role[] = ["admin", "coach", "guardian"];
const ADMIN: Role[] = ["admin"];

// Ordem importa: o prefixo mais específico vem primeiro.
// Isto só controla telas e menu; quem protege os dados é o banco.
const RULES: [string, Role[]][] = [
  ["/qts/recorrencia", ADMIN],
  ["/qts", ALL],
  ["/recados", ALL],
  ["/desempenho", ALL],
  ["/minha-conta", ALL],
  ["/sobre", ALL],
  ["/dashboard", STAFF],
  ["/nova-relacao", STAFF],
  ["/historico", STAFF],
  ["/relacao", STAFF],
  ["/relatorio", STAFF],
  ["/avaliacoes", STAFF],
  ["/atletas", STAFF],
  ["/estatisticas", STAFF],
];

export function canAccess(role: Role, path: string) {
  const rule = RULES.find(([p]) => path === p || path.startsWith(p + "/"));
  return (rule?.[1] ?? ADMIN).includes(role);
}
export const homeFor = (role: Role) => (role === "guardian" ? "/desempenho" : "/dashboard");
