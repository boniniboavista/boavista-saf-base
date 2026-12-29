// Testa as permissões direto no banco. Use um banco de TESTE: tudo é desfeito no final (ROLLBACK).
// Uso: DATABASE_URL=... node db/test-permissions.mjs
import pg from "pg";

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
await c.query("BEGIN");
const one = async (sql, p) => (await c.query(sql, p)).rows[0];
let failures = 0;
const check = (name, ok) => { console.log(ok ? "ok   " : "FALHA", name); if (!ok) failures++; };

const user = async (name, role, ...categories) => {
  const { id } = await one("INSERT INTO profiles (full_name, username) VALUES ($1,$1) RETURNING id", [name]);
  await c.query("INSERT INTO user_roles VALUES ($1,$2)", [id, role]);
  for (const cat of categories) await c.query("INSERT INTO coach_categories VALUES ($1,$2)", [id, cat]);
  return id;
};
const coach9 = await user("t_coach9", "coach", "Sub 9");
const coach8 = await user("t_coach8", "coach", "Sub 8");
const dad = await user("t_dad", "guardian");
const multi = await user("t_multi", "coach", "Sub 9", "Sub 8");
const athlete = async (n, cat) => (await one("INSERT INTO athletes (full_name, category) VALUES ($1,$2) RETURNING id", [n, cat])).id;
const kid = await athlete("t_filho", "Sub 9");
const other = await athlete("t_outro", "Sub 9");
const sub8 = await athlete("t_sub8", "Sub 8");
await c.query("INSERT INTO guardian_athletes VALUES ($1,$2)", [dad, kid]);
const game = (await one("INSERT INTO relacoes (category, match_date, adversario) VALUES ('Sub 9', current_date - 1, 'X') RETURNING id")).id;
await c.query("INSERT INTO relacao_atletas (relacao_id, athlete_id, nome) VALUES ($1,$2,'a'),($1,$3,'b')", [game, kid, other]);
const crit = (await one("SELECT id FROM criteria LIMIT 1")).id;

async function as(id, sql, p) {
  await c.query("SAVEPOINT s");
  await c.query("SELECT set_config('app.user_id', $1, true)", [id]);
  await c.query("SET LOCAL ROLE app_user");
  try {
    const r = await c.query(sql, p);
    await c.query("RESET ROLE; RELEASE SAVEPOINT s");
    return r;
  } catch (e) {
    await c.query("ROLLBACK TO SAVEPOINT s; RESET ROLE");
    return { error: e.code, rows: [], rowCount: 0 };
  }
}
const evalSql = "INSERT INTO evaluations (relacao_id, athlete_id, criterion_id, score) VALUES ($1,$2,$3,8)";
const msgSql = "INSERT INTO messages (title, body, category, athlete_id) VALUES ($1,'c',$2,$3)";

check("professor vê só a própria categoria", (await as(coach9, "SELECT * FROM athletes WHERE full_name LIKE 't\\_%'")).rowCount === 2);
check("professor de outra categoria não vê o jogo", (await as(coach8, "SELECT * FROM relacoes")).rowCount === 0);
check("professor não cadastra atleta", (await as(coach9, "INSERT INTO athletes (full_name, category) VALUES ('z','Sub 9')")).error === "42501");
check("professor avalia atleta do seu jogo", !(await as(coach9, evalSql, [game, kid, crit])).error);
check("professor de outra categoria não avalia", (await as(coach8, evalSql, [game, other, crit])).error === "42501");
await as(coach9, evalSql, [game, other, crit]);
check("professor envia recado à turma", !(await as(coach9, msgSql, ["turma9", "Sub 9", null])).error);
check("professor envia recado individual", !(await as(coach9, msgSql, ["indiv_filho", null, kid])).error);
await as(coach9, msgSql, ["indiv_outro", null, other]);
await as(coach8, msgSql, ["turma8", "Sub 8", null]);
check("professor não envia para outra categoria", (await as(coach9, msgSql, ["x", "Sub 8", null])).error === "42501");
check("professor não envia individual de outra categoria", (await as(coach9, msgSql, ["x", "Sub 9", sub8])).error === "42501");
check("professor não envia recado geral", (await as(coach9, msgSql, ["x", null, null])).error === "42501");

check("responsável vê só o filho", (await as(dad, "SELECT * FROM athletes")).rows.map((r) => r.full_name).join() === "t_filho");
check("responsável vê só as notas do filho", (await as(dad, "SELECT DISTINCT athlete_id FROM evaluations")).rows.map((r) => r.athlete_id).join() === kid);
check("professor com duas categorias vê as duas", (await as(multi, "SELECT * FROM athletes WHERE full_name LIKE 't\\_%'")).rowCount === 3);
check("professor com duas categorias envia para ambas", !(await as(multi, msgSql, ["multi8", "Sub 8", null])).error && !(await as(multi, msgSql, ["multi6", "Sub 7", null])).rowCount);
check("professor não se aloca em categoria", (await as(coach9, "INSERT INTO coach_categories VALUES ($1,'Sub 8')", [coach9])).error === "42501");
await c.query("DELETE FROM messages WHERE title LIKE 'multi%'");
const titles = (await as(dad, "SELECT title FROM messages ORDER BY title")).rows.map((r) => r.title).join();
check("responsável vê só os recados que são dele: " + titles, titles === "indiv_filho,turma9");
check("responsável não lê relações", (await as(dad, "SELECT * FROM relacoes")).rowCount === 0);
check("responsável vê estatística do filho", (await as(dad, "SELECT * FROM athlete_games($1)", [kid])).rows[0]?.relacionado === true);
check("responsável não vê estatística de outro", (await as(dad, "SELECT * FROM athlete_games($1)", [other])).rowCount === 0);
check("responsável não envia recado", (await as(dad, msgSql, ["x", "Sub 9", null])).error === "42501");
check("responsável não altera o QTS", (await as(dad, "INSERT INTO weeks (week_start) VALUES ('2001-01-01')")).error === "42501");
check("responsável não se promove", (await as(dad, "UPDATE user_roles SET role='admin' WHERE user_id=$1", [dad])).rowCount === 0);
check("senhas inacessíveis", (await as(dad, "SELECT * FROM credentials")).error === "42501");
check("professor lê o QTS", !(await as(coach9, "SELECT * FROM categories")).error);
await c.query("UPDATE profiles SET active = false WHERE id = $1", [dad]);
check("usuário desativado não vê nada", (await as(dad, "SELECT * FROM athletes")).rowCount === 0);

await c.query("ROLLBACK");
await c.end();
console.log(failures ? `${failures} falha(s)` : "Todas as permissões conferidas.");
process.exit(failures ? 1 : 0);
