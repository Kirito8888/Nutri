import { scale, sum, type Values } from "@/lib/nutrition/nutrients";
import type { Snapshot } from "@/lib/snapshot";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { per100g, visibleTo } from "./foods";
import { getPatient } from "./patients";

const DEFAULT_MEALS = [
  ["Desayuno", 480], ["Media mañana", 660], ["Comida", 840], ["Merienda", 1050], ["Cena", 1260], ["Recena", 1380],
] as const;

const tree = {
  days: {
    include: {
      meals: {
        orderBy: { sortOrder: "asc" as const },
        include: { items: { orderBy: { sortOrder: "asc" as const }, include: { options: { where: { sortOrder: 0 }, include: { food: { include: { nutrients: true } } } } } } },
      },
    },
  },
};

export async function getDraft(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  const found = await db.mealPlan.findFirst({ where: { professionalId, patientId, kind: "PATIENT" }, include: tree });
  if (found) return found;
  return db.mealPlan.create({
    data: {
      professionalId,
      patientId,
      kind: "PATIENT",
      name: "Plan",
      days: { create: { weekdayMask: 127, meals: { create: DEFAULT_MEALS.map(([name, timeMin], sortOrder) => ({ name, timeMin, sortOrder })) } } },
    },
    include: tree,
  });
}

export function toSnapshot(plan: Awaited<ReturnType<typeof getDraft>>, target: Snapshot["target"]): Snapshot {
  const meals = (plan.days[0]?.meals ?? []).map((meal) => {
    const items = meal.items.flatMap((item) => {
      const o = item.options[0];
      if (!o?.food) return [];
      return [{ id: item.id, foodId: o.food.id, name: o.displayName ?? o.food.name, grams: o.grams, nutrients: scale(per100g(o.food.nutrients), o.grams) }];
    });
    return { id: meal.id, name: meal.name, timeMin: meal.timeMin, items, totals: sum(items.map((i) => i.nutrients)) };
  });
  return { name: plan.name, target, meals, totals: sum(meals.map((m) => m.totals)) as Values };
}

export async function addFood(professionalId: string, mealId: string, foodId: string, grams: number) {
  const meal = await db.meal.findFirst({ where: { id: mealId, day: { mealPlan: { professionalId } } }, include: { items: true } });
  const food = await db.food.findFirst({ where: { id: foodId, ...visibleTo(professionalId) } });
  if (!meal || !food) throw new NotFound();
  if (!(grams > 0 && grams <= 5000)) throw new UserError("La cantidad debe estar entre 1 y 5000 g.");
  await db.mealItem.create({
    data: {
      mealId,
      sortOrder: Math.max(-1, ...meal.items.map((i) => i.sortOrder)) + 1,
      options: { create: { foodId, quantity: grams, grams } },
    },
  });
}

export async function removeItem(professionalId: string, itemId: string) {
  const gone = await db.mealItem.deleteMany({ where: { id: itemId, meal: { day: { mealPlan: { professionalId } } } } });
  if (!gone.count) throw new NotFound();
}

export async function publishPlan(professionalId: string, patientId: string) {
  const plan = await getDraft(professionalId, patientId);
  const e = await db.energyPlan.findFirst({ where: { patientId }, orderBy: { createdAt: "desc" } });
  const snapshot = toSnapshot(plan, e ? { kcal: e.targetKcal, carbPct: e.carbPct, proteinPct: e.proteinPct, fatPct: e.fatPct } : null);
  snapshot.meals = snapshot.meals.filter((m) => m.items.length);
  if (!snapshot.meals.length) throw new UserError("Añade al menos un alimento antes de publicar.");
  return db.planPublication.create({ data: { patientId, mealPlanId: plan.id, effectiveFrom: new Date(), snapshot } });
}

export async function currentPublication(patientId: string, at = new Date()) {
  const p = await db.planPublication.findFirst({ where: { patientId, effectiveFrom: { lte: at } }, orderBy: { effectiveFrom: "desc" } });
  return p && { id: p.id, effectiveFrom: p.effectiveFrom, snapshot: p.snapshot as unknown as Snapshot };
}
