import { scale, sum, type Values } from "@/lib/nutrition/nutrients";
import { normalize } from "@/lib/text";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { per100g, visibleTo } from "./foods";

const withIngredients = { ingredients: { orderBy: { sortOrder: "asc" as const }, include: { food: { include: { nutrients: true } } } } };

type WithIngredients = { servings: number; ingredients: { grams: number; food: { nutrients: { nutrientCode: string; valuePer100g: number | null }[] } }[] };

// Peso y nutrientes de una ración.
export function recipeServing(recipe: WithIngredients) {
  const total = sum(recipe.ingredients.map((i) => scale(per100g(i.food.nutrients), i.grams)));
  return {
    grams: recipe.ingredients.reduce((t, i) => t + i.grams, 0) / recipe.servings,
    nutrients: Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v === null ? null : v / recipe.servings])) as Values,
  };
}

export function listRecipes(professionalId: string, q = "") {
  return db.recipe.findMany({ where: { professionalId, archivedAt: null, searchName: { contains: normalize(q) } }, include: withIngredients, orderBy: { searchName: "asc" } });
}

export async function getRecipe(professionalId: string, id: string) {
  const recipe = await db.recipe.findFirst({ where: { id, professionalId, archivedAt: null }, include: withIngredients });
  if (!recipe) throw new NotFound();
  return recipe;
}

export async function saveRecipe(professionalId: string, id: string | null, input: { name: string; servings: number; prepMinutes?: number; steps?: string }) {
  const name = input.name.trim();
  if (!name || name.length > 120) throw new UserError("Pon un nombre de hasta 120 caracteres.");
  if (!(input.servings >= 1 && input.servings <= 50)) throw new UserError("Las raciones deben estar entre 1 y 50.");
  const data = { name, searchName: normalize(name), servings: input.servings, prepMinutes: input.prepMinutes ?? null, steps: input.steps?.trim().slice(0, 5000) || null };
  if (!id) return (await db.recipe.create({ data: { ...data, professionalId, tags: [] } })).id;
  await getRecipe(professionalId, id);
  await db.recipe.update({ where: { id }, data });
  return id;
}

export async function addIngredient(professionalId: string, recipeId: string, foodId: string, grams: number) {
  const recipe = await getRecipe(professionalId, recipeId);
  if (!(await db.food.findFirst({ where: { id: foodId, ...visibleTo(professionalId) } }))) throw new NotFound();
  if (!(grams > 0 && grams <= 5000)) throw new UserError("La cantidad debe estar entre 1 y 5000 g.");
  await db.recipeIngredient.create({ data: { recipeId, foodId, grams, quantity: grams, sortOrder: recipe.ingredients.length } });
}

export async function removeIngredient(professionalId: string, id: string) {
  const gone = await db.recipeIngredient.deleteMany({ where: { id, recipe: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

// Se archiva, no se borra: puede estar en planes.
export async function archiveRecipe(professionalId: string, id: string) {
  await getRecipe(professionalId, id);
  await db.recipe.update({ where: { id }, data: { archivedAt: new Date() } });
}
