import { db } from "./db";

// Deja un correo en la bandeja local. La clave evita repetir el mismo aviso.
export async function mail(dedupeKey: string, toEmail: string | null | undefined, subject: string, body: string) {
  if (!toEmail) return false;
  if (await db.emailOutbox.findUnique({ where: { dedupeKey } })) return false;
  await db.emailOutbox.upsert({ where: { dedupeKey }, update: {}, create: { dedupeKey, toEmail, subject, body } });
  return true;
}
