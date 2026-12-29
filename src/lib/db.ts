import { athleteGames, runQuery } from "./api.functions";
import type { QuerySpec } from "./query-spec";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Result = { data: any; error: { message: string } | null; count?: number | null };

class Query implements PromiseLike<Result> {
  private spec: QuerySpec;
  constructor(table: string) {
    this.spec = { table, op: "select", filters: [], order: [] };
  }
  select(columns = "*", opts?: { count?: "exact"; head?: boolean }) {
    this.spec.columns = columns;
    if (this.spec.op !== "select") this.spec.returning = true;
    if (opts?.head) this.spec.countOnly = true;
    return this;
  }
  insert(values: object | object[]) {
    this.spec.op = "insert";
    this.spec.values = values as QuerySpec["values"];
    return this;
  }
  upsert(values: object | object[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
    this.insert(values);
    this.spec.op = "upsert";
    Object.assign(this.spec, opts);
    return this;
  }
  update(values: object) {
    this.spec.op = "update";
    this.spec.values = values as Record<string, unknown>;
    return this;
  }
  delete() {
    this.spec.op = "delete";
    return this;
  }
  eq(column: string, value: unknown) {
    this.spec.filters.push({ column, op: "eq", value });
    return this;
  }
  in(column: string, value: unknown[]) {
    this.spec.filters.push({ column, op: "in", value });
    return this;
  }
  order(column: string, opts?: { ascending?: boolean }) {
    this.spec.order.push({ column, ascending: opts?.ascending ?? true });
    return this;
  }
  limit(n: number) {
    this.spec.limit = n;
    return this;
  }
  single() {
    this.spec.single = "single";
    return this;
  }
  maybeSingle() {
    this.spec.single = "maybe";
    return this;
  }
  then<A = Result, B = never>(
    ok?: ((v: Result) => A | PromiseLike<A>) | null,
    fail?: ((e: unknown) => B | PromiseLike<B>) | null,
  ): PromiseLike<A | B> {
    return runQuery({ data: { spec: JSON.stringify(this.spec) } })
      .then((r) => JSON.parse(r.json) as Result)
      .then(ok, fail);
  }
}

export const db = {
  from: (table: string) => new Query(table),
  athleteGames: (athleteId: string) => athleteGames({ data: { athleteId } }),
};
