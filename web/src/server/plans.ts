import type { Prisma } from "@/generated/prisma/client";
import { today } from "@/lib/dates";
import { BASIS, equivalentGrams, type Basis } from "@/lib/nutrition/equivalents";
import { scale, sum, type Values } from "@/lib/nutrition/nutrients";
import { upgradeSnapshot, type Snapshot, type SnapshotOption } from "@/lib/snapshot";
import { num } from "@/lib/text";
import { ALL_DAYS } from "@/lib/week";
import { db } from "./db";
import { currentEnergyPlan, energyPlans } from "./energy";
import { NotFound, UserError } from "./errors";
import { per100g, visibleTo } from "./foods";
import { getPatient } from "./patients";
import { recipeServing } from "./recipes";

const DEFAULT_MEALS = [
  ["Desayuno", 480], ["Media mañana", 660], ["Comida", 840], ["Merienda", 1050], ["Cena", 1260], ["Recena", 1380],
] as const;

const optionInclude = {
  food: { include: { nutrients: true } },
  recipe: { include: { ingredients: { orderBy: { sortOrder: "asc" as const }, include: { food: { include: { nutrients: true } } } } } },
  measure: true,
};
const tree = {
  days: {
    orderBy: { sortOrder: "asc" as const },
    include: {
      meals: {
        orderBy: [{ timeMin: "asc" as const }, { sortOrder: "asc" as const }],
        include: { items: { orderBy: { sortOrder: "asc" as const }, include: { options: { orderBy: { sortOrder: "asc" as const }, include: optionInclude } } } },
      },
    },
  },
};
type Plan = Prisma.MealPlanGetPayload<{ include: typeof tree }>;
type Option = Plan["days"][number]["meals"][number]["items"][number]["options"][number];
type Tx = Prisma.TransactionClient;

const newDay = () => ({ weekdayMask: ALL_DAYS, meals: { create: DEFAULT_MEALS.map(([name, timeMin], sortOrder) => ({ name, timeMin, sortOrder })) } });

// Propiedad: todo se comprueba subiendo hasta el profesional.
const ownDay = (professionalId: string) => ({ mealPlan: { professionalId } });
const ownMeal = (professionalId: string) => ({ day: ownDay(professionalId) });
const ownItem = (professionalId: string) => ({ meal: ownMeal(professionalId) });

export async function getPlan(professionalId: string, planId: string) {
  const plan = await db.mealPlan.findFirst({ where: { id: planId, professionalId }, include: tree });
  if (!plan) throw new NotFound();
  return plan;
}

export async function getDraft(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  const found = await db.mealPlan.findFirst({ where: { professionalId, patientId, kind: "PATIENT" }, include: tree });
  return found ?? db.mealPlan.create({ data: { professionalId, patientId, kind: "PATIENT", name: "Plan", days: { create: newDay() } }, include: tree });
}

function resolve(o: Option): (SnapshotOption & { optionId: string; quantity: number; measureId: string | null; basis: Basis | null }) | null {
  const base = { optionId: o.id, quantity: o.quantity, measureId: o.measureId, basis: o.basis };
  if (o.food) {
    const amount = o.measure ? `${num.format(o.quantity)} × ${o.measure.name} (${num.format(o.grams)} g)` : `${num.format(o.grams)} g`;
    return { ...base, foodId: o.food.id, name: o.displayName ?? o.food.name, grams: o.grams, label: amount, nutrients: scale(per100g(o.food.nutrients), o.grams) };
  }
  if (o.recipe) {
    const serving = recipeServing(o.recipe);
    const nutrients = Object.fromEntries(Object.entries(serving.nutrients).map(([k, v]) => [k, v === null ? null : v * o.quantity])) as Values;
    return { ...base, recipeId: o.recipe.id, name: o.displayName ?? o.recipe.name, grams: serving.grams * o.quantity, label: `${num.format(o.quantity)} ${o.quantity === 1 ? "ración" : "raciones"}`, nutrients };
  }
  return null;
}

// Vista calculada del plan. Los totales cuentan solo la primera opción de cada línea.
export function toView(plan: Plan) {
  const days = plan.days.map((day) => {
    const meals = day.meals.map((meal) => {
      const items = meal.items.flatMap((item) => {
        const options = item.options.flatMap((o) => resolve(o) ?? []);
        return options.length ? [{ id: item.id, section: item.section, options }] : [];
      });
      return { id: meal.id, name: meal.name, timeMin: meal.timeMin, notes: meal.notes, items, totals: sum(items.map((i) => i.options[0]!.nutrients)) };
    });
    return { id: day.id, mask: day.weekdayMask, energyPlanId: day.energyPlanId, meals, totals: sum(meals.map((m) => m.totals)) };
  });
  return { id: plan.id, name: plan.name, kind: plan.kind, patientId: plan.patientId, days };
}

