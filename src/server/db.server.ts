import pg from "pg";

// Datas como texto (igual ao que as telas esperam) e numeric como número.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1184, (v) => new Date(v).toISOString());
pg.types.setTypeParser(1700, Number);

let pool: pg.Pool | undefined;
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não configurada.");
  return (pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 5 }));
}

export async function transaction<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Executa como o usuário logado: a Row Level Security do banco decide o que ele vê e grava. */
export function asUser<T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>) {
  return transaction(async (c) => {
    await c.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    await c.query("SET LOCAL ROLE app_user");
    return fn(c);
  });
}

export function friendlyError(e: unknown): string {
  const code = (e as { code?: string }).code;
  if (code === "42501") return "Você não tem permissão para esta ação.";
  if (code === "23505") return "Já existe um registro com esses dados.";
  if (code === "23503") return "Este registro está em uso e não pode ser removido.";
  if (code === "23514" || code === "23502" || code === "22P02") return "Dados inválidos.";
  console.error(e);
  return "Erro ao acessar o banco de dados.";
}
