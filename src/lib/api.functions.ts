import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { QuerySpec } from "./query-spec";

const server = async () => ({
  ...(await import("@/server/db.server")),
  ...(await import("@/server/auth.server")),
});

export const runQuery = createServerFn({ method: "POST" })
  .validator((d: { spec: string }) => z.object({ spec: z.string().max(500_000) }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    const { runSpec } = await import("@/server/query.server");
    const user = await s.currentUser();
    if (!user) return { json: JSON.stringify({ data: null, error: { message: "Sessão expirada." } }) };
    try {
      const out = await s.asUser(user.id, (c) => runSpec(c, JSON.parse(data.spec) as QuerySpec));
      return { json: JSON.stringify({ ...out, error: null }) };
    } catch (e) {
      return { json: JSON.stringify({ data: null, error: { message: s.friendlyError(e) } }) };
    }
  });

export const athleteGames = createServerFn({ method: "POST" })
  .validator((d: { athleteId: string }) => z.object({ athleteId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    const user = await s.requireUser();
    const { rows } = await s.asUser(user.id, (c) => c.query("SELECT * FROM athlete_games($1)", [data.athleteId]));
    return rows as { relacao_id: string; match_date: string; adversario: string | null; competition: string | null; relacionado: boolean }[];
  });

export const getMe = createServerFn({ method: "GET" }).handler(async () => (await server()).currentUser());

const password = z.string().min(8, "A senha precisa ter ao menos 8 caracteres.").max(72);
const username = z.string().trim().toLowerCase().min(3).max(40).regex(/^[a-z0-9_.]+$/, "Usuário: use letras, números, ponto ou _.");

export const login = createServerFn({ method: "POST" })
  .validator((d: { username: string; password: string }) =>
    z.object({ username: z.string().max(60), password: z.string().max(72) }).parse(d),
  )
  .handler(async ({ data }) => {
    const s = await server();
    const { rows } = await s.getPool().query(
      `SELECT p.id, p.active, c.password_hash, coalesce(c.locked_until > now(), false) AS locked
       FROM profiles p JOIN credentials c ON c.user_id = p.id WHERE p.username = $1`,
      [data.username.trim().toLowerCase()],
    );
    const u = rows[0];
    if (u?.locked) return { error: "Muitas tentativas. Aguarde 15 minutos." };
    if (!u || !u.active || !(await s.verifyPassword(data.password, u.password_hash))) {
      if (u)
        await s.getPool().query(
          `UPDATE credentials SET
             failed_attempts = CASE WHEN failed_attempts >= 4 THEN 0 ELSE failed_attempts + 1 END,
             locked_until = CASE WHEN failed_attempts >= 4 THEN now() + interval '15 minutes' END
           WHERE user_id = $1`,
          [u.id],
        );
      return { error: "Usuário ou senha inválidos." };
    }
    await s.getPool().query("UPDATE credentials SET failed_attempts = 0, locked_until = NULL WHERE user_id = $1", [u.id]);
    await s.startSession(u.id);
    return { error: null };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  await (await server()).endSession();
});

export const changeMyPassword = createServerFn({ method: "POST" })
  .validator((d: { current: string; next: string }) => z.object({ current: z.string().max(72), next: password }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    const me = await s.requireUser();
    const { rows } = await s.getPool().query("SELECT password_hash FROM credentials WHERE user_id = $1", [me.id]);
    if (!(await s.verifyPassword(data.current, rows[0].password_hash))) throw new Error("Senha atual incorreta.");
    await s.getPool().query("UPDATE credentials SET password_hash = $1 WHERE user_id = $2", [await s.hashPassword(data.next), me.id]);
    await s.getPool().query("DELETE FROM sessions WHERE user_id = $1", [me.id]);
    await s.startSession(me.id);
  });

const userFields = {
  fullName: z.string().trim().min(2).max(120),
  categories: z.array(z.string()).max(50),
  athleteIds: z.array(z.string().uuid()).max(20),
};

export const createUser = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z
      .object({ ...userFields, username, password, role: z.enum(["admin", "coach", "guardian"]) })
      .refine((v) => v.role !== "coach" || v.categories.length > 0, { message: "Escolha ao menos uma categoria." })
      .refine((v) => v.role !== "guardian" || v.athleteIds.length > 0, { message: "Vincule ao menos um atleta." })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const s = await server();
    await s.requireAdmin();
    const hash = await s.hashPassword(data.password);
    try {
      await s.transaction(async (c) => {
        const u = await c.query("INSERT INTO profiles (full_name, username) VALUES ($1,$2) RETURNING id", [
          data.fullName, data.username,
        ]);
        const id = u.rows[0].id;
        await c.query("INSERT INTO user_roles VALUES ($1,$2)", [id, data.role]);
        await c.query("INSERT INTO credentials (user_id, password_hash) VALUES ($1,$2)", [id, hash]);
        if (data.role === "coach")
          for (const cat of data.categories) await c.query("INSERT INTO coach_categories VALUES ($1,$2)", [id, cat]);
        if (data.role === "guardian")
          for (const a of data.athleteIds) await c.query("INSERT INTO guardian_athletes VALUES ($1,$2)", [id, a]);
      });
    } catch (e) {
      throw new Error(s.friendlyError(e));
    }
  });