// ---------- Semana ----------

const copyMeal = (meal: Plan["days"][number]["meals"][number]) => ({
  name: meal.name,
  timeMin: meal.timeMin,
  notes: meal.notes,
  sortOrder: meal.sortOrder,
  items: { create: meal.items.map(copyItem) },
});
const copyItem = (item: Plan["days"][number]["meals"][number]["items"][number], sortOrder = item.sortOrder) => ({
  sortOrder,
  section: item.section,
  options: {
    create: item.options.map((o) => ({
      foodId: o.foodId, recipeId: o.recipeId, measureId: o.measureId, displayName: o.displayName,
      quantity: o.quantity, grams: o.grams, basis: o.basis, sortOrder: o.sortOrder,
    })),
  },
});

async function takeDays(tx: Tx, planId: string, mask: number, keep: string) {
  const days = await tx.mealPlanDay.findMany({ where: { mealPlanId: planId, id: { not: keep } } });
  for (const d of days) {
    const left = d.weekdayMask & ~mask;
    if (!left) await tx.mealPlanDay.delete({ where: { id: d.id } });
    else if (left !== d.weekdayMask) await tx.mealPlanDay.update({ where: { id: d.id }, data: { weekdayMask: left } });
  }
}

const validMask = (mask: number) => {
  if (!Number.isInteger(mask) || mask < 1 || mask > ALL_DAYS) throw new UserError("Elige al menos un día.");
};

// Crea un grupo de días nuevo copiando otro; esos días salen de donde estuvieran.
export async function splitDay(professionalId: string, dayId: string, mask: number) {
  validMask(mask);
  const day = await db.mealPlanDay.findFirst({ where: { id: dayId, ...ownDay(professionalId) } });
  if (!day) throw new NotFound();
  const source = (await getPlan(professionalId, day.mealPlanId)).days.find((d) => d.id === dayId)!;
  return db.$transaction(async (tx) => {
    const created = await tx.mealPlanDay.create({
      data: { mealPlanId: day.mealPlanId, energyPlanId: day.energyPlanId, weekdayMask: mask, sortOrder: source.sortOrder + 1, meals: { create: source.meals.map(copyMeal) } },
    });
    await takeDays(tx, day.mealPlanId, mask, created.id);
    return created.id;
  });
}

export async function setDayWeekdays(professionalId: string, dayId: string, mask: number) {
  validMask(mask);
  const day = await db.mealPlanDay.findFirst({ where: { id: dayId, ...ownDay(professionalId) } });
  if (!day) throw new NotFound();
  await db.$transaction(async (tx) => {
    await tx.mealPlanDay.update({ where: { id: dayId }, data: { weekdayMask: mask } });
    await takeDays(tx, day.mealPlanId, mask, dayId);
  });
}

// Qué planificación energética siguen unos días (null: la general).
export async function setDayTarget(professionalId: string, dayId: string, energyPlanId: string | null) {
  const day = await db.mealPlanDay.findFirst({ where: { id: dayId, ...ownDay(professionalId) }, include: { mealPlan: true } });
  if (!day) throw new NotFound();
  if (energyPlanId && !(await db.energyPlan.findFirst({ where: { id: energyPlanId, patientId: day.mealPlan.patientId ?? "" } }))) throw new NotFound();
  await db.mealPlanDay.update({ where: { id: dayId }, data: { energyPlanId } });
}

// ---------- Comidas ----------

export async function saveMeal(professionalId: string, input: { dayId: string; mealId?: string; name: string; timeMin: number; notes?: string }) {
  const data = { name: input.name.trim(), timeMin: input.timeMin, notes: input.notes?.trim() || null };
  if (!data.name || data.name.length > 60) throw new UserError("Pon un nombre de hasta 60 caracteres.");
  if (input.mealId) {
    const done = await db.meal.updateMany({ where: { id: input.mealId, ...ownMeal(professionalId) }, data });
    if (!done.count) throw new NotFound();
  } else {
    if (!(await db.mealPlanDay.findFirst({ where: { id: input.dayId, ...ownDay(professionalId) } }))) throw new NotFound();
    await db.meal.create({ data: { ...data, dayId: input.dayId, sortOrder: 99 } });
  }
}

