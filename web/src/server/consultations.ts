import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";

export async function listConsultations(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.consultation.findMany({ where: { patientId }, orderBy: { startedAt: "desc" } });
}

export async function startConsultation(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  const open = await db.consultation.findFirst({ where: { patientId, finishedAt: null } });
  return open ?? db.consultation.create({ data: { patientId } });
}

export async function saveConsultation(professionalId: string, id: string, notes: string, finish: boolean) {
  if (notes.length > 5000) throw new UserError("Las notas admiten 5000 caracteres.");
  const done = await db.consultation.updateMany({
    where: { id, patient: { professionalId } },
    data: { notes: notes.trim() || null, ...(finish && { finishedAt: new Date() }) },
  });
  if (!done.count) throw new NotFound();
}
