import { ADULT_AGE, bmrEquations, type BmrKey, type Body } from "./equations";

export type Macros = { carbPct: number; proteinPct: number; fatPct: number };

export function energyPlan(input: Body & Macros & { equation: BmrKey; activityFactor: number; adjustmentKcal: number }) {
  if (input.ageYears < ADULT_AGE) throw new Error("Solo se calcula para personas adultas.");
  if (Math.abs(input.carbPct + input.proteinPct + input.fatPct - 100) > 0.01) {
    throw new Error("Los tres macronutrientes deben sumar 100 %.");
  }
  const bmrKcal = bmrEquations[input.equation].bmr(input);
  const targetKcal = bmrKcal * input.activityFactor + input.adjustmentKcal;
  if (targetKcal <= 0) throw new Error("El objetivo de energía debe ser mayor que cero.");
  return { bmrKcal, targetKcal, grams: macroGrams(targetKcal, input) };
}

// 4 kcal/g hidratos y proteína, 9 kcal/g grasa.
export function macroGrams(kcal: number, m: Macros) {
  return {
    carbohydrate: (kcal * m.carbPct) / 100 / 4,
    protein: (kcal * m.proteinPct) / 100 / 4,
    fat: (kcal * m.fatPct) / 100 / 9,
  };
}
