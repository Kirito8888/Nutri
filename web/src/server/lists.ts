import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { visibleTo } from "./foods";

export function listEquivalentLists(professionalId: string) {
  return db.equivalentList.findMany({ where: { professionalId }, include: { items: { orderBy: { sortOrder: "asc" }, include: { food: true } } }, orderBy: { name: "asc" } });
}

export async function createList(professionalId: string, name: string, kind: "EQUIVALENTS" | "FOOD_GROUP" = "EQUIVALENTS") {
  const clean = name.trim();
  if (!clean || clean.length > 80) throw new UserError("Pon un nombre de hasta 80 caracteres.");
  await db.equivalentList.create({ data: { professionalId, name: clean, kind } });
}

export async function deleteList(professionalId: string, id: string) {
  const gone = await db.equivalentList.deleteMany({ where: { id, professionalId } });
  if (!gone.count) throw new NotFound();
}

export async function addToList(professionalId: string, listId: string, foodId: string) {
  const list = await db.equivalentList.findFirst({ where: { id: listId, professionalId }, include: { items: true } });
  if (!list || !(await db.food.findFirst({ where: { id: foodId, ...visibleTo(professionalId) } }))) throw new NotFound();
  if (list.items.some((i) => i.foodId === foodId)) throw new UserError("Ese alimento ya está en la lista.");
  await db.equivalentItem.create({ data: { listId, foodId, quantity: 100, grams: 100, sortOrder: list.items.length } });
}

export async function removeFromList(professionalId: string, itemId: string) {
  const gone = await db.equivalentItem.deleteMany({ where: { id: itemId, list: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

export async function setListGrams(professionalId: string, itemId: string, grams: number) {
  if (!(grams > 0 && grams <= 5000)) throw new UserError("La cantidad debe estar entre 1 y 5000 g.");
  const done = await db.equivalentItem.updateMany({ where: { id: itemId, list: { professionalId } }, data: { grams, quantity: grams } });
  if (!done.count) throw new NotFound();
}
