import type { DiaryChange, DiaryStatus } from "@/generated/prisma/enums";
import { addDays, today, weekdayBit, zonedToUtc } from "@/lib/dates";
import { dayState, mealOnTarget } from "@/lib/nutrition/compliance";
import { scale, sum, type Values } from "@/lib/nutrition/nutrients";
import { upgradeSnapshot, type SnapshotMeal } from "@/lib/snapshot";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { removeFile, saveFile } from "./files";
import { per100g, visibleTo } from "./foods";
import { getPatient } from "./patients";

export const DAYS_BACK = 7; // hasta cuántos días atrás se puede apuntar

type Patient = { id: string; canLogDiary: boolean };
export type Upload = { name: string; bytes: Uint8Array };

export function mealsOn(patientId: string, day: string) {
  return db.diaryMeal.findMany({ where: { patientId, eatenOn: day }, include: { items: { orderBy: { sortOrder: "asc" } } }, orderBy: [{ timeMin: "asc" }, { createdAt: "asc" }] });
}

// La publicación que estaba en vigor al acabar ese día.
export async function publicationFor(patientId: string, day: string, now = new Date()) {
  const end = zonedToUtc(addDays(day, 1), 0)!;
  const pub = await db.planPublication.findFirst({
    where: { patientId, effectiveFrom: { lte: end < now ? end : now } },
    orderBy: { effectiveFrom: "desc" },
  });
  return pub && { ...pub, snapshot: upgradeSnapshot(pub.snapshot) };
}

export const plannedMeals = async (patientId: string, day: string) =>
  (await publicationFor(patientId, day))?.snapshot.days.find((d) => d.mask & weekdayBit(day))?.meals ?? [];

export function loggable(day: string, now = new Date()) {
  const last = today(undefined, now);
  return day <= last && day >= addDays(last, -DAYS_BACK);
}

function check(patient: Patient, day: string) {
  if (!patient.canLogDiary) throw new UserError("Tu nutricionista no ha activado el diario.");
  if (!loggable(day)) throw new UserError(`Solo puedes apuntar comidas de hoy y de los ${DAYS_BACK} días anteriores.`);
}

export type Row = { foodId: string | null; name: string; grams: number; change: DiaryChange; nutrients: Values };
const zero = scale({ energy_kcal: 0, protein: 0, carbohydrate: 0, fat: 0, fiber: 0 }, 0);

// Elección sobre una línea prevista: qué opción y cuántos gramos (0 = no comido).
export type Choice = { option: number; grams: number };

function plannedRows(meal: SnapshotMeal, choices: Choice[] = []): Row[] {
  return meal.items.map((item, i) => {
    const choice = choices[i] ?? { option: 0, grams: item.options[0]!.grams };
    const o = item.options[choice.option];
    if (!o) throw new NotFound();
    if (!(choice.grams >= 0 && choice.grams <= 5000)) throw new UserError("Los gramos van de 0 a 5000.");
    // El formulario redondea a una cifra decimal: eso no cuenta como cambio.
    const grams = Math.abs(choice.grams - o.grams) < 0.05 ? o.grams : choice.grams;
    const change: DiaryChange = grams === 0 ? "NOT_EATEN" : choice.option !== 0 ? "SWAPPED" : "SAME";
    const nutrients = grams === 0 ? zero : (Object.fromEntries(Object.entries(o.nutrients).map(([k, v]) => [k, v === null ? null : (v * grams) / o.grams])) as Values);
    return { foodId: o.foodId ?? null, name: o.name, grams, change, nutrients };
  });
}

const changed = (meal: SnapshotMeal | undefined, rows: Row[]) =>
  !meal || rows.length !== meal.items.length || rows.some((r, i) => r.change !== "SAME" || r.grams !== meal.items[i]!.options[0]!.grams);

async function existing(patientId: string, day: string, mealId: string) {
  return db.diaryMeal.findUnique({
    where: { patientId_eatenOn_plannedMealId: { patientId, eatenOn: day, plannedMealId: mealId } },
    include: { items: { orderBy: { sortOrder: "asc" } } },
  });
}

async function write(patientId: string, day: string, mealId: string, data: { name: string; timeMin: number; status: DiaryStatus; publicationId: string | null; comment?: string | null; photoFileId?: string }, rows: Row[]) {
  // Un alimento pudo borrarse después de publicar: se conserva el nombre sin el enlace.
  const alive = new Set((await db.food.findMany({ where: { id: { in: rows.flatMap((r) => r.foodId ?? []) } }, select: { id: true } })).map((f) => f.id));
  const items = rows.map((r, sortOrder) => ({ ...r, foodId: r.foodId && alive.has(r.foodId) ? r.foodId : null, sortOrder }));
  await db.diaryMeal.upsert({
    where: { patientId_eatenOn_plannedMealId: { patientId, eatenOn: day, plannedMealId: mealId } },
    create: { patientId, plannedMealId: mealId, eatenOn: day, ...data, items: { create: items } },
    // Un cambio posterior anula el «me gusta» anterior.
    update: { ...data, likedAt: null, items: { deleteMany: {}, create: items } },
  });
}

