// Toda función recibe quién pregunta y filtra por ello.
import { normalize } from "@/lib/text";
import { today } from "@/lib/dates";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { hashToken, newToken } from "./password";

export async function getPatient(professionalId: string, patientId: string) {
  const patient = await db.patient.findFirst({ where: { id: patientId, professionalId } });
  if (!patient) throw new NotFound();
  return patient;
}

export function listPatients(professionalId: string, q = "") {
  return db.patient.findMany({
    where: { professionalId, archivedAt: null, searchName: { contains: normalize(q) } },
    orderBy: { searchName: "asc" },
  });
}

export function createPatient(professionalId: string, input: { name: string; sex: "FEMALE" | "MALE"; birthDate: string; country: string; email?: string }) {
  if (input.birthDate > today() || input.birthDate < "1900-01-01") throw new UserError("Revisa la fecha de nacimiento.");
  return db.patient.create({
    data: {
      professionalId,
      name: input.name.trim(),
      searchName: normalize(input.name),
      sex: input.sex,
      birthDate: input.birthDate,
      country: input.country,
      email: input.email?.trim().toLowerCase() || null,
    },
  });
}

export async function invitePatient(professionalId: string, patientId: string, origin: string) {
  const p = await getPatient(professionalId, patientId);
  if (p.userId) throw new UserError("Este paciente ya tiene acceso.");
  if (!p.email) throw new UserError("Añade un correo al paciente para poder invitarle.");
  if (await db.user.findUnique({ where: { email: p.email } })) throw new UserError("Ese correo ya tiene una cuenta.");
  const token = newToken();
  const url = `${origin}/invitacion/${token}`;
  await db.$transaction([
    db.accessToken.deleteMany({ where: { patientId, usedAt: null } }),
    db.accessToken.create({ data: { kind: "PATIENT_INVITE", tokenHash: hashToken(token), patientId, expiresAt: new Date(Date.now() + 48 * 36e5) } }),
    db.emailOutbox.create({
      data: {
        dedupeKey: `invite:${hashToken(token)}`,
        toEmail: p.email,
        subject: "Tu acceso al plan de alimentación",
        body: `Hola, ${p.name}. Crea tu contraseña aquí (el enlace dura 48 horas): ${url}`,
      },
    }),
  ]);
  return url;
}
