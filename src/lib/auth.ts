import "server-only";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq, count } from "drizzle-orm";
import { z } from "./zod-pt";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { newId } from "./records";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "./session";

export const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(128, "Senha longa demais.");

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}
export async function checkPassword(pw: string, hash: string) {
  return bcrypt.compare(pw, hash);
}

let _dummy: string | null = null;
function dummyHash() {
  return (_dummy ??= bcrypt.hashSync("senha-inexistente", 12));
}

export async function hasAnyUser(): Promise<boolean> {
  const [{ n }] = await getDb().select({ n: count() }).from(users);
  return n > 0;
}

/** Cria a conta do dono. Só funciona enquanto não existir nenhuma conta. */
export async function createOwner(name: string, email: string, password: string) {
  const db = getDb();
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: count() }).from(users);
    if (n > 0) throw new Error("A conta já foi criada. Use a tela de entrada.");
    const id = newId();
    await tx.insert(users).values({ id, name, email: email.toLowerCase(), passwordHash: await hashPassword(password) });
    return id;
  });
}

export async function authenticate(email: string, password: string): Promise<string | null> {
  const [user] = await getDb().select().from(users).where(eq(users.email, email.toLowerCase()));
  // compara mesmo sem usuário para não revelar por tempo de resposta se o e-mail existe
  const ok = await checkPassword(password, user?.passwordHash ?? dummyHash());
  return user && ok ? user.id : null;
}

export async function startSession(userId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Usuário logado, ou redireciona para /entrar. */
export async function requireUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const userId = await verifySession(token);
  if (!userId) redirect("/entrar");
  const [user] = await getDb().select().from(users).where(eq(users.id, userId));
  if (!user) redirect("/entrar");
  return user;
}

/** Limite simples de tentativas de login (por e-mail, em memória). */
const attempts = new Map<string, { n: number; until: number }>();
export function loginBlocked(key: string): number {
  const a = attempts.get(key);
  if (a && a.until > Date.now()) return Math.ceil((a.until - Date.now()) / 1000);
  return 0;
}
export function registerFailure(key: string) {
  const a = attempts.get(key) ?? { n: 0, until: 0 };
  a.n += 1;
  if (a.n >= 5) {
    a.until = Date.now() + 5 * 60_000;
    a.n = 0;
  }
  attempts.set(key, a);
}
export function clearFailures(key: string) {
  attempts.delete(key);
}
