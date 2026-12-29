import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";
import { getPool } from "./db.server";

const COOKIE = "bsc_session";
const DAYS = 7;
const derive = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password, salt, 64)).toString("hex")}`;
}
export async function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await derive(password, salt, 64), Buffer.from(hash, "hex"));
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await getPool().query(
    `INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval '${DAYS} days')`,
    [sha(token), userId],
  );
  setCookie(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: DAYS * 86400,
  });
}

export async function endSession() {
  const token = getCookie(COOKIE);
  if (token) await getPool().query("DELETE FROM sessions WHERE token_hash = $1", [sha(token)]);
  deleteCookie(COOKIE, { path: "/" });
}

export interface SessionUser {
  id: string;
  full_name: string;
  username: string;
  categories: string[];
  active: boolean;
  role: "admin" | "coach" | "guardian";
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = getCookie(COOKIE);
  if (!token) return null;
  const { rows } = await getPool().query(
    `SELECT p.id, p.full_name, p.username, p.active, r.role,
       ARRAY(SELECT cc.category FROM coach_categories cc JOIN categories c ON c.name = cc.category
             WHERE cc.coach_id = p.id ORDER BY c.sort_order DESC) AS categories
     FROM sessions s JOIN profiles p ON p.id = s.user_id JOIN user_roles r ON r.user_id = p.id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND p.active`,
    [sha(token)],
  );
  return rows[0] ?? null;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new Error("Sessão expirada. Entre novamente.");
  return user;
}
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("Acesso restrito à coordenação.");
  return user;
}
