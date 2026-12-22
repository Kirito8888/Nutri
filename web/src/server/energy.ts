import { today } from "@/lib/dates";
import { energyPlan } from "@/lib/nutrition/energy";
import { ADULT_AGE, ageOn, type BmrKey } from "@/lib/nutrition/equations";
import { db } from "./db";
import { UserError } from "./errors";
import { latest } from "./measurements";
import { getPatient } from "./patients";

export type EnergyInput = { equation: BmrKey; activityFactor: number; adjustmentKcal: number; carbPct: number; proteinPct: number; fatPct: number };

export async function saveEnergyPlan(professionalId: string, patientId: string, input: EnergyInput) {
  const patient = await getPatient(professionalId, patientId);
  const { weight, height } = await latest(professionalId, patientId);
  if (!weight || !height) throw new UserError("Registra antes el peso y la altura.");
  const ageYears = ageOn(patient.birthDate, today());
  if (ageYears < ADULT_AGE) throw new UserError("Es menor de edad: hacen falta tablas propias y no se calcula.");
  let result;
  try {
    result = energyPlan({ ...input, sex: patient.sex, weightKg: weight, heightCm: height, ageYears });
  } catch (e) {
    throw new UserError((e as Error).message);
  }
  return db.energyPlan.create({
    data: {
      patientId,
      weightKg: weight,
      heightCm: height,
      ageYears,
      bmrEquation: input.equation,
      bmrKcal: result.bmrKcal,
      activityFactor: input.activityFactor,
      adjustmentKcal: input.adjustmentKcal,
      targetKcal: result.targetKcal,
      carbPct: input.carbPct,
      proteinPct: input.proteinPct,
      fatPct: input.fatPct,
    },
  });
}

export async function currentEnergyPlan(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.energyPlan.findFirst({ where: { patientId }, orderBy: { createdAt: "desc" } });
}