export async function removeMeal(professionalId: string, mealId: string) {
  const gone = await db.meal.deleteMany({ where: { id: mealId, ...ownMeal(professionalId) } });
  if (!gone.count) throw new NotFound();
}

// ---------- Líneas y alternativas ----------

export type Source = { type: "food" | "recipe"; id: string };

async function optionData(professionalId: string, source: Source, quantity: number, measureId?: string | null) {
  if (source.type === "recipe") {
    const recipe = await db.recipe.findFirst({ where: { id: source.id, professionalId, archivedAt: null }, include: optionInclude.recipe.include });
    if (!recipe?.ingredients.length) throw new NotFound();
    if (!(quantity > 0 && quantity <= 20)) throw new UserError("Las raciones deben estar entre 0 y 20.");
    return { recipeId: recipe.id, quantity, grams: recipeServing(recipe).grams * quantity, measureId: null };
  }
  const food = await db.food.findFirst({ where: { id: source.id, ...visibleTo(professionalId) }, include: { measures: true } });
  const measure = measureId ? food?.measures.find((m) => m.id === measureId) : null;
  if (!food || (measureId && !measure)) throw new NotFound();
  const grams = measure ? quantity * measure.grams : quantity;
  if (!(grams > 0 && grams <= 5000)) throw new UserError("La cantidad debe estar entre 1 y 5000 g.");
  return { foodId: food.id, measureId: measure?.id ?? null, quantity, grams };
}

async function mealOf(professionalId: string, mealId: string) {
  const meal = await db.meal.findFirst({ where: { id: mealId, ...ownMeal(professionalId) }, include: { items: true } });
  if (!meal) throw new NotFound();
  return meal;
}

export async function addLine(professionalId: string, mealId: string, source: Source, quantity: number, measureId?: string | null) {
  const meal = await mealOf(professionalId, mealId);
  const data = await optionData(professionalId, source, quantity, measureId);
  await db.mealItem.create({ data: { mealId, sortOrder: Math.max(-1, ...meal.items.map((i) => i.sortOrder)) + 1, options: { create: data } } });
}

export const addFood = (professionalId: string, mealId: string, foodId: string, grams: number) =>
  addLine(professionalId, mealId, { type: "food", id: foodId }, grams);

async function loadItem(professionalId: string, itemId: string) {
  const item = await db.mealItem.findFirst({
    where: { id: itemId, ...ownItem(professionalId) },
    include: { options: { orderBy: { sortOrder: "asc" }, include: optionInclude } },
  });
  if (!item?.options.length) throw new NotFound();
  return item;
}

export async function addAlternative(professionalId: string, itemId: string, foodId: string, basis: Basis) {
  const item = await loadItem(professionalId, itemId);
  const food = await db.food.findFirst({ where: { id: foodId, ...visibleTo(professionalId) }, include: { nutrients: true } });
  const original = resolve(item.options[0]!);
  if (!food || !original) throw new NotFound();
  const grams = equivalentGrams(original.nutrients, per100g(food.nutrients), basis);
  if (grams === null) throw new UserError(`No se puede igualar la ${BASIS[basis].label} con «${food.name}»: aporta cero o no hay dato.`);
  await db.mealItemOption.create({ data: { itemId, foodId, basis, quantity: grams, grams, sortOrder: Math.max(...item.options.map((o) => o.sortOrder)) + 1 } });
}

// Añade como alternativas todos los alimentos de una lista que se puedan igualar.
export async function addFromList(professionalId: string, itemId: string, listId: string, basis: Basis) {
  const list = await db.equivalentList.findFirst({ where: { id: listId, professionalId }, include: { items: true } });
  if (!list) throw new NotFound();
  const present = new Set((await loadItem(professionalId, itemId)).options.map((o) => o.foodId));
  let added = 0;
  for (const entry of list.items.filter((i) => !present.has(i.foodId))) {
    try {
      await addAlternative(professionalId, itemId, entry.foodId, basis);
      added++;
    } catch (e) {
      if (!(e instanceof UserError)) throw e;
    }
  }
  if (!added) throw new UserError("La lista no tiene ningún alimento nuevo que se pueda igualar.");
  return added;
}

