// Cálculo puro: sin base de datos ni navegador. Solo adultos.
// Cada coeficiente se leyó el 2026-12-23 en la fuente indicada; son estimaciones de población.
export type Sex = "FEMALE" | "MALE";
export type Body = { sex: Sex; weightKg: number; heightCm: number; ageYears: number; fatFreeMassKg?: number | null };

export const ADULT_AGE = 18;
const male = (b: Body) => b.sex === "MALE";

// FAO/OMS/UNU 1985 (Schofield), tabla 5.2, kcal/día: [edad hasta, hombre m, hombre b, mujer m, mujer b].
const SCHOFIELD: [number, number, number, number, number][] = [
  [30, 15.057, 692.2, 14.818, 486.6],
  [60, 11.472, 873.1, 8.126, 845.6],
  [Infinity, 11.711, 587.7, 9.082, 658.5],
];

const needsFfm = (b: Body) => {
  if (!b.fatFreeMassKg || b.fatFreeMassKg <= 0) throw new Error("Esta ecuación necesita la masa libre de grasa.");
  return b.fatFreeMassKg;
};

export const bmrEquations = {
  mifflin: {
    label: "Mifflin-St Jeor (1990)",
    bmr: (b: Body) => 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.ageYears + (male(b) ? 5 : -161),
  },
  harrisOriginal: {
    label: "Harris-Benedict original (1919)",
    bmr: (b: Body) => male(b)
      ? 66.473 + 13.7516 * b.weightKg + 5.0033 * b.heightCm - 6.755 * b.ageYears
      : 655.0955 + 9.5634 * b.weightKg + 1.8496 * b.heightCm - 4.6756 * b.ageYears,
  },
  harrisRevised: {
    label: "Harris-Benedict revisada (Roza y Shizgal, 1984)",
    bmr: (b: Body) => male(b)
      ? 88.362 + 13.397 * b.weightKg + 4.799 * b.heightCm - 5.677 * b.ageYears
      : 447.593 + 9.247 * b.weightKg + 3.098 * b.heightCm - 4.33 * b.ageYears,
  },
  schofield: {
    label: "FAO/OMS/UNU (Schofield, 1985)",
    bmr: (b: Body) => {
      const [, mm, mb, fm, fb] = SCHOFIELD.find(([to]) => b.ageYears < to)!;
      return male(b) ? mm * b.weightKg + mb : fm * b.weightKg + fb;
    },
  },
  katch: { label: "Katch-McArdle (masa libre de grasa)", bmr: (b: Body) => 370 + 21.6 * needsFfm(b) },
  cunningham: { label: "Cunningham (masa libre de grasa)", bmr: (b: Body) => 500 + 22 * needsFfm(b) },
};
export type BmrKey = keyof typeof bmrEquations;

// EER del Institute of Medicine para adultos (leída en la página «Institute of Medicine Equation»).
export const EER_LEVELS = {
  sedentary: { label: "Sedentario", MALE: 1, FEMALE: 1 },
  low: { label: "Algo activo", MALE: 1.11, FEMALE: 1.12 },
  active: { label: "Activo", MALE: 1.25, FEMALE: 1.27 },
  very: { label: "Muy activo", MALE: 1.48, FEMALE: 1.45 },
};
export type EerLevel = keyof typeof EER_LEVELS;

export function eer(b: Body, level: EerLevel) {
  const pa = EER_LEVELS[level][b.sex];
  const m = b.heightCm / 100;
  return male(b)
    ? 662 - 9.53 * b.ageYears + pa * (15.91 * b.weightKg + 539.6 * m)
    : 354 - 6.91 * b.ageYears + pa * (9.36 * b.weightKg + 726 * m);
}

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

// Peso de referencia: intervalo de IMC normal y las fórmulas de Devine y Hamwi.
export function referenceWeights(sex: Sex, heightCm: number) {
  const over = heightCm - 152;
  const m = (heightCm / 100) ** 2;
  return {
    bmiRange: [18.5 * m, 24.9 * m] as const,
    devine: (sex === "MALE" ? 50 : 45.5) + 0.9 * over,
    hamwi: sex === "MALE" ? 48 + 1.1 * over : 45.4 + 0.9 * over,
  };
}

export function ageOn(birthDate: string, today: string) {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

// Semana de embarazo desde la última regla; null si no cuadra con un embarazo en curso.
export function pregnancy(lastPeriodOn: string, today: string) {
  const week = Math.floor((Date.parse(today) - Date.parse(lastPeriodOn)) / (7 * 864e5));
  if (!(week >= 0 && week <= 43)) return null;
  return { week, trimester: week < 14 ? 1 : week < 28 ? 2 : 3 };
}
