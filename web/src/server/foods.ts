import { NUTRIENTS, type Values } from "@/lib/nutrition/nutrients";
import { normalize } from "@/lib/text";
import { db } from "./db";

export const visibleTo = (professionalId: string) => ({ archivedAt: null, OR: [{ professionalId: null }, { professionalId }] });

export const per100g = (nutrients: { nutrientCode: string; valuePer100g: number | null }[]) =>
  Object.fromEntries(NUTRIENTS.map((c) => [c, nutrients.find((n) => n.nutrientCode === c)?.valuePer100g ?? null])) as Values;

export async function searchFoods(professionalId: string, q: string) {
  const foods = await db.food.findMany({
    where: { ...visibleTo(professionalId), searchName: { contains: normalize(q) } },
    include: { nutrients: true },
    orderBy: { searchName: "asc" },
    take: 20,
  });
  return foods.map((f) => ({ id: f.id, name: f.name, per100g: per100g(f.nutrients) }));
}
