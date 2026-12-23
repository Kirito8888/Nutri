import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { hashToken, newToken } from "./password";

const COOKIE = "racio_session";
const DAYS = 14;

export async function createSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { userId, tokenHash: hashToken(token), expiresAt } });
  // secure: false porque en local se sirve por HTTP. Activarlo al publicar con HTTPS.
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  jar.delete(COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: { include: { professional: true, patient: true, secretary: { include: { professional: true } } } } },
  });
  return s && s.expiresAt > new Date() ? s.user : null;
}

export async function requireProfessional() {
  const user = await currentUser();
  if (!user?.professional) redirect("/entrar");
  return user.professional;
}

export async function requirePatient() {
  const user = await currentUser();
  if (!user?.patient || user.patient.archivedAt) redirect("/entrar");
  return { ...user.patient, userId: user.id };
}

// La secretaría trabaja en nombre del profesional, solo en sus pantallas (agenda y altas).
export async function requireSecretary() {
  const user = await currentUser();
  if (!user?.secretary) redirect("/entrar");
  return { ...user.secretary.professional, secretaryName: user.secretary.name, userId: user.id };
}
