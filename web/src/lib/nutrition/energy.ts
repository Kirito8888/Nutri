import { ADULT_AGE, bmrEquations, eer, LIFE_STAGES, type BmrKey, type Body, type EerLevel, type LifeStage } from "./equations";

export type Macros = { carbPct: number; proteinPct: number; fatPct: number };
export type Activity = { name: string; met: number; minutes: number; perWeek: number };
export type Method = "PAL" | "MET" | "EER";

export type EnergyParams = Body & {
  equation: BmrKey;
  activityFactor: number;
  adjustmentKcal: number;
  method?: Method;
  eerLevel?: EerLevel;
  activities?: Activity[];
  lifeStage?: LifeStage | null;
};

// MET × kg × horas, repartido entre los 7 días.
export const exerciseKcalPerDay = (activities: Activity[], weightKg: number) =>
  activities.reduce((t, a) => t + (a.met * weightKg * (a.minutes / 60) * a.perWeek) / 7, 0);

export function energyNeeds(input: EnergyParams) {
  if (input.ageYears < ADULT_AGE) throw new Error("Solo se calcula para personas adultas.");
  const bmrKcal = bmrEquations[input.equation].bmr(input);
  const method = input.method ?? "PAL";
  const total =
    method === "EER" ? eer(input, input.eerLevel ?? "low")
    : bmrKcal * input.activityFactor + (method === "MET" ? exerciseKcalPerDay(input.activities ?? [], input.weightKg) : 0);
  const extraKcal = input.lifeStage ? LIFE_STAGES[input.lifeStage].kcal : 0;
  const targetKcal = total + extraKcal + input.adjustmentKcal;
  if (targetKcal <= 0) throw new Error("El objetivo de energía debe ser mayor que cero.");
  return { bmrKcal, totalKcal: total, extraKcal, targetKcal };
}

// Proteína y grasa por kilo de peso; los hidratos completan la energía.
export function macrosFromPerKg(targetKcal: number, weightKg: number, proteinPerKg: number, fatPerKg: number): Macros {
  const proteinPct = (proteinPerKg * weightKg * 4 * 100) / targetKcal;
  const fatPct = (fatPerKg * weightKg * 9 * 100) / targetKcal;
  const carbPct = 100 - proteinPct - fatPct;
  if (carbPct < 0) throw new Error("La proteína y la grasa ya superan la energía del objetivo.");
  return { carbPct, proteinPct, fatPct };
}

export function checkMacros(m: Macros) {
  if (Math.abs(m.carbPct + m.proteinPct + m.fatPct - 100) > 0.01) throw new Error("Los tres macronutrientes deben sumar 100 %.");
}

export function energyPlan(input: EnergyParams & Macros) {
  const needs = energyNeeds(input);
  checkMacros(input);
  return { ...needs, grams: macroGrams(needs.targetKcal, input) };
}

// 4 kcal/g hidratos y proteína, 9 kcal/g grasa.
export function macroGrams(kcal: number, m: Macros) {
  return {
    carbohydrate: (kcal * m.carbPct) / 100 / 4,
    protein: (kcal * m.proteinPct) / 100 / 4,
    fat: (kcal * m.fatPct) / 100 / 9,
  };
}
