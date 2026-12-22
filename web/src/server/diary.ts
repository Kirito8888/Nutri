import { today, weekdayBit } from "@/lib/dates";
import { dayState, mealOnTarget } from "@/lib/nutrition/compliance";
import { upgradeSnapshot } from "@/lib/snapshot";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";
import { currentPublication } from "./plans";

type Patient = { id: string; canLogDiary: boolean };

export function mealsOn(patientId: string, day: string) {
  return db.diaryMeal.findMany({ where: { patientId, eatenOn: day }, include: { items: { orderBy: { sortOrder: "asc" } } }, orderBy: { timeMin: "asc" } });
}

// El cliente solo dice qué comida y qué estado; los alimentos salen del plan publicado.
export async function logMeal(patient: Patient, mealId: string, status: "AS_PLANNED" | "SKIPPED") {
  if (!patient.canLogDiary) throw new UserError("Tu nutricionista no ha activado el diario.");
  const pub = await currentPublication(patient.id);
  const day = today();
  const meal = pub?.snapshot.days.find((d) => d.mask & weekdayBit(day))?.meals.find((m) => m.id === mealId);
  if (!pub || !meal) throw new NotFound();
  const items = status === "SKIPPED" ? [] : meal.items.map((i, sortOrder) => {
    const o = i.options[0]!; // «según el plan» es la opción principal
    return { foodId: o.foodId ?? "", name: o.name, grams: o.grams, nutrients: o.nutrients, sortOrder };
  });
  // Un alimento pudo borrarse después de publicar: se conserva el nombre sin el enlace.
  const alive = new Set((await db.food.findMany({ where: { id: { in: items.map((i) => i.foodId) } }, select: { id: true } })).map((f) => f.id));
  const rows = items.map((i) => ({ ...i, foodId: alive.has(i.foodId) ? i.foodId : null }));
  const key = { patientId_eatenOn_plannedMealId: { patientId: patient.id, eatenOn: day, plannedMealId: mealId } };
  await db.diaryMeal.upsert({
    where: key,
    create: { patientId: patient.id, publicationId: pub.id, plannedMealId: mealId, eatenOn: day, timeMin: meal.timeMin, name: meal.name, status, items: { create: rows } },
    update: { status, publicationId: pub.id, items: { deleteMany: {}, create: rows } },
  });
}

export async function undoMeal(patient: Patient, diaryMealId: string) {
  if (!patient.canLogDiary) throw new UserError("Tu nutricionista no ha activado el diario.");
  const gone = await db.diaryMeal.deleteMany({ where: { id: diaryMealId, patientId: patient.id } });
  if (!gone.count) throw new NotFound();
}

// Resumen del mes para el nutricionista.
export async function monthSummary(professionalId: string, patientId: string, month: string) {
  await getPatient(professionalId, patientId);
  const meals = await db.diaryMeal.findMany({
    where: { patientId, eatenOn: { gte: `${month}-01`, lte: `${month}-31` } },
    include: { publication: true },
  });
  const days = new Map<string, typeof meals>();
  for (const m of meals) days.set(m.eatenOn, [...(days.get(m.eatenOn) ?? []), m]);
  return new Map(
    [...days].map(([day, list]) => {
      const raw = list.find((m) => m.publication)?.publication?.snapshot;
      const planned = raw ? upgradeSnapshot(raw).days.find((d) => d.mask & weekdayBit(day))?.meals.length : 0;
      return [day, dayState(planned ?? 0, list.map((m) => ({ onTarget: mealOnTarget(m.status) })))] as const;
    }),
  );
}