export const updateUser = createServerFn({ method: "POST" })
  .validator((d: unknown) => z.object({ ...userFields, userId: z.string().uuid(), active: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    const me = await s.requireAdmin();
    if (me.id === data.userId && !data.active) throw new Error("Você não pode desativar a si mesmo.");
    await s.transaction(async (c) => {
      const r = await c.query("SELECT role FROM user_roles WHERE user_id = $1", [data.userId]);
      const role = r.rows[0]?.role;
      if (role === "coach" && !data.categories.length) throw new Error("Escolha ao menos uma categoria.");
      await c.query("UPDATE profiles SET full_name=$1, active=$2 WHERE id=$3", [data.fullName, data.active, data.userId]);
      if (role === "coach") {
        await c.query("DELETE FROM coach_categories WHERE coach_id = $1", [data.userId]);
        for (const cat of data.categories) await c.query("INSERT INTO coach_categories VALUES ($1,$2)", [data.userId, cat]);
      }
      if (role === "guardian") {
        await c.query("DELETE FROM guardian_athletes WHERE guardian_id = $1", [data.userId]);
        for (const a of data.athleteIds) await c.query("INSERT INTO guardian_athletes VALUES ($1,$2)", [data.userId, a]);
      }
      if (!data.active) await c.query("DELETE FROM sessions WHERE user_id = $1", [data.userId]);
    });
  });

export const setUserPassword = createServerFn({ method: "POST" })
  .validator((d: unknown) => z.object({ userId: z.string().uuid(), password }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    await s.requireAdmin();
    await s.getPool().query("UPDATE credentials SET password_hash=$1, failed_attempts=0, locked_until=NULL WHERE user_id=$2", [
      await s.hashPassword(data.password), data.userId,
    ]);
    await s.getPool().query("DELETE FROM sessions WHERE user_id = $1", [data.userId]);
  });

export const deleteUser = createServerFn({ method: "POST" })
  .validator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const s = await server();
    const me = await s.requireAdmin();
    if (me.id === data.userId) throw new Error("Você não pode excluir a si mesmo.");
    await s.getPool().query("DELETE FROM profiles WHERE id = $1", [data.userId]);
  });

export const uploadImage = createServerFn({ method: "POST" })
  .validator((d: { type: string; base64: string }) =>
    z.object({ type: z.enum(["image/png", "image/jpeg", "image/webp"]), base64: z.string().max(2_800_000, "Imagem maior que 2 MB.") }).parse(d),
  )
  .handler(async ({ data }) => {
    const s = await server();
    await s.requireAdmin();
    const { rows } = await s.getPool().query("INSERT INTO assets (content_type, data) VALUES ($1,$2) RETURNING id", [
      data.type, Buffer.from(data.base64, "base64"),
    ]);
    return { url: `/api/assets/${rows[0].id}` };
  });
