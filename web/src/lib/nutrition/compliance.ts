// Regla propia (el producto de referencia no publica la suya). Umbrales en un solo sitio.
import type { NutrientCode, Values } from "./nutrients";

export const TOLERANCE = 0.1;
export const DAY_OK = 0.8;
export const DAY_CHANGED = 0.5;
export const DAY_MIN_LOGGED = 0.5;

export type MealStatus = "AS_PLANNED" | "EDITED" | "SKIPPED" | "PHOTO_ONLY";
const MACROS: NutrientCode[] = ["protein", "carbohydrate", "fat"];

export function mealOnTarget(status: MealStatus, eaten?: Values, planned?: Values) {
  if (status === "AS_PLANNED") return true;
  if (status === "SKIPPED" || !eaten || !planned) return false;
  const off = MACROS.filter((c) => {
    const p = planned[c];
    const e = eaten[c];
    return p != null && p > 0 && e != null && Math.abs(e - p) / p >= TOLERANCE;
  });
  return off.length < 2;
}

export function dayState(plannedMeals: number, logged: { onTarget: boolean }[]) {
  if (plannedMeals === 0 || logged.length / plannedMeals < DAY_MIN_LOGGED) return "none" as const;
  const ratio = logged.filter((m) => m.onTarget).length / plannedMeals;
  if (ratio >= DAY_OK) return "ok" as const;
  return ratio >= DAY_CHANGED ? ("changed" as const) : ("off" as const);
}

export const MACRO_LABELS = { energy_kcal: "energía", protein: "proteína", carbohydrate: "hidratos", fat: "grasas" } as const;

// Qué macros se apartan de lo previsto, en palabras.
export function deviations(eaten: Values, planned: Values) {
  return (Object.keys(MACRO_LABELS) as (keyof typeof MACRO_LABELS)[]).flatMap((c) => {
    const p = planned[c], e = eaten[c];
    if (p == null || e == null || p <= 0 || Math.abs(e - p) / p < TOLERANCE) return [];
    return [`${e > p ? "más" : "menos"} ${MACRO_LABELS[c]}`];
  });
}
