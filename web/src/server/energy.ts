import { today } from "@/lib/dates";
import { checkMacros, energyNeeds, macrosFromPerKg, type Activity, type Method } from "@/lib/nutrition/energy";
import { ADULT_AGE, ageOn, lifeStage, type BmrKey, type EerLevel, type LifeStage } from "@/lib/nutrition/equations";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { latest } from "./measurements";
import { getPatient } from "./patients";

export const MAX_PLANS = 7;

export type EnergyInput = {
  name?: string;
  equation: BmrKey;
  method?: Method;
  eerLevel?: EerLevel;
  activities?: Activity[];
  activityFactor: number;
  adjustmentKcal: number;
  targetWeightKg?: number;
  fatFreeMassKg?: number;
  fiberG?: number;
  referenceSource?: string;
  // "auto": según las fechas de la ficha; "none": sin suplemento.
  lifeStage?: LifeStage | "auto" | "none";
  // Reparto: en porcentaje, o proteína y grasa en g por kg.
  carbPct?: number;
  proteinPct?: number;
  fatPct?: number;
  proteinPerKg?: number;
  fatPerKg?: number;
};

export async function saveEnergyPlan(professionalId: string, patientId: string, input: EnergyInput) {
  const patient = await getPatient(professionalId, patientId);
  const { weight: current, height, fatFreeMass } = await latest(professionalId, patientId);
  const chosen = input.lifeStage ?? "auto";
  const stage = chosen === "none" || patient.sex !== "FEMALE" ? null : chosen === "auto" ? lifeStage(patient.lastPeriodOn, patient.lactationSince, today()) : chosen;
  // En el embarazo se calcula con el peso de antes, si está apuntado: el suplemento ya cubre lo demás.
  const before = stage?.startsWith("PREGNANCY") && patient.lastPeriodOn
    ? await db.measurement.findFirst({ where: { patientId, typeCode: "weight", measuredOn: { lte: patient.lastPeriodOn } }, orderBy: [{ measuredOn: "desc" }, { createdAt: "desc" }] })
    : null;
  const weight = before?.value ?? current;
  if (!weight || !height) throw new UserError("Registra antes el peso y la altura.");
  const ageYears = ageOn(patient.birthDate, today());
  if (ageYears < ADULT_AGE) throw new UserError("Es menor de edad: hacen falta tablas propias y no se calcula.");
  const name = input.name?.trim().slice(0, 40) || "General";
  const fatFreeMassKg = input.fatFreeMassKg ?? fatFreeMass ?? null;
  const method = input.method ?? "PAL";
  let needs, macros;
  try {
    needs = energyNeeds({ ...input, lifeStage: stage, method, sex: patient.sex, weightKg: weight, heightCm: height, ageYears, fatFreeMassKg });
    macros = input.proteinPerKg !== undefined && input.fatPerKg !== undefined
      ? macrosFromPerKg(needs.targetKcal, weight, input.proteinPerKg, input.fatPerKg)
      : { carbPct: input.carbPct ?? 0, proteinPct: input.proteinPct ?? 0, fatPct: input.fatPct ?? 0 };
    checkMacros(macros);
  } catch (e) {
    throw new UserError((e as Error).message);
  }
  const data = {
    name,
    lifeStage: stage,
    weightKg: weight,
    heightCm: height,
    ageYears,
    fatFreeMassKg,
    targetWeightKg: input.targetWeightKg ?? null,
    bmrEquation: input.equation,
    bmrKcal: needs.bmrKcal,
    method: method === "EER" ? `EER:${input.eerLevel ?? "low"}` : method,
    activities: method === "MET" ? (input.activities ?? []) : [],
    activityFactor: input.activityFactor,
    adjustmentKcal: input.adjustmentKcal,
    targetKcal: needs.targetKcal,
    fiberG: input.fiberG ?? null,
    referenceSource: input.referenceSource ?? null,
    ...macros,
  };
  const same = await db.energyPlan.findFirst({ where: { patientId, name }, orderBy: { updatedAt: "desc" } });
  if (same) return db.energyPlan.update({ where: { id: same.id }, data });
  if ((await energyPlans(professionalId, patientId)).length >= MAX_PLANS) throw new UserError(`Como máximo ${MAX_PLANS} planificaciones por paciente.`);
  return db.energyPlan.create({ data: { patientId, ...data } });
}

// Una por nombre: la última guardada de cada una, la más reciente primero.
export async function energyPlans(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  const all = await db.energyPlan.findMany({ where: { patientId }, orderBy: { updatedAt: "desc" } });
  return all.filter((p, i) => all.findIndex((q) => q.name === p.name) === i);
}

// La que manda cuando un grupo de días no dice otra cosa.
export async function currentEnergyPlan(professionalId: string, patientId: string) {
  const list = await energyPlans(professionalId, patientId);
  return list.find((p) => p.name === "General") ?? list[0] ?? null;
}

export async function deleteEnergyPlan(professionalId: string, id: string) {
  const plan = await db.energyPlan.findFirst({ where: { id, patient: { professionalId } } });
  if (!plan) throw new NotFound();
  await db.energyPlan.deleteMany({ where: { patientId: plan.patientId, name: plan.name } });
}
