import type pg from "pg";
import type { QuerySpec } from "@/lib/query-spec";

const TABLES = new Set([
  "profiles", "user_roles", "coach_categories", "categories", "athletes", "guardian_athletes", "competitions", "locations",
  "opponents", "weeks", "recurring_activities", "relacoes", "relacao_atletas", "comissao_tecnica",
  "comissao_funcoes", "comissao_documentos", "relacao_comissao", "match_reports",
  "match_report_highlights", "app_settings", "audit_logs", "criteria", "evaluations", "messages",
]);
// Usuários, papéis e vínculos só mudam pelas funções de administração.
const READ_ONLY = new Set(["profiles", "user_roles", "coach_categories", "guardian_athletes"]);

interface Meta {
  columns: Map<string, Map<string, string>>;
  fks: { table: string; column: string; ref: string }[];
}
let meta: Promise<Meta> | undefined;

function loadMeta(c: pg.PoolClient): Promise<Meta> {
  return (meta ??= (async () => {
    const cols = await c.query(
      `SELECT c.relname AS table_name, a.attname AS column_name, format_type(a.atttypid, a.atttypmod) AS type
       FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped`,
    );
    const fks = await c.query(
      `SELECT c.relname AS "table", a.attname AS "column", r.relname AS ref
       FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_class r ON r.oid = k.confrelid
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = k.conkey[1] WHERE k.contype = 'f'`,
    );
    const columns = new Map<string, Map<string, string>>();
    for (const r of cols.rows) {
      if (!columns.has(r.table_name)) columns.set(r.table_name, new Map());
      columns.get(r.table_name)!.set(r.column_name, r.type);
    }
    return { columns, fks: fks.rows };
  })().catch((e) => {
    meta = undefined;
    throw e;
  }));
}

const bad = (m: string) => new Error(`Consulta inválida: ${m}`);

function col(m: Meta, table: string, name: string) {
  if (!m.columns.get(table)?.has(name)) throw bad(`coluna ${table}.${name}`);
  return `"${name}"`;
}

function splitTopLevel(s: string) {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

function selectList(m: Meta, table: string, spec = "*"): string {
  return splitTopLevel(spec)
    .map((part) => {
      if (part === "*") return `"${table}".*`;
      const embed = part.match(/^([a-z_]+)\((.*)\)$/s);
      if (!embed) return `"${table}".${col(m, table, part)}`;
      const [, other, inner] = embed;
      if (!TABLES.has(other)) throw bad(other);
      const list = selectList(m, other, inner);
      const child = m.fks.find((f) => f.table === other && f.ref === table);
      if (child)
        return `(SELECT coalesce(json_agg(x), '[]') FROM (SELECT ${list} FROM "${other}" WHERE "${other}"."${child.column}" = "${table}".id) x) AS "${other}"`;
      const parent = m.fks.find((f) => f.table === table && f.ref === other);
      if (!parent) throw bad(`relação ${table} → ${other}`);
      return `(SELECT row_to_json(x) FROM (SELECT ${list} FROM "${other}" WHERE "${other}".id = "${table}"."${parent.column}") x) AS "${other}"`;
    })
    .join(", ");
}

export async function runSpec(c: pg.PoolClient, spec: QuerySpec) {
  const { table, op } = spec;
  if (!TABLES.has(table)) throw bad(table);
  if (op !== "select" && READ_ONLY.has(table)) throw bad("tabela somente leitura");
  const m = await loadMeta(c);
  const params: unknown[] = [];
  const bind = (column: string, value: unknown) => {
    const type = m.columns.get(table)!.get(column);
    params.push(type === "jsonb" && value !== null ? JSON.stringify(value) : value);
    return `$${params.length}`;
  };
  const where = () => {
    const parts = spec.filters.map((f) => {
      const name = col(m, table, f.column);
      if (f.op === "in") {
        params.push(f.value);
        return `"${table}".${name} = ANY($${params.length})`;
      }
      return `"${table}".${name} = ${bind(f.column, f.value)}`;
    });
    return parts.length ? ` WHERE ${parts.join(" AND ")}` : "";
  };
  const returning = spec.returning ? ` RETURNING ${selectList(m, table, spec.columns)}` : "";

  let sql: string;
  if (op === "select") {
    if (spec.countOnly) sql = `SELECT count(*)::int AS count FROM "${table}"${where()}`;
    else {
      sql = `SELECT ${selectList(m, table, spec.columns)} FROM "${table}"${where()}`;
      if (spec.order.length)
        sql += ` ORDER BY ${spec.order.map((o) => `"${table}".${col(m, table, o.column)} ${o.ascending ? "ASC" : "DESC"}`).join(", ")}`;
      if (spec.limit) sql += ` LIMIT ${Math.trunc(Number(spec.limit))}`;
    }
  } else if (op === "insert" || op === "upsert") {
    const rows = Array.isArray(spec.values) ? spec.values : [spec.values ?? {}];
    if (!rows.length) return { data: [], count: 0 };
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r).filter((k) => r[k] !== undefined)))];
    const names = keys.map((k) => col(m, table, k));
    const values = rows.map((r) => `(${keys.map((k) => (r[k] === undefined ? "DEFAULT" : bind(k, r[k]))).join(", ")})`);
    sql = `INSERT INTO "${table}" (${names.join(", ")}) VALUES ${values.join(", ")}`;
    if (op === "upsert") {
      const target = (spec.onConflict ?? "id").split(",").map((k) => col(m, table, k.trim()));
      const set = names.filter((n) => !target.includes(n));
      sql += ` ON CONFLICT (${target.join(", ")}) ${
        spec.ignoreDuplicates || !set.length ? "DO NOTHING" : `DO UPDATE SET ${set.map((n) => `${n} = EXCLUDED.${n}`).join(", ")}`
      }`;
    }
    sql += returning;
  } else {
    if (!spec.filters.length) throw bad("alteração sem filtro");
    if (op === "delete") sql = `DELETE FROM "${table}"${where()}${returning}`;
    else {
      const values = (spec.values ?? {}) as Record<string, unknown>;
      const set = Object.keys(values)
        .filter((k) => values[k] !== undefined)
        .map((k) => `${col(m, table, k)} = ${bind(k, values[k])}`);
      sql = `UPDATE "${table}" SET ${set.join(", ")}${where()}${returning}`;
    }
  }

  const res = await c.query(sql, params);
  if (spec.countOnly) return { data: null, count: res.rows[0].count as number };
  if (spec.single) {
    if (res.rows.length > 1 || (spec.single === "single" && !res.rows.length))
      throw bad("esperava um único registro");
    return { data: res.rows[0] ?? null, count: null };
  }
  return { data: op === "select" || spec.returning ? res.rows : null, count: null };
}
