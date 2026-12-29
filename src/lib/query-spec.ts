export interface QuerySpec {
  table: string;
  op: "select" | "insert" | "update" | "delete" | "upsert";
  columns?: string;
  values?: Record<string, unknown> | Record<string, unknown>[];
  filters: { column: string; op: "eq" | "in"; value: unknown }[];
  order: { column: string; ascending: boolean }[];
  limit?: number;
  single?: "single" | "maybe";
  countOnly?: boolean;
  returning?: boolean;
  onConflict?: string;
  ignoreDuplicates?: boolean;
}
