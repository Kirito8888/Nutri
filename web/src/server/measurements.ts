import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";
import { today } from "@/lib/dates";

export async function recordMeasurements(professionalId: string, patientId: string, measuredOn: string, values: Record<string, number>) {
  await getPatient(professionalId, patientId);
  if (measuredOn > today()) throw new UserError("La fecha no puede ser futura.");
  const types = await db.measurementType.findMany({ where: { code: { in: Object.keys(values) } } });
  for (const t of types) {
    const v = values[t.code]!;
    if ((t.minValue !== null && v < t.minValue) || (t.maxValue !== null && v > t.maxValue)) {
      throw new UserError(`${t.name}: el valor debe estar entre ${t.minValue} y ${t.maxValue} ${t.unit}.`);
    }
  }
  if (!types.length) throw new UserError("Escribe al menos una medida.");
  await db.measurement.createMany({ data: types.map((t) => ({ patientId, typeCode: t.code, value: values[t.code]!, measuredOn })) });
}

export async function listMeasurements(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.measurement.findMany({ where: { patientId }, include: { type: true }, orderBy: [{ measuredOn: "desc" }, { createdAt: "desc" }] });
}

export async function latest(professionalId: string, patientId: string) {
  const all = await listMeasurements(professionalId, patientId);
  const pick = (code: string) => all.find((m) => m.typeCode === code)?.value;
  const weight = pick("weight"), fat = pick("body_fat");
  return { weight, height: pick("height"), fatFreeMass: weight && fat ? weight * (1 - fat / 100) : undefined };
}

export function listTypes() {
  return db.measurementType.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function deleteMeasurement(professionalId: string, id: string) {
  const gone = await db.measurement.deleteMany({ where: { id, patient: { professionalId } } });
  if (!gone.count) throw new NotFound();
}
