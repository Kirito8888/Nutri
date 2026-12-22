import type { NutrientCode, Values } from "./nutrients";

export const BASIS = {
  ENERGY: { label: "energía", code: "energy_kcal" },
  PROTEIN: { label: "proteína", code: "protein" },
  CARBOHYDRATE: { label: "hidratos", code: "carbohydrate" },
  FAT: { label: "grasas", code: "fat" },
} as const satisfies Record<string, { label: string; code: NutrientCode }>;
export type Basis = keyof typeof BASIS;

// Gramos del sustituto que aportan lo mismo del nutriente elegido que la cantidad original.
// null si no se puede calcular: dato desconocido, nada que igualar o cantidad disparatada.
export function equivalentGrams(original: Values, substitutePer100g: Values, basis: Basis) {
  const code = BASIS[basis].code;
  const amount = original[code];
  const per = substitutePer100g[code];
  if (amount == null || per == null || amount <= 0 || per <= 0) return null;
  const grams = Math.round((amount / per) * 100);
  return grams >= 1 && grams <= 5000 ? grams : null;
}
