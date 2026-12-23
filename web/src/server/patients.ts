// Toda función recibe quién pregunta y filtra por ello.
import { normalize } from "@/lib/text";
import { addDays, today } from "@/lib/dates";
import { pregnancy } from "@/lib/nutrition/equations";
import { cancelAppointment } from "./agenda";
import { audit } from "./audit";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { removeFile } from "./files";
import { mail } from "./notify";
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

export const listArchived = (professionalId: string) =>
  db.patient.findMany({ where: { professionalId, archivedAt: { not: null } }, orderBy: { searchName: "asc" } });

export async function updatePatient(professionalId: string, patientId: string, input: { name: string; sex: "FEMALE" | "MALE"; birthDate: string; country: string; email?: string; phone?: string }) {
  const p = await getPatient(professionalId, patientId);
  if (input.birthDate > today() || input.birthDate < "1900-01-01") throw new UserError("Revisa la fecha de nacimiento.");
  const email = input.email?.trim().toLowerCase() || null;
  if (p.userId && !email) throw new UserError("Tiene acceso a la app: necesita un correo para entrar.");
  if (p.userId && email !== p.email) {
    if (await db.user.findUnique({ where: { email: email! } })) throw new UserError("Ese correo ya tiene una cuenta.");
    await db.user.update({ where: { id: p.userId }, data: { email: email! } });
  }
  // Una invitación enviada al correo anterior deja de valer.
  if (email !== p.email) await db.accessToken.deleteMany({ where: { patientId, usedAt: null } });
  await db.patient.update({
    where: { id: patientId },
    data: { name: input.name.trim(), searchName: normalize(input.name), sex: input.sex, birthDate: input.birthDate, country: input.country.trim(), email, phone: input.phone?.trim() || null },
  });
}

export const PERMISSIONS = {
  canLogDiary: "Apuntar comidas en el diario",
  canLogWeight: "Apuntar su peso",
  canMessage: "Escribirte mensajes",
  canConfirmVisits: "Confirmar o anular citas",
  canSeeNutrition: "Ver calorías y macronutrientes",
} as const;

export async function setPermissions(professionalId: string, patientId: string, allowed: string[]) {
  await getPatient(professionalId, patientId);
  await db.patient.update({ where: { id: patientId }, data: Object.fromEntries(Object.keys(PERMISSIONS).map((k) => [k, allowed.includes(k)])) });
  await audit(professionalId, "permissions", "Patient", patientId);
}

// Archivar quita el acceso y anula las citas pendientes; los datos se conservan.
export async function archivePatient(professionalId: string, patientId: string) {
  const p = await getPatient(professionalId, patientId);
  const pending = await db.appointment.findMany({ where: { patientId, startAt: { gt: new Date() }, status: { in: ["REQUESTED", "UNCONFIRMED", "CONFIRMED"] } } });
  for (const a of pending) await cancelAppointment(professionalId, a.id);
  await db.patient.update({ where: { id: patientId }, data: { archivedAt: new Date() } });
  await db.accessToken.deleteMany({ where: { OR: [{ patientId }, ...(p.userId ? [{ userId: p.userId }] : [])], usedAt: null } });
  if (p.userId) await db.session.deleteMany({ where: { userId: p.userId } });
  await audit(professionalId, "archive", "Patient", patientId);
}

export async function restorePatient(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  await db.patient.update({ where: { id: patientId }, data: { archivedAt: null } });
  await audit(professionalId, "restore", "Patient", patientId);
}

// Borra para siempre la ficha, sus archivos, su cuenta y los avisos a su correo.
export async function deletePatient(professionalId: string, patientId: string, typedName: string) {
  const p = await getPatient(professionalId, patientId);
  if (normalize(typedName) !== p.searchName) throw new UserError("Escribe el nombre completo tal como aparece en la ficha.");
  const files = await db.storedFile.findMany({ where: { patientId }, select: { id: true } });
  for (const f of files) await removeFile(f.id);
  await db.emailOutbox.deleteMany({ where: { OR: [{ dedupeKey: { contains: patientId } }, ...(p.email ? [{ toEmail: p.email }] : [])] } });
  await db.patient.delete({ where: { id: patientId } });
  if (p.userId) await db.user.deleteMany({ where: { id: p.userId, role: "PATIENT" } });
  await audit(professionalId, "delete", "Patient", patientId);
}

export async function emailPlan(professionalId: string, patientId: string, origin: string) {
  const p = await getPatient(professionalId, patientId);
  if (!p.userId || !p.email || p.archivedAt) throw new UserError("Primero tiene que tener acceso a la app.");
  if (!(await db.planPublication.findFirst({ where: { patientId, effectiveFrom: { lte: new Date() } } }))) throw new UserError("Todavía no has publicado ningún plan.");
  const minute = new Date().toISOString().slice(0, 16);
  await mail(`plan:${patientId}:${minute}`, p.email, "Tu plan de alimentación", `Hola, ${p.name}. Ya puedes ver tu plan aquí: ${origin}/mi/plan`);
}

// Fecha de la última regla, para saber la semana de embarazo. Vacía: no está embarazada.
export async function setLastPeriod(professionalId: string, patientId: string, day: string | null) {
  const patient = await getPatient(professionalId, patientId);
  if (day && patient.sex !== "FEMALE") throw new UserError("Solo se aplica a fichas con sexo femenino para el cálculo.");
  if (day && (!pregnancy(day, today()) || day > today())) throw new UserError("La fecha no corresponde a un embarazo en curso.");
  await db.patient.update({ where: { id: patientId }, data: { lastPeriodOn: day } });
}

// Fecha del parto mientras da el pecho (hasta un año). Vacía: no está en lactancia.
export async function setLactation(professionalId: string, patientId: string, day: string | null) {
  const patient = await getPatient(professionalId, patientId);
  if (day && patient.sex !== "FEMALE") throw new UserError("Solo se aplica a fichas con sexo femenino para el cálculo.");
  if (day && (day > today() || day < addDays(today(), -365))) throw new UserError("La fecha del parto debe ser del último año.");
  await db.patient.update({ where: { id: patientId }, data: { lactationSince: day } });
}
