import { NUTRIENTS, type Values } from "@/lib/nutrition/nutrients";
import { normalize } from "@/lib/text";
import { db } from "./db";
import { NotFound, UserError } from "./errors";

export const visibleTo = (professionalId: string) => ({ archivedAt: null, OR: [{ professionalId: null }, { professionalId }] });

export const per100g = (nutrients: { nutrientCode: string; valuePer100g: number | null }[]) =>
  Object.fromEntries(NUTRIENTS.map((c) => [c, nutrients.find((n) => n.nutrientCode === c)?.valuePer100g ?? null])) as Values;

export type FoodSort = "name" | "energy_kcal" | "protein" | "carbohydrate" | "fat" | "fiber";

export async function listFoods(professionalId: string, q = "", sort: FoodSort = "name") {
  const foods = await db.food.findMany({
    where: { ...visibleTo(professionalId), searchName: { contains: normalize(q) } },
    include: { nutrients: true, measures: true },
    orderBy: { searchName: "asc" },
  });
  const list = foods.map((f) => ({ id: f.id, name: f.name, own: f.professionalId !== null, kind: f.kind, measures: f.measures, per100g: per100g(f.nutrients) }));
  // De más a menos; los que no tienen dato, al final.
  return sort === "name" ? list : list.sort((a, b) => (b.per100g[sort] ?? -1) - (a.per100g[sort] ?? -1));
}

export async function searchFoods(professionalId: string, q: string) {
  return (await listFoods(professionalId, q)).slice(0, 20);
}

export async function createFood(professionalId: string, input: { name: string; supplement: boolean; per100g: Partial<Values>; measureName?: string; measureGrams?: number }) {
  const name = input.name.trim();
  if (!name || name.length > 120) throw new UserError("Pon un nombre de hasta 120 caracteres.");
  const { protein, carbohydrate, fat, fiber } = input.per100g;
  if ((protein ?? 0) + (carbohydrate ?? 0) + (fat ?? 0) > 100.5) throw new UserError("Proteína, hidratos y grasas no pueden sumar más de 100 g.");
  if ((fiber ?? 0) > 100) throw new UserError("La fibra no puede superar 100 g.");
  const measureName = input.measureName?.trim();
  if (Boolean(measureName) !== Boolean(input.measureGrams)) throw new UserError("La medida casera necesita nombre y gramos.");
  return db.food.create({
    data: {
      professionalId,
      name,
      searchName: normalize(name),
      kind: input.supplement ? "SUPPLEMENT" : "FOOD",
      nutrients: { create: NUTRIENTS.map((nutrientCode) => ({ nutrientCode, valuePer100g: input.per100g[nutrientCode] ?? null })) },
      ...(measureName && { measures: { create: { name: measureName.slice(0, 40), grams: input.measureGrams! } } }),
    },
  });
}

export async function addMeasure(professionalId: string, foodId: string, name: string, grams: number) {
  const food = await db.food.findFirst({ where: { id: foodId, professionalId, archivedAt: null }, include: { measures: true } });
  if (!food) throw new NotFound();
  const clean = name.trim().slice(0, 40);
  if (!clean || !(grams > 0 && grams <= 5000)) throw new UserError("La medida casera necesita nombre y gramos.");
  if (food.measures.some((m) => m.name === clean)) throw new UserError("Ya hay una medida con ese nombre.");
  await db.foodMeasure.create({ data: { foodId, name: clean, grams } });
}

export async function archiveFood(professionalId: string, id: string) {
  const done = await db.food.updateMany({ where: { id, professionalId }, data: { archivedAt: new Date() } });
  if (!done.count) throw new NotFound();
}
