import { sum, type Values } from "./nutrition/nutrients";
import { ALL_DAYS } from "./week";

// Lo que ve el paciente, congelado al publicar.
export type SnapshotOption = {
  foodId?: string;
  recipeId?: string;
  name: string;
  grams: number;
  label: string;
  nutrients: Values;
};
export type SnapshotItem = { id: string; section?: string | null; options: SnapshotOption[] };
export type SnapshotMeal = { id: string; name: string; timeMin: number; notes?: string | null; totals: Values; items: SnapshotItem[] };
export type SnapshotTarget = { kcal: number; carbPct: number; proteinPct: number; fatPct: number };
export type SnapshotDay = { mask: number; totals: Values; meals: SnapshotMeal[]; target?: SnapshotTarget };
export type SnapshotRecipe = { name: string; servings: number; prepMinutes: number | null; steps: string | null; ingredients: { name: string; grams: number }[] };
export const TIP_KINDS = { ACTIVITY: "Actividad física", AVOID: "Alimentos a evitar", WATER: "Agua", GENERAL: "Otras pautas" } as const;
export type Tip = { kind: "ACTIVITY" | "AVOID" | "WATER" | "GENERAL"; title: string; body: string | null };
export type Snapshot = {
  version: 2;
  name: string;
  target: { kcal: number; carbPct: number; proteinPct: number; fatPct: number } | null;
  days: SnapshotDay[];
  recipes: Record<string, SnapshotRecipe>;
  tips: Tip[];
};

type V1 = {
  name: string;
  target: Snapshot["target"];
  meals: { id: string; name: string; timeMin: number; totals: Values; items: { id: string; foodId: string; name: string; grams: number; nutrients: Values }[] }[];
};

// Las publicaciones del primer formato (un solo día) se siguen leyendo.
export function upgradeSnapshot(raw: unknown): Snapshot {
  const s = raw as Snapshot | V1;
  if ("version" in s) return s;
  const meals = s.meals.map((m) => ({
    ...m,
    items: m.items.map((i) => ({ id: i.id, options: [{ foodId: i.foodId, name: i.name, grams: i.grams, label: `${i.grams} g`, nutrients: i.nutrients }] })),
  }));
  return { version: 2, name: s.name, target: s.target, days: [{ mask: ALL_DAYS, meals, totals: sum(meals.map((m) => m.totals)) }], recipes: {}, tips: [] };
}