export type MealInput = {
  day: string;
  mealId: string; // id de la comida prevista o «extra:<uuid>»
  status: "AS_PLANNED" | "SKIPPED" | "EATEN" | "PHOTO_ONLY";
  choices?: Choice[];
  extraGrams?: number[]; // nuevos gramos de lo añadido, en orden (0 lo quita)
  name?: string;
  timeMin?: number;
  comment?: string;
  photo?: Upload;
};

const EXTRA = /^extra:[0-9a-f-]{36}$/;

async function context(patient: Patient, day: string, mealId: string) {
  const [pub, meals, entry] = await Promise.all([publicationFor(patient.id, day), plannedMeals(patient.id, day), existing(patient.id, day, mealId)]);
  const meal = meals.find((m) => m.id === mealId);
  if (!meal && !EXTRA.test(mealId) && !entry) throw new NotFound();
  // Lo añadido por el paciente va detrás de las líneas previstas.
  const extras: Row[] = (entry?.items ?? []).filter((i) => i.change === "ADDED").map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams, change: i.change, nutrients: i.nutrients as Values }));
  return { pub, meal, entry, extras };
}

export async function saveMeal(patient: Patient, input: MealInput) {
  check(patient, input.day);
  const { pub, meal, entry, extras } = await context(patient, input.day, input.mealId);
  const comment = input.comment === undefined ? (entry?.comment ?? null) : input.comment.trim() || null;
  if ((comment?.length ?? 0) > 500) throw new UserError("El comentario admite 500 caracteres.");
  const name = meal?.name ?? entry?.name ?? input.name?.trim();
  if (!name || name.length > 60) throw new UserError("Ponle un nombre de hasta 60 caracteres.");
  if (input.status === "PHOTO_ONLY" && !input.photo && !entry?.photoFileId) throw new UserError("Elige una foto.");
  if ((input.status === "AS_PLANNED" || input.status === "SKIPPED") && !meal) throw new UserError("Esta comida no está en tu plan.");

  const keptExtras = extras.flatMap((r, i) => {
    const grams = input.extraGrams?.[i] ?? r.grams;
    if (!(grams >= 0 && grams <= 5000)) throw new UserError("Los gramos van de 0 a 5000.");
    if (grams === 0) return [];
    if (Math.abs(grams - r.grams) < 0.05) return [r];
    return [{ ...r, grams, nutrients: Object.fromEntries(Object.entries(r.nutrients).map(([k, v]) => [k, v === null ? null : (v * grams) / r.grams])) as Values }];
  });
  let rows: Row[] = [];
  let status: DiaryStatus = input.status === "EATEN" ? "EDITED" : input.status;
  if (input.status === "AS_PLANNED") rows = plannedRows(meal!);
  if (input.status === "EATEN") {
    // Si el plan ya no tiene esta comida, se conserva lo que había apuntado.
    const planned = meal
      ? plannedRows(meal, input.choices)
      : (entry?.items.filter((i) => i.change !== "ADDED").map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams, change: i.change, nutrients: i.nutrients as Values })) ?? []);
    rows = [...planned, ...keptExtras];
    if (meal && !changed(meal, rows)) status = "AS_PLANNED";
  }

  let photoFileId = entry?.photoFileId ?? undefined;
  const oldPhoto = entry?.photoFileId;
  if (input.photo) {
    const owner = await db.patient.findUniqueOrThrow({ where: { id: patient.id } });
    const file = await saveFile(owner.professionalId, patient.id, "DIARY_PHOTO", input.photo.name, input.photo.bytes, true);
    photoFileId = file.id;
  }
  await write(patient.id, input.day, input.mealId, {
    name, status, comment, photoFileId,
    timeMin: meal?.timeMin ?? input.timeMin ?? entry?.timeMin ?? 0,
    publicationId: meal ? (pub?.id ?? null) : (entry?.publicationId ?? pub?.id ?? null),
  }, rows);
  if (input.photo && oldPhoto) await removeFile(oldPhoto);
}

