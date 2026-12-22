import { CLINICAL_FIELDS, FIELD_MAX, type ClinicalKey, type ClinicalValues } from "@/lib/clinical";
import { today } from "@/lib/dates";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { hashToken, newToken } from "./password";
import { getPatient } from "./patients";

const FORM_DAYS = 14;

function clean(values: Record<string, unknown>, keys: readonly ClinicalKey[]) {
  const out: ClinicalValues = {};
  for (const key of keys) {
    const text = String(values[key] ?? "").trim();
    if (text.length > FIELD_MAX) throw new UserError(`Cada respuesta admite ${FIELD_MAX} caracteres.`);
    out[key] = text || null;
  }
  return out;
}

export async function getRecord(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.clinicalRecord.findUnique({ where: { patientId } });
}

export async function saveRecord(professionalId: string, patientId: string, values: Record<string, unknown>) {
  await getPatient(professionalId, patientId);
  const data = { ...clean(values, CLINICAL_FIELDS.map((f) => f.key)), filledBy: "PROFESSIONAL" as const };
  await db.clinicalRecord.upsert({ where: { patientId }, create: { patientId, ...data }, update: data });
}

export async function addObservation(professionalId: string, patientId: string, observedOn: string, body: string) {
  await getPatient(professionalId, patientId);
  if (observedOn > today()) throw new UserError("La fecha no puede ser futura.");
  const text = body.trim();
  if (!text || text.length > FIELD_MAX) throw new UserError("Escribe la observación (hasta 2000 caracteres).");
  await db.observation.create({ data: { patientId, observedOn, body: text } });
}

export async function listObservations(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.observation.findMany({ where: { patientId }, orderBy: [{ observedOn: "desc" }, { createdAt: "desc" }] });
}

export async function deleteObservation(professionalId: string, id: string) {
  const gone = await db.observation.deleteMany({ where: { id, patient: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

export async function createForm(professionalId: string, patientId: string, origin: string) {
  await getPatient(professionalId, patientId);
  const pro = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const hidden = pro.hiddenFormFields as string[];
  const fields = CLINICAL_FIELDS.filter((f) => f.patient && !hidden.includes(f.key)).map((f) => f.key);
  const token = newToken();
  await db.$transaction([
    // Solo un enlace pendiente por paciente.
    db.assessmentForm.deleteMany({ where: { patientId, completedAt: null } }),
    db.assessmentForm.create({ data: { patientId, tokenHash: hashToken(token), fields, expiresAt: new Date(Date.now() + FORM_DAYS * 864e5) } }),
  ]);
  return `${origin}/formulario/${token}`;
}

export async function listForms(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.assessmentForm.findMany({ where: { patientId }, orderBy: { createdAt: "desc" } });
}

// Sin sesión: el enlace es la única credencial.
export async function findForm(token: string) {
  const form = await db.assessmentForm.findUnique({ where: { tokenHash: hashToken(token) }, include: { patient: true } });
  if (!form || form.completedAt || form.expiresAt < new Date() || form.patient.archivedAt) return null;
  return { id: form.id, patientId: form.patientId, patientName: form.patient.name, fields: form.fields as ClinicalKey[] };
}

export async function submitForm(token: string, values: Record<string, unknown>) {
  const form = await findForm(token);
  if (!form) throw new UserError("Este formulario ya no admite respuestas.");
  const answers = clean(values, form.fields);
  if (!Object.values(answers).some(Boolean)) throw new UserError("Responde al menos una pregunta.");
  await db.$transaction(async (tx) => {
    const done = await tx.assessmentForm.updateMany({ where: { id: form.id, completedAt: null }, data: { completedAt: new Date(), answers } });
    if (done.count !== 1) throw new UserError("Este formulario ya se ha enviado.");
    const record = await tx.clinicalRecord.findUnique({ where: { patientId: form.patientId } });
    // Solo rellena huecos: lo que escribió el profesional no se pisa.
    const filled = Object.fromEntries(Object.entries(answers).filter(([k, v]) => v && !record?.[k as ClinicalKey]));
    if (!record) await tx.clinicalRecord.create({ data: { patientId: form.patientId, ...filled, filledBy: "PATIENT" } });
    else if (Object.keys(filled).length) await tx.clinicalRecord.update({ where: { patientId: form.patientId }, data: filled });
  });
}