// Al cambiar la cantidad principal, las alternativas calculadas se recalculan.
export async function setQuantity(professionalId: string, itemId: string, quantity: number, displayName?: string) {
  const item = await loadItem(professionalId, itemId);
  const [first, ...others] = item.options;
  const source: Source = first!.foodId ? { type: "food", id: first!.foodId } : { type: "recipe", id: first!.recipeId! };
  const data = await optionData(professionalId, source, quantity, first!.measureId);
  await db.mealItemOption.update({ where: { id: first!.id }, data: { ...data, displayName: displayName?.trim().slice(0, 120) || null } });
  const updated = resolve((await loadItem(professionalId, itemId)).options[0]!)!;
  for (const o of others) {
    if (!o.basis || !o.food) continue;
    const grams = equivalentGrams(updated.nutrients, per100g(o.food.nutrients), o.basis);
    if (grams !== null) await db.mealItemOption.update({ where: { id: o.id }, data: { grams, quantity: grams } });
  }
}

export async function setSection(professionalId: string, itemId: string, section: string) {
  const { mealSections } = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  if (section && !(mealSections as string[]).includes(section)) throw new UserError("Esa sección no existe.");
  const done = await db.mealItem.updateMany({ where: { id: itemId, ...ownItem(professionalId) }, data: { section: section || null } });
  if (!done.count) throw new NotFound();
}

// Vuelve a calcular todas las alternativas de la línea igualando otro criterio.
export async function recalculate(professionalId: string, itemId: string, basis: Basis) {
  const [first, ...others] = (await loadItem(professionalId, itemId)).options;
  const original = resolve(first!)!;
  let changed = 0;
  for (const o of others) {
    if (!o.food) continue;
    const grams = equivalentGrams(original.nutrients, per100g(o.food.nutrients), basis);
    if (grams === null) continue;
    await db.mealItemOption.update({ where: { id: o.id }, data: { grams, quantity: grams, basis, measureId: null } });
    changed++;
  }
  if (!changed) throw new UserError("Ninguna alternativa se puede igualar así.");
  return changed;
}

// Un grupo de alimentos como línea: el primero de la lista y el resto como alternativas.
export async function addGroup(professionalId: string, mealId: string, listId: string, grams: number, basis: Basis) {
  const list = await db.equivalentList.findFirst({ where: { id: listId, professionalId }, include: { items: { orderBy: { sortOrder: "asc" } } } });
  if (!list?.items.length) throw new UserError("Esa lista está vacía.");
  await addFood(professionalId, mealId, list.items[0]!.foodId, grams);
  const item = await db.mealItem.findFirstOrThrow({ where: { mealId }, orderBy: { sortOrder: "desc" } });
  if (list.items.length > 1) await addFromList(professionalId, item.id, listId, basis);
}

// Arrastrar: coloca la línea en la posición indicada dentro de su comida.
export async function reorderItem(professionalId: string, itemId: string, to: number) {
  const item = await db.mealItem.findFirst({ where: { id: itemId, ...ownItem(professionalId) } });
  if (!item) throw new NotFound();
  const all = await db.mealItem.findMany({ where: { mealId: item.mealId }, orderBy: { sortOrder: "asc" } });
  const rest = all.filter((i) => i.id !== itemId);
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, item);
  await db.$transaction(rest.map((i, sortOrder) => db.mealItem.update({ where: { id: i.id }, data: { sortOrder } })));
}

// Trae las líneas de una comida de otro plan o plantilla.
export async function importMeal(professionalId: string, mealId: string, sourceMealId: string) {
  const target = await mealOf(professionalId, mealId);
  const source = await db.meal.findFirst({
    where: { id: sourceMealId, ...ownMeal(professionalId) },
    include: { items: { orderBy: { sortOrder: "asc" }, include: { options: { orderBy: { sortOrder: "asc" }, include: optionInclude } } } },
  });
  if (!source || source.id === target.id) throw new NotFound();
  const next = Math.max(-1, ...target.items.map((i) => i.sortOrder)) + 1;
  await db.$transaction(source.items.map((item, i) => db.mealItem.create({ data: { ...copyItem(item, next + i), mealId } })));
}

// Comidas con contenido de plantillas y de otros pacientes, para elegir cuál copiar.
export async function mealSources(professionalId: string, exceptPlanId: string) {
  const meals = await db.meal.findMany({
    where: { items: { some: {} }, day: { mealPlan: { professionalId, id: { not: exceptPlanId } } } },
    include: { day: { include: { mealPlan: { include: { patient: true } } } } },
    orderBy: { timeMin: "asc" },
  });
  return meals.map((m) => ({ id: m.id, label: `${m.day.mealPlan.patient?.name ?? m.day.mealPlan.name} · ${m.name}` }));
}