// Añade un alimento que no estaba en el plan.
export async function addEaten(patient: Patient, day: string, mealId: string, foodId: string, quantity: number, measureId?: string | null) {
  check(patient, day);
  const { pub, meal, entry, extras } = await context(patient, day, mealId);
  if (!meal && !entry) throw new NotFound();
  const owner = await db.patient.findUniqueOrThrow({ where: { id: patient.id } });
  const food = await db.food.findFirst({ where: { id: foodId, ...visibleTo(owner.professionalId) }, include: { nutrients: true, measures: true } });
  if (!food) throw new NotFound();
  const measure = measureId ? food.measures.find((m) => m.id === measureId) : null;
  if (measureId && !measure) throw new NotFound();
  const grams = measure ? measure.grams * quantity : quantity;
  if (!(grams > 0 && grams <= 5000)) throw new UserError("Los gramos van de 1 a 5000.");
  if (extras.length >= 30) throw new UserError("Demasiados alimentos en una sola comida.");

  const before = entry && entry.status !== "SKIPPED" && entry.status !== "PHOTO_ONLY"
    ? entry.items.filter((i) => i.change !== "ADDED").map((i) => ({ foodId: i.foodId, name: i.name, grams: i.grams, change: i.change, nutrients: i.nutrients as Values }))
    : meal ? plannedRows(meal) : [];
  await write(patient.id, day, mealId, {
    name: meal?.name ?? entry!.name, timeMin: meal?.timeMin ?? entry!.timeMin, status: "EDITED", comment: entry?.comment,
    publicationId: entry?.publicationId ?? pub?.id ?? null,
  }, [...before, ...extras, { foodId: food.id, name: food.name, grams, change: "ADDED", nutrients: scale(per100g(food.nutrients), grams) }]);
}

// Atajo de la pantalla «Hoy».
export async function logMeal(patient: Patient, mealId: string, status: "AS_PLANNED" | "SKIPPED", day = today()) {
  await saveMeal(patient, { day, mealId, status });
}

export async function undoMeal(patient: Patient, diaryMealId: string) {
  if (!patient.canLogDiary) throw new UserError("Tu nutricionista no ha activado el diario.");
  const entry = await db.diaryMeal.findFirst({ where: { id: diaryMealId, patientId: patient.id } });
  if (!entry) throw new NotFound();
  await db.diaryMeal.delete({ where: { id: entry.id } });
  if (entry.photoFileId) await removeFile(entry.photoFileId);
}

export async function toggleLike(professionalId: string, diaryMealId: string) {
  const entry = await db.diaryMeal.findFirst({ where: { id: diaryMealId, patient: { professionalId } } });
  if (!entry) throw new NotFound();
  await db.diaryMeal.update({ where: { id: entry.id }, data: { likedAt: entry.likedAt ? null : new Date() } });
}

export const eatenTotals = (items: { nutrients: unknown }[]) => sum(items.map((i) => i.nutrients as Values));

// Color de cada día del mes: compara lo apuntado con la publicación de ese día.
export async function monthDays(patientId: string, month: string) {
  const meals = await db.diaryMeal.findMany({
    where: { patientId, eatenOn: { gte: `${month}-01`, lte: `${month}-31` } },
    include: { publication: true, items: true },
  });
  const days = new Map<string, typeof meals>();
  for (const m of meals) days.set(m.eatenOn, [...(days.get(m.eatenOn) ?? []), m]);
  return new Map(
    [...days].map(([day, list]) => {
      const raw = list.find((m) => m.publication)?.publication?.snapshot;
      const planned = (raw ? upgradeSnapshot(raw).days.find((d) => d.mask & weekdayBit(day))?.meals : undefined) ?? [];
      const logged = list.flatMap((m) => {
        const meal = planned.find((p) => p.id === m.plannedMealId);
        // Las comidas fuera del plan no cuentan a favor ni en contra.
        return meal ? [{ onTarget: mealOnTarget(m.status, eatenTotals(m.items), meal.totals) }] : [];
      });
      return [day, dayState(planned.length, logged)] as const;
    }),
  );
}

export async function monthSummary(professionalId: string, patientId: string, month: string) {
  await getPatient(professionalId, patientId);
  return monthDays(patientId, month);
}

// Días seguidos con algo apuntado, contando hasta hoy o hasta ayer.
export async function streak(patientId: string, now = new Date()) {
  const rows = await db.diaryMeal.findMany({ where: { patientId }, select: { eatenOn: true }, distinct: ["eatenOn"], orderBy: { eatenOn: "desc" }, take: 400 });
  const logged = new Set(rows.map((r) => r.eatenOn));
  let day = today(undefined, now);
  if (!logged.has(day)) day = addDays(day, -1);
  let count = 0;
  for (; logged.has(day); day = addDays(day, -1)) count++;
  return count;
}
