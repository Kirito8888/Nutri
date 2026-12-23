import { NUTRIENTS, type NutrientCode, type Values } from "@/lib/nutrition/nutrients";
import { normalize } from "@/lib/text";
import { db } from "./db";
import { NotFound, UserError } from "./errors";

export const visibleTo = (professionalId: string) => ({ archivedAt: null, OR: [{ professionalId: null }, { professionalId }] });

export const per100g = (nutrients: { nutrientCode: string; valuePer100g: number | null }[]) =>
  Object.fromEntries(NUTRIENTS.map((c) => [c, nutrients.find((n) => n.nutrientCode === c)?.valuePer100g ?? null])) as Values;

export type FoodSort = "name" | NutrientCode;
export type FoodFilter = { sourceId?: string; limit?: number };

const include = { nutrients: true, measures: true, source: true };
type Row = Awaited<ReturnType<typeof db.food.findMany<{ include: typeof include }>>>[number];
const view = (f: Row) => ({
  id: f.id, name: f.name, own: f.professionalId !== null && f.sourceId === null, kind: f.kind, group: f.foodGroup,
  source: f.source?.name ?? null, measures: f.measures, per100g: per100g(f.nutrients),
});

// `sourceId`: "propios", "ejemplo" o el de una base importada.
export async function listFoods(professionalId: string, q = "", sort: FoodSort = "name", { sourceId, limit = 100 }: FoodFilter = {}) {
  const words = normalize(q).split(/\s+/).filter(Boolean);
  const where = {
    ...visibleTo(professionalId),
    AND: words.map((w) => ({ searchName: { contains: w } })),
    ...(sourceId === "propios" ? { professionalId, sourceId: null } : sourceId === "ejemplo" ? { professionalId: null, sourceId: null } : sourceId ? { sourceId } : {}),
  };
  if (sort === "name") return (await db.food.findMany({ where, include, orderBy: { searchName: "asc" }, take: limit })).map(view);
  // De más a menos; los que no tienen dato, al final.
  const ranked = await db.foodNutrient.findMany({ where: { nutrientCode: sort, valuePer100g: { not: null }, food: where }, orderBy: { valuePer100g: "desc" }, take: limit, include: { food: { include } } });
  const top = ranked.map((r) => view(r.food));
  if (top.length >= limit) return top;
  const rest = await db.food.findMany({ where: { ...where, id: { notIn: top.map((f) => f.id) } }, include, orderBy: { searchName: "asc" }, take: limit - top.length });
  return [...top, ...rest.map(view)];
}

export const searchFoods = (professionalId: string, q: string, sort: FoodSort = "name", sourceId?: string) =>
  listFoods(professionalId, q, sort, { sourceId, limit: 20 });

export type FoodInput = { name: string; supplement: boolean; group?: string; per100g: Partial<Values>; measureName?: string; measureGrams?: number };

function check(input: FoodInput) {
  const name = input.name.trim();
  if (!name || name.length > 200) throw new UserError("Pon un nombre de hasta 200 caracteres.");
  const { protein, carbohydrate, fat, fiber } = input.per100g;
  if ((protein ?? 0) + (carbohydrate ?? 0) + (fat ?? 0) > 100.5) throw new UserError("Proteína, hidratos y grasas no pueden sumar más de 100 g.");
  if ((fiber ?? 0) > 100) throw new UserError("La fibra no puede superar 100 g.");
  return { name, searchName: normalize(name), kind: input.supplement ? ("SUPPLEMENT" as const) : ("FOOD" as const), foodGroup: input.group?.trim() || null };
}
const values = (input: FoodInput) => NUTRIENTS.map((nutrientCode) => ({ nutrientCode, valuePer100g: input.per100g[nutrientCode] ?? null }));

export async function createFood(professionalId: string, input: FoodInput) {
  const data = check(input);
  const measureName = input.measureName?.trim();
  if (Boolean(measureName) !== Boolean(input.measureGrams)) throw new UserError("La medida casera necesita nombre y gramos.");
  return db.food.create({
    data: {
      professionalId,
      ...data,
      nutrients: { create: values(input).filter((v) => v.valuePer100g !== null) },
      ...(measureName && { measures: { create: { name: measureName.slice(0, 40), grams: input.measureGrams! } } }),
    },
  });
}

export async function getFood(professionalId: string, id: string) {
  const food = await db.food.findFirst({ where: { id, ...visibleTo(professionalId) }, include });
  if (!food) throw new NotFound();
  return view(food);
}

async function ownFood(professionalId: string, id: string) {
  const food = await db.food.findFirst({ where: { id, professionalId, sourceId: null, archivedAt: null }, include: { measures: true } });
  if (!food) throw new NotFound();
  return food;
}

// Los planes ya publicados conservan los valores que tenían.
export async function updateFood(professionalId: string, id: string, input: FoodInput) {
  const data = check(input);
  await ownFood(professionalId, id);
  await db.food.update({ where: { id }, data: { ...data, nutrients: { deleteMany: {}, create: values(input).filter((v) => v.valuePer100g !== null) } } });
}

export async function addMeasure(professionalId: string, foodId: string, name: string, grams: number) {
  const food = await ownFood(professionalId, foodId);
  const clean = name.trim().slice(0, 40);
  if (!clean || !(grams > 0 && grams <= 5000)) throw new UserError("La medida casera necesita nombre y gramos.");
  if (food.measures.some((m) => m.name === clean)) throw new UserError("Ya hay una medida con ese nombre.");
  await db.foodMeasure.create({ data: { foodId, name: clean, grams } });
}

export async function removeMeasure(professionalId: string, id: string) {
  const gone = await db.foodMeasure.deleteMany({ where: { id, food: { professionalId, sourceId: null } } });
  if (!gone.count) throw new NotFound();
}

export async function archiveFood(professionalId: string, id: string) {
  const done = await db.food.updateMany({ where: { id, professionalId }, data: { archivedAt: new Date() } });
  if (!done.count) throw new NotFound();
}
