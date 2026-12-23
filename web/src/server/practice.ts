// Gestión de la consulta: etiquetas, importación, estadísticas, seguimiento global, cobros y secretaría.
import { randomBytes } from "node:crypto";
import { addDays, isDay, today } from "@/lib/dates";
import { ageOn } from "@/lib/nutrition/equations";
import { normalize } from "@/lib/text";
import { audit } from "./audit";
import { db } from "./db";
import { monthDays } from "./diary";
import { NotFound, UserError } from "./errors";
import { parseCsv } from "./food-import";
import { hashPassword } from "./password";
import { createPatient, getPatient } from "./patients";

// ---------- Etiquetas ----------

export const listTags = (professionalId: string) => db.tag.findMany({ where: { professionalId }, orderBy: { name: "asc" }, include: { _count: { select: { patients: true } } } });

export async function createTag(professionalId: string, name: string) {
  const clean = name.trim();
  if (!clean || clean.length > 30) throw new UserError("Pon un nombre de hasta 30 caracteres.");
  if (await db.tag.findFirst({ where: { professionalId, name: clean } })) throw new UserError("Ya existe esa etiqueta.");
  await db.tag.create({ data: { professionalId, name: clean } });
}

export async function deleteTag(professionalId: string, id: string) {
  const gone = await db.tag.deleteMany({ where: { id, professionalId } });
  if (!gone.count) throw new NotFound();
}

export async function setPatientTags(professionalId: string, patientId: string, tagIds: string[]) {
  await getPatient(professionalId, patientId);
  const own = await db.tag.findMany({ where: { professionalId, id: { in: tagIds } }, select: { id: true } });
  await db.$transaction([
    db.patientTag.deleteMany({ where: { patientId } }),
    ...own.map((t) => db.patientTag.create({ data: { patientId, tagId: t.id } })),
  ]);
}

export type PatientFilter = { q?: string; tagId?: string; access?: "con" | "sin"; active?: boolean };

// Activo este mes: se le ha tocado ficha, medidas, pautas, plan o cita.
export function filterPatients(professionalId: string, { q = "", tagId, access, active }: PatientFilter, now = new Date()) {
  const since = new Date(now.getFullYear(), now.getMonth(), 1);
  const recent = { some: { createdAt: { gte: since } } };
  return db.patient.findMany({
    where: {
      professionalId,
      archivedAt: null,
      searchName: { contains: normalize(q) },
      ...(tagId && { tags: { some: { tagId } } }),
      ...(access && { userId: access === "con" ? { not: null } : null }),
      ...(active && { OR: [{ updatedAt: { gte: since } }, { measurements: recent }, { consultations: { some: { startedAt: { gte: since } } } }, { appointments: { some: { startAt: { gte: since } } } }] }),
    },
    include: { tags: { include: { tag: true } } },
    orderBy: { searchName: "asc" },
  });
}

// ---------- Importación y estadísticas ----------

// Columnas: nombre, sexo (mujer/hombre), nacimiento; opcionales pais, correo, telefono.
export async function importPatients(professionalId: string, text: string) {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new UserError("El archivo está vacío.");
  const keys = head.map(normalize);
  const at = (name: string) => keys.indexOf(name);
  if (at("nombre") < 0 || at("sexo") < 0 || at("nacimiento") < 0) throw new UserError("Faltan las columnas «nombre», «sexo» y «nacimiento».");
  const existing = new Set((await db.patient.findMany({ where: { professionalId } })).map((p) => `${p.searchName}|${p.birthDate}`));
  const errors: string[] = [];
  let added = 0, skipped = 0;
  for (const [i, row] of rows.entries()) {
    const get = (k: string) => (at(k) < 0 ? "" : (row[at(k)] ?? "").trim());
    const name = get("nombre");
    const sex = { mujer: "FEMALE", m: "FEMALE", f: "FEMALE", hombre: "MALE", h: "MALE" }[normalize(get("sexo"))] as "FEMALE" | "MALE" | undefined;
    const es = get("nacimiento").match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    const birthDate = es ? `${es[3]}-${es[2]!.padStart(2, "0")}-${es[1]!.padStart(2, "0")}` : get("nacimiento");
    const email = get("correo").toLowerCase();
    if (name.length < 2 || !sex || !isDay(birthDate) || birthDate > today() || birthDate < "1900-01-01" || (email && !/^\S+@\S+\.\S+$/.test(email))) {
      errors.push(`Fila ${i + 2}`);
      continue;
    }
    const key = `${normalize(name)}|${birthDate}`;
    if (existing.has(key)) { skipped++; continue; }
    existing.add(key);
    const patient = await createPatient(professionalId, { name, sex, birthDate, country: get("pais") || "España", email });
    if (get("telefono")) await db.patient.update({ where: { id: patient.id }, data: { phone: get("telefono").slice(0, 30) } });
    added++;
  }
  return { added, skipped, errors };
}

export async function statistics(professionalId: string) {
  const patients = await db.patient.findMany({ where: { professionalId, archivedAt: null } });
  const bands = [["Menos de 18", 0, 17], ["18 a 30", 18, 30], ["31 a 45", 31, 45], ["46 a 60", 46, 60], ["Más de 60", 61, 200]] as const;
  const now = today();
  const byAge = bands.map(([label, min, max]) => {
    const in_ = patients.filter((p) => { const a = ageOn(p.birthDate, now); return a >= min && a <= max; });
    return { label, women: in_.filter((p) => p.sex === "FEMALE").length, men: in_.filter((p) => p.sex === "MALE").length };
  });
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(Number(now.slice(0, 4)), Number(now.slice(5, 7)) - 6 + i, 1)).toISOString().slice(0, 7);
    return { month: d, added: patients.filter((p) => p.createdAt.toISOString().startsWith(d)).length };
  });
  const year = new Date(`${now.slice(0, 4)}-01-01T00:00:00Z`);
  const visits = await db.appointment.groupBy({ by: ["status"], where: { professionalId, startAt: { gte: year } }, _count: true });
  const birthdays = patients
    .map((p) => ({ id: p.id, name: p.name, next: `${p.birthDate.slice(5) >= now.slice(5) ? now.slice(0, 4) : Number(now.slice(0, 4)) + 1}-${p.birthDate.slice(5)}` }))
    .filter((b) => b.next <= addDays(now, 30))
    .sort((a, b) => a.next.localeCompare(b.next));
  return { total: patients.length, byAge, months, visits: visits.map((v) => ({ status: v.status, count: v._count })), birthdays };
}

