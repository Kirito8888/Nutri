// Peso y objetivos, desde el lado del paciente.
import { addDays, today } from "@/lib/dates";
import { db } from "./db";
import { minimumFor } from "./measurements";
import { NotFound, UserError } from "./errors";

type Patient = { id: string; canLogWeight: boolean };

export async function myProgress(patientId: string) {
  const [measurements, goals] = await Promise.all([
    db.measurement.findMany({ where: { patientId }, include: { type: true }, orderBy: [{ measuredOn: "asc" }, { createdAt: "asc" }] }),
    db.goal.findMany({ where: { patientId }, include: { type: true }, orderBy: [{ completedAt: "asc" }, { createdAt: "desc" }] }),
  ]);
  const series = new Map<string, typeof measurements>();
  for (const m of measurements) series.set(m.typeCode, [...(series.get(m.typeCode) ?? []), m]);
  return { series: [...series.values()].sort((a, b) => a[0]!.type.sortOrder - b[0]!.type.sortOrder), goals };
}

export async function logWeight(patient: Patient, value: number, day: string) {
  if (!patient.canLogWeight) throw new UserError("Tu nutricionista no ha activado el registro de peso.");
  if (day > today() || day < addDays(today(), -365)) throw new UserError("La fecha debe ser de este último año y no futura.");
  const type = await db.measurementType.findUniqueOrThrow({ where: { code: "weight" } });
  const { birthDate } = await db.patient.findUniqueOrThrow({ where: { id: patient.id } });
  const min = minimumFor("weight", type.minValue, birthDate);
  if ((min !== null && value < min) || (type.maxValue !== null && value > type.maxValue)) {
    throw new UserError(`El peso debe estar entre ${min} y ${type.maxValue} ${type.unit}.`);
  }
  // Un peso propio por día: repetir lo corrige.
  const mine = await db.measurement.findFirst({ where: { patientId: patient.id, typeCode: "weight", measuredOn: day, author: "PATIENT" } });
  if (mine) await db.measurement.update({ where: { id: mine.id }, data: { value } });
  else await db.measurement.create({ data: { patientId: patient.id, typeCode: "weight", value, measuredOn: day, author: "PATIENT" } });
}

export async function deleteOwnWeight(patient: Patient, id: string) {
  if (!patient.canLogWeight) throw new UserError("Tu nutricionista no ha activado el registro de peso.");
  const gone = await db.measurement.deleteMany({ where: { id, patientId: patient.id, author: "PATIENT" } });
  if (!gone.count) throw new NotFound();
}

export async function toggleOwnGoal(patientId: string, id: string) {
  const goal = await db.goal.findFirst({ where: { id, patientId } });
  if (!goal) throw new NotFound();
  await db.goal.update({ where: { id }, data: { completedAt: goal.completedAt ? null : new Date() } });
}
