import { normalize } from "@/lib/text";
import { isDay, today } from "@/lib/dates";
import { bodyFat } from "@/lib/nutrition/body";
import { ADULT_AGE, ageOn } from "@/lib/nutrition/equations";
import { db } from "./db";
import { parseCsv } from "./food-import";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";

export async function recordMeasurements(professionalId: string, patientId: string, measuredOn: string, values: Record<string, number>) {
  const patient = await getPatient(professionalId, patientId);
  if (measuredOn > today()) throw new UserError("La fecha no puede ser futura.");
  const types = await db.measurementType.findMany({ where: { code: { in: Object.keys(values) } } });
  for (const t of types) {
    const v = values[t.code]!;
    const min = minimumFor(t.code, t.minValue, patient.birthDate);
    if ((min !== null && v < min) || (t.maxValue !== null && v > t.maxValue)) {
      throw new UserError(`${t.name}: el valor debe estar entre ${min} y ${t.maxValue} ${t.unit}.`);
    }
  }
  if (!types.length) throw new UserError("Escribe al menos una medida.");
  await db.measurement.createMany({ data: types.map((t) => ({ patientId, typeCode: t.code, value: values[t.code]!, measuredOn })) });
}

export async function listMeasurements(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.measurement.findMany({ where: { patientId }, include: { type: true }, orderBy: [{ measuredOn: "desc" }, { createdAt: "desc" }] });
}

// Qué medidas quiere ver cada profesional. Sin elegir nada, todas.
const CHOSEN = "*elegidas";
export async function visibleTypes(professionalId: string) {
  const { enabledMeasures } = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const list = enabledMeasures as string[];
  const all = await listTypes();
  return list[0] === CHOSEN ? all.filter((t) => list.includes(t.code) || t.code === "weight" || t.code === "height") : all;
}
export async function chooseTypes(professionalId: string, codes: string[]) {
  await db.professional.update({ where: { id: professionalId }, data: { enabledMeasures: [CHOSEN, ...codes] } });
}

// Rangos de referencia propios: cada laboratorio tiene los suyos, así que no vienen de serie.
export type Ranges = Record<string, [number | null, number | null]>;
export async function measureRanges(professionalId: string) {
  const { measureRanges: raw } = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  return (raw ?? {}) as Ranges;
}
export async function setRange(professionalId: string, code: string, low: number | null, high: number | null) {
  if (!(await db.measurementType.findUnique({ where: { code } }))) throw new UserError("Elige una medida.");
  if (low !== null && high !== null && low > high) throw new UserError("El mínimo no puede superar al máximo.");
  const ranges = { ...(await measureRanges(professionalId)) };
  if (low === null && high === null) delete ranges[code];
  else ranges[code] = [low, high];
  await db.professional.update({ where: { id: professionalId }, data: { measureRanges: ranges } });
}
export const outOfRange = (ranges: Ranges, code: string, value: number) => {
  const r = ranges[code];
  return !r ? null : r[0] !== null && value < r[0] ? "bajo" : r[1] !== null && value > r[1] ? "alto" : null;
};

// Importa un CSV con una columna de fecha y una por medida (código o nombre).
export async function importMeasurements(professionalId: string, patientId: string, text: string) {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new UserError("El archivo está vacío.");
  const types = await listTypes();
  const keys = head.map((h) => normalize(h));
  const date = keys.findIndex((k) => k === "fecha" || k === "date");
  if (date < 0) throw new UserError("Falta la columna «fecha».");
  const columns = types.flatMap((t) => {
    const i = keys.findIndex((k) => k === t.code || k === normalize(t.name) || k === normalize(`${t.name} (${t.unit})`));
    return i < 0 ? [] : [[t.code, i] as const];
  });
  if (!columns.length) throw new UserError("Ninguna columna coincide con el nombre de una medida.");
  let days = 0;
  for (const row of rows) {
    const raw = row[date]?.trim() ?? "";
    const es = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    const day = es ? `${es[3]}-${es[2]!.padStart(2, "0")}-${es[1]!.padStart(2, "0")}` : raw.slice(0, 10);
    if (!isDay(day)) throw new UserError(`Fecha no válida: «${raw}».`);
    const values = Object.fromEntries(columns.flatMap(([code, i]) => {
      const n = Number((row[i] ?? "").trim().replace(",", "."));
      return (row[i] ?? "").trim() && Number.isFinite(n) ? [[code, n]] : [];
    }));
    if (!Object.keys(values).length) continue;
    await recordMeasurements(professionalId, patientId, day, values);
    days++;
  }
  return days;
}

export async function latest(professionalId: string, patientId: string) {
  const all = await listMeasurements(professionalId, patientId);
  const pick = (code: string) => all.find((m) => m.typeCode === code)?.value;
  const weight = pick("weight"), fat = pick("body_fat");
  return { weight, height: pick("height"), fatFreeMass: pick("fat_free_mass") ?? (weight && fat ? weight * (1 - fat / 100) : undefined) };
}

export function listTypes() {
  return db.measurementType.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function deleteMeasurement(professionalId: string, id: string) {
  const gone = await db.measurement.deleteMany({ where: { id, patient: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

// Estimaciones de grasa corporal con los pliegues más recientes.
export async function fatEstimates(professionalId: string, patientId: string) {
  const patient = await getPatient(professionalId, patientId);
  const all = await listMeasurements(professionalId, patientId);
  const values = Object.fromEntries(all.filter((m) => m.type.group === "SKINFOLD").reverse().map((m) => [m.typeCode, m.value]));
  return bodyFat(patient.sex, ageOn(patient.birthDate, today()), values);
}

export async function saveBodyFat(professionalId: string, patientId: string, key: string) {
  const estimate = (await fatEstimates(professionalId, patientId)).find((e) => e.key === key);
  if (!estimate) throw new UserError("Faltan pliegues para esa ecuación.");
  await db.measurement.create({ data: { patientId, typeCode: "body_fat", value: Math.round(estimate.fatPct * 10) / 10, measuredOn: today(), equation: estimate.label } });
}

// En adultos, un peso o una talla muy bajos suelen ser un error al teclear; en menores, no.
export function minimumFor(code: string, min: number | null, birthDate: string) {
  if (ageOn(birthDate, today()) >= ADULT_AGE) {
    if (code === "weight") return 20;
    if (code === "height") return 40;
  }
  return min;
}
