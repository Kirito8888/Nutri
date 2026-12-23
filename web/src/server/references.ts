import type { NutrientCode } from "@/lib/nutrition/nutrients";
import { NUTRIENTS } from "@/lib/nutrition/nutrients";
import { EU_SOURCE } from "./catalog";
import { db } from "./db";
import { UserError } from "./errors";

// Las propias de cada profesional se guardan con su identificador delante.
const ownSource = (professionalId: string) => `propia:${professionalId}`;
export const OWN_LABEL = "Mis valores";

export async function referenceSources(professionalId: string) {
  const own = await db.nutrientReference.count({ where: { source: ownSource(professionalId) } });
  return [EU_SOURCE, ...(own ? [OWN_LABEL] : [])];
}

// Valor de referencia por nutriente para una persona; lo propio manda sobre la tabla elegida.
export async function referencesFor(professionalId: string, sex: "FEMALE" | "MALE", ageYears: number, source = EU_SOURCE) {
  const where = { sex, ageMinYears: { lte: ageYears }, ageMaxYears: { gte: ageYears } };
  const base = await db.nutrientReference.findMany({ where: { ...where, source: source === OWN_LABEL ? EU_SOURCE : source } });
  const own = source === OWN_LABEL ? await db.nutrientReference.findMany({ where: { ...where, source: ownSource(professionalId) } }) : [];
  return Object.fromEntries([...base, ...own].map((r) => [r.nutrientCode, { amount: r.amount, upper: r.upperLimit }])) as Partial<Record<NutrientCode, { amount: number; upper: number | null }>>;
}

export async function ownReferences(professionalId: string) {
  return db.nutrientReference.findMany({ where: { source: ownSource(professionalId) }, orderBy: [{ nutrientCode: "asc" }, { sex: "asc" }, { ageMinYears: "asc" }] });
}

export async function saveOwnReference(professionalId: string, input: { nutrientCode: string; sex: "FEMALE" | "MALE"; ageMinYears: number; ageMaxYears: number; amount: number; upperLimit?: number }) {
  if (!(NUTRIENTS as string[]).includes(input.nutrientCode)) throw new UserError("Elige un nutriente.");
  if (input.ageMaxYears < input.ageMinYears) throw new UserError("La edad máxima no puede ser menor que la mínima.");
  const key = { source: ownSource(professionalId), nutrientCode: input.nutrientCode, sex: input.sex, ageMinYears: input.ageMinYears };
  const data = { ageMaxYears: input.ageMaxYears, amount: input.amount, upperLimit: input.upperLimit ?? null };
  await db.nutrientReference.upsert({ where: { source_nutrientCode_sex_ageMinYears: key }, update: data, create: { ...key, ...data } });
}

export async function deleteOwnReference(professionalId: string, id: string) {
  await db.nutrientReference.deleteMany({ where: { id, source: ownSource(professionalId) } });
}
