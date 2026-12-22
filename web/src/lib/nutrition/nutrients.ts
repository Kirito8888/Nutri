export const NUTRIENTS = ["energy_kcal", "protein", "carbohydrate", "fat", "fiber"] as const;
export type NutrientCode = (typeof NUTRIENTS)[number];
export type Values = Record<NutrientCode, number | null>;

export function scale(per100g: Partial<Values>, grams: number): Values {
  return Object.fromEntries(
    NUTRIENTS.map((c) => {
      const v = per100g[c];
      return [c, v == null ? null : (v * grams) / 100];
    }),
  ) as Values;
}

// Si algún alimento no tiene el dato, el total es desconocido: nunca se cuenta como cero.
export function sum(list: Values[]): Values {
  return Object.fromEntries(
    NUTRIENTS.map((c) => [c, list.reduce<number | null>((t, v) => (t === null || v[c] === null ? null : t + v[c]), 0)]),
  ) as Values;
}