export async function removeOption(professionalId: string, optionId: string) {
  const option = await db.mealItemOption.findFirst({ where: { id: optionId, item: ownItem(professionalId) }, include: { item: { include: { options: true } } } });
  if (!option) throw new NotFound();
  // Sin opciones no queda línea.
  if (option.item.options.length === 1) await db.mealItem.delete({ where: { id: option.itemId } });
  else await db.mealItemOption.delete({ where: { id: optionId } });
}

export async function removeItem(professionalId: string, itemId: string) {
  const gone = await db.mealItem.deleteMany({ where: { id: itemId, ...ownItem(professionalId) } });
  if (!gone.count) throw new NotFound();
}

export async function moveItem(professionalId: string, itemId: string, by: -1 | 1) {
  const item = await db.mealItem.findFirst({ where: { id: itemId, ...ownItem(professionalId) } });
  if (!item) throw new NotFound();
  const all = await db.mealItem.findMany({ where: { mealId: item.mealId }, orderBy: { sortOrder: "asc" } });
  const from = all.findIndex((i) => i.id === itemId);
  const to = from + by;
  if (to < 0 || to >= all.length) return;
  [all[from], all[to]] = [all[to]!, all[from]!];
  await db.$transaction(all.map((i, sortOrder) => db.mealItem.update({ where: { id: i.id }, data: { sortOrder } })));
}

// ---------- Plantillas e importación ----------

export function listTemplates(professionalId: string) {
  return db.mealPlan.findMany({ where: { professionalId, kind: "TEMPLATE" }, orderBy: { updatedAt: "desc" }, include: { _count: { select: { days: true } } } });
}

export function listOtherPlans(professionalId: string, patientId: string) {
  return db.mealPlan.findMany({ where: { professionalId, kind: "PATIENT", patientId: { not: patientId }, patient: { archivedAt: null } }, include: { patient: true } });
}

const templateName = (name: string) => {
  const clean = name.trim();
  if (!clean || clean.length > 80) throw new UserError("Pon un nombre de hasta 80 caracteres.");
  return clean;
};
// Al copiar entre planes no se arrastra la planificación: es de otro paciente.
const copyDays = (plan: Plan) => plan.days.map((d) => ({ weekdayMask: d.weekdayMask, sortOrder: d.sortOrder, meals: { create: d.meals.map(copyMeal) } }));

export function createTemplate(professionalId: string, name: string) {
  return db.mealPlan.create({ data: { professionalId, kind: "TEMPLATE", name: templateName(name), days: { create: newDay() } } });
}

export async function saveAsTemplate(professionalId: string, planId: string, name: string) {
  const plan = await getPlan(professionalId, planId);
  return db.mealPlan.create({ data: { professionalId, kind: "TEMPLATE", name: templateName(name), days: { create: copyDays(plan) } } });
}

export async function deleteTemplate(professionalId: string, planId: string) {
  const gone = await db.mealPlan.deleteMany({ where: { id: planId, professionalId, kind: "TEMPLATE" } });
  if (!gone.count) throw new NotFound();
}

// `dayId`: solo ese grupo de días; sin él, el plan entero.
export async function importPlan(professionalId: string, targetId: string, sourceId: string, mode: "replace" | "append", dayId?: string) {
  const [target, source] = [await getPlan(professionalId, targetId), await getPlan(professionalId, sourceId)];
  if (target.id === source.id) throw new UserError("Elige un plan distinto.");
  await db.$transaction(async (tx) => {
    const days = dayId ? target.days.filter((d) => d.id === dayId) : target.days;
    if (!days.length) throw new NotFound();
    if (mode === "replace" && dayId) {
      const day = days[0]!;
      const from = source.days.find((d) => d.weekdayMask & day.weekdayMask) ?? source.days[0]!;
      await tx.meal.deleteMany({ where: { dayId } });
      for (const meal of from.meals) await tx.meal.create({ data: { ...copyMeal(meal), dayId } });
      return;
    }
    if (mode === "replace") {
      await tx.mealPlanDay.deleteMany({ where: { mealPlanId: target.id } });
      for (const data of copyDays(source)) await tx.mealPlanDay.create({ data: { ...data, mealPlanId: target.id } });
      return;
    }
    // Sumar: a cada grupo de días se le añade lo del primer grupo de origen que comparta algún día.
    for (const day of days) {
      const from = source.days.find((d) => d.weekdayMask & day.weekdayMask);
      for (const meal of from?.meals ?? []) {
        const same = day.meals.find((m) => m.name === meal.name);
        if (!same) await tx.meal.create({ data: { ...copyMeal(meal), dayId: day.id } });
        else {
          const next = Math.max(-1, ...same.items.map((i) => i.sortOrder)) + 1;
          for (const [i, item] of meal.items.entries()) await tx.mealItem.create({ data: { ...copyItem(item, next + i), mealId: same.id } });
        }
      }
    }
  });
}

