// Cria as tabelas (uma vez) e o primeiro usuário da coordenação.
// Uso: DATABASE_URL=... ADMIN_USER=seu.usuario ADMIN_PASSWORD=... npm run db:setup
import { readFileSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import pg from "pg";

const { DATABASE_URL, DATABASE_URL_UNPOOLED, ADMIN_USER, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
const url = DATABASE_URL_UNPOOLED || DATABASE_URL;
if (!url) throw new Error("Defina DATABASE_URL (arquivo .env.local).");

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query("BEGIN");
  const { rows } = await client.query("SELECT to_regclass('public.profiles') AS t");
  if (!rows[0].t) {
    await client.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
    console.log("Tabelas criadas.");
  } else console.log("Tabelas já existem; nada foi alterado nelas.");

  const admins = await client.query("SELECT 1 FROM user_roles WHERE role = 'admin'");
  if (!admins.rowCount) {
    if (!ADMIN_USER || (ADMIN_PASSWORD ?? "").length < 8)
      throw new Error("Defina ADMIN_USER e ADMIN_PASSWORD (mínimo 8 caracteres).");
    const salt = randomBytes(16).toString("hex");
    const hash = `${salt}:${scryptSync(ADMIN_PASSWORD, salt, 64).toString("hex")}`;
    const u = await client.query("INSERT INTO profiles (full_name, username) VALUES ($1, $2) RETURNING id",
      [ADMIN_NAME || ADMIN_USER, ADMIN_USER.trim().toLowerCase()]);
    await client.query("INSERT INTO user_roles VALUES ($1, 'admin')", [u.rows[0].id]);
    await client.query("INSERT INTO credentials (user_id, password_hash) VALUES ($1, $2)", [u.rows[0].id, hash]);
    console.log("Coordenação criada:", ADMIN_USER);
  }
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