// ---------- Seguimiento de todos ----------

export async function followUpAll(professionalId: string, tagId?: string) {
  const patients = await filterPatients(professionalId, { tagId, access: "con" });
  const now = today();
  const week = Array.from({ length: 7 }, (_, i) => addDays(now, i - 6));
  return Promise.all(patients.map(async (p) => {
    const months = [...new Set(week.map((d) => d.slice(0, 7)))];
    const colors = new Map((await Promise.all(months.map((m) => monthDays(p.id, m)))).flatMap((m) => [...m]));
    const last = await db.diaryMeal.findFirst({ where: { patientId: p.id }, orderBy: [{ eatenOn: "desc" }] });
    return { id: p.id, name: p.name, lastDay: last?.eatenOn ?? null, week: week.map((day) => ({ day, state: colors.get(day) ?? ("none" as const) })) };
  }));
}

// ---------- Registro de actividad ----------

export async function activity(professionalId: string) {
  const rows = await db.auditLog.findMany({ where: { professionalId }, orderBy: { createdAt: "desc" }, take: 100 });
  const names = new Map((await db.patient.findMany({ where: { professionalId }, select: { id: true, name: true } })).map((p) => [p.id, p.name]));
  const secretaries = new Map((await db.secretary.findMany({ where: { professionalId } })).map((s) => [s.userId, s.name]));
  return rows.map((r) => ({
    id: r.id, at: r.createdAt, action: r.action,
    who: (r.actorUserId && secretaries.get(r.actorUserId)) || null,
    target: r.entity === "Patient" ? (names.get(r.entityId) ?? "paciente borrado") : null,
  }));
}

// ---------- Cobros (registro; no mueve dinero) ----------

export async function addPayment(professionalId: string, patientId: string, input: { concept: string; amountCents: number; method?: string; paid: boolean }) {
  await getPatient(professionalId, patientId);
  const concept = input.concept.trim();
  if (!concept || concept.length > 120) throw new UserError("Escribe el concepto.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 10_000_000) throw new UserError("Revisa el importe.");
  await db.payment.create({ data: { professionalId, patientId, concept, amountCents: input.amountCents, method: input.method?.trim().slice(0, 30) || null, paidAt: input.paid ? new Date() : null } });
}

export const listPayments = (professionalId: string) => db.payment.findMany({ where: { professionalId }, include: { patient: true }, orderBy: { createdAt: "desc" }, take: 200 });

export async function settlePayment(professionalId: string, id: string, state: "paid" | "cancelled" | "pending") {
  const done = await db.payment.updateMany({ where: { id, professionalId }, data: { paidAt: state === "paid" ? new Date() : null, cancelledAt: state === "cancelled" ? new Date() : null } });
  if (!done.count) throw new NotFound();
}

export function totals(payments: { amountCents: number; paidAt: Date | null; cancelledAt: Date | null }[]) {
  const sum = (list: typeof payments) => list.reduce((t, p) => t + p.amountCents, 0);
  return { paid: sum(payments.filter((p) => p.paidAt && !p.cancelledAt)), pending: sum(payments.filter((p) => !p.paidAt && !p.cancelledAt)) };
}

// ---------- Accesos con contraseña temporal ----------

const temporary = () => randomBytes(9).toString("base64url");

export async function createPatientAccess(professionalId: string, patientId: string) {
  const p = await getPatient(professionalId, patientId);
  if (p.userId) throw new UserError("Este paciente ya tiene acceso.");
  if (!p.email) throw new UserError("Añade un correo al paciente para darle acceso.");
  if (await db.user.findUnique({ where: { email: p.email } })) throw new UserError("Ese correo ya tiene una cuenta.");
  const password = temporary();
  const user = await db.user.create({ data: { email: p.email, passwordHash: await hashPassword(password), role: "PATIENT" } });
  await db.patient.update({ where: { id: patientId }, data: { userId: user.id } });
  await db.accessToken.deleteMany({ where: { patientId, usedAt: null } });
  await audit(professionalId, "access", "Patient", patientId);
  return password;
}

export const listSecretaries = (professionalId: string) => db.secretary.findMany({ where: { professionalId }, include: { user: { select: { email: true } } } });

export async function createSecretary(professionalId: string, name: string, email: string) {
  const clean = name.trim(), address = email.trim().toLowerCase();
  if (clean.length < 2) throw new UserError("Escribe el nombre.");
  if (await db.user.findUnique({ where: { email: address } })) throw new UserError("Ese correo ya tiene una cuenta.");
  const password = temporary();
  const user = await db.user.create({ data: { email: address, passwordHash: await hashPassword(password), role: "SECRETARY" } });
  await db.secretary.create({ data: { professionalId, userId: user.id, name: clean } });
  await audit(professionalId, "secretary", "Professional", professionalId);
  return password;
}

export async function removeSecretary(professionalId: string, id: string) {
  const row = await db.secretary.findFirst({ where: { id, professionalId } });
  if (!row) throw new NotFound();
  await db.user.delete({ where: { id: row.userId } });
}