// ---------- Publicación ----------

// Medianoche de un día de calendario en la zona del profesional.
export function zonedMidnight(day: string, timeZone: string) {
  const guess = new Date(`${day}T00:00:00Z`);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const offset = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - guess.getTime();
  return new Date(guess.getTime() - offset);
}

// Congela un plan cualquiera: para publicarlo o para imprimirlo.
const targetOf = (e: { targetKcal: number; carbPct: number; proteinPct: number; fatPct: number }) => ({ kcal: e.targetKcal, carbPct: e.carbPct, proteinPct: e.proteinPct, fatPct: e.fatPct });

export async function planSnapshot(professionalId: string, planId: string): Promise<Snapshot> {
  const plan = await getPlan(professionalId, planId);
  const view = toView(plan);
  const [energy, tips] = plan.patientId
    ? await Promise.all([
        currentEnergyPlan(professionalId, plan.patientId),
        db.recommendation.findMany({ where: { patientId: plan.patientId }, orderBy: { sortOrder: "asc" } }),
      ])
    : [null, []];
  const targets = plan.patientId ? await energyPlans(professionalId, plan.patientId) : [];
  const recipes: Snapshot["recipes"] = {};
  for (const o of plan.days.flatMap((d) => d.meals).flatMap((m) => m.items).flatMap((i) => i.options)) {
    const r = o.recipe;
    if (r) recipes[r.id] = { name: r.name, servings: r.servings, prepMinutes: r.prepMinutes, steps: r.steps, ingredients: r.ingredients.map((i) => ({ name: i.food.name, grams: i.grams })) };
  }
  const days = view.days.map((d) => {
    const meals = d.meals.filter((m) => m.items.length).map((m) => ({
      ...m,
      items: m.items.map((i) => ({
        id: i.id,
        section: i.section,
        options: i.options.map(({ foodId, recipeId, name, grams, label, nutrients }) => ({ foodId, recipeId, name, grams, label, nutrients })),
      })),
    }));
    const own = d.energyPlanId ? targets.find((t) => t.id === d.energyPlanId) : null;
    return { mask: d.mask, meals, totals: sum(meals.map((m) => m.totals)), ...(own && { target: targetOf(own) }) };
  });
  return {
    version: 2,
    name: plan.name,
    target: energy && targetOf(energy),
    days,
    recipes,
    tips: tips.map(({ kind, title, body }) => ({ kind, title, body })),
  };
}

export async function publishPlan(professionalId: string, patientId: string, from?: string) {
  const pro = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const now = today(pro.timezone);
  if (from && from < now) throw new UserError("La fecha de publicación no puede ser pasada.");
  const planId = (await getDraft(professionalId, patientId)).id;
  const snapshot = await planSnapshot(professionalId, planId);
  if (!snapshot.days.some((d) => d.meals.length)) throw new UserError("Añade al menos un alimento antes de publicar.");
  const effectiveFrom = from && from > now ? zonedMidnight(from, pro.timezone) : new Date();
  const data = { mealPlanId: planId, snapshot: snapshot as unknown as Prisma.InputJsonValue, schemaVersion: 2 };
  return db.planPublication.upsert({
    where: { patientId_effectiveFrom: { patientId, effectiveFrom } },
    create: { patientId, effectiveFrom, ...data },
    update: data,
  });
}

export async function listScheduled(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.planPublication.findMany({ where: { patientId, effectiveFrom: { gt: new Date() } }, orderBy: { effectiveFrom: "asc" } });
}

export async function cancelScheduled(professionalId: string, publicationId: string) {
  const gone = await db.planPublication.deleteMany({ where: { id: publicationId, effectiveFrom: { gt: new Date() }, patient: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

export async function currentPublication(patientId: string, at = new Date()) {
  const p = await db.planPublication.findFirst({ where: { patientId, effectiveFrom: { lte: at } }, orderBy: { effectiveFrom: "desc" } });
  return p && { id: p.id, effectiveFrom: p.effectiveFrom, snapshot: upgradeSnapshot(p.snapshot) };
}
