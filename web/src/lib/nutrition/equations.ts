// Cálculo puro: sin base de datos ni navegador. Solo adultos; sin embarazo.
export type Sex = "FEMALE" | "MALE";
export type Body = { sex: Sex; weightKg: number; heightCm: number; ageYears: number };

export const ADULT_AGE = 18;

// Coeficientes cotejados con una fuente secundaria (Wikipedia, «Harris–Benedict equation»,
// consultada el 2026-12-22). PENDIENTE: cotejarlos con los artículos originales.
export const bmrEquations = {
  mifflin: {
    label: "Mifflin-St Jeor (1990)",
    bmr: ({ sex, weightKg, heightCm, ageYears }: Body) =>
      10 * weightKg + 6.25 * heightCm - 5 * ageYears + (sex === "MALE" ? 5 : -161),
  },
  harrisRevised: {
    label: "Harris-Benedict revisada (Roza y Shizgal, 1984)",
    bmr: ({ sex, weightKg, heightCm, ageYears }: Body) =>
      sex === "MALE"
        ? 88.362 + 13.397 * weightKg + 4.799 * heightCm - 5.677 * ageYears
        : 447.593 + 9.247 * weightKg + 3.098 * heightCm - 4.33 * ageYears,
  },
};
export type BmrKey = keyof typeof bmrEquations;

export function bmi(weightKg: number, heightCm: number) {
  return weightKg / (heightCm / 100) ** 2;
}

// Categorías de la OMS para adultos.
export function bmiCategory(value: number) {
  if (value < 18.5) return "Bajo peso";
  if (value < 25) return "Normopeso";
  if (value < 30) return "Sobrepeso";
  return "Obesidad";
}

export function ageOn(birthDate: string, today: string) {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}
