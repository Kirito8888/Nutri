import type { Values } from "./nutrition/nutrients";

// Lo que ve el paciente, congelado al publicar.
export type Snapshot = {
  name: string;
  target: { kcal: number; carbPct: number; proteinPct: number; fatPct: number } | null;
  totals: Values;
  meals: {
    id: string;
    name: string;
    timeMin: number;
    totals: Values;
    items: { id: string; foodId: string; name: string; grams: number; nutrients: Values }[];
  }[];
};
