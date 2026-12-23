// Lo que el paciente apunta además de las comidas: agua, actividad, compra y valoración de la consulta.
import { addDays, isDay, today, weekdayBit } from "@/lib/dates";
import { upgradeSnapshot, type Snapshot } from "@/lib/snapshot";
import { db } from "./db";
import { loggable } from "./diary";
import { NotFound, UserError } from "./errors";
import { currentPublication } from "./plans";

type Patient = { id: string; canLogDiary: boolean };

function check(patient: Patient, day: string) {
  if (!patient.canLogDiary) throw new UserError("Tu nutricionista no ha activado el diario.");
  if (!isDay(day) || !loggable(day)) throw new UserError("Solo puedes apuntar hoy y los 7 días anteriores.");
}

export async function logWater(patient: Patient, day: string, ml: number) {
  check(patient, day);
  if (!Number.isInteger(ml) || ml < 50 || ml > 3000) throw new UserError("Apunta entre 50 y 3000 ml cada vez.");
  await db.waterLog.create({ data: { patientId: patient.id, day, ml } });
}

export async function logActivity(patient: Patient, day: string, input: { name: string; minutes: number; met?: number }) {
  check(patient, day);
  const name = input.name.trim();
  if (!name || name.length > 60) throw new UserError("Escribe qué has hecho.");
  if (!Number.isInteger(input.minutes) || input.minutes < 1 || input.minutes > 600) throw new UserError("Los minutos van de 1 a 600.");
  if (input.met !== undefined && !(input.met >= 1 && input.met <= 25)) throw new UserError("El MET va de 1 a 25.");
  const weight = await db.measurement.findFirst({ where: { patientId: patient.id, typeCode: "weight" }, orderBy: [{ measuredOn: "desc" }, { createdAt: "desc" }] });
  const kcal = input.met && weight ? input.met * weight.value * (input.minutes / 60) : null;
  await db.activityLog.create({ data: { patientId: patient.id, day, name, minutes: input.minutes, met: input.met ?? null, kcal } });
}

export async function removeWater(patient: Patient, id: string) {
  const gone = await db.waterLog.deleteMany({ where: { id, patientId: patient.id } });
  if (!gone.count) throw new NotFound();
}
export async function removeActivity(patient: Patient, id: string) {
  const gone = await db.activityLog.deleteMany({ where: { id, patientId: patient.id } });
  if (!gone.count) throw new NotFound();
}

export async function habitsOn(patientId: string, day: string) {
  const [water, activity, tip] = await Promise.all([
    db.waterLog.findMany({ where: { patientId, day }, orderBy: { createdAt: "asc" } }),
    db.activityLog.findMany({ where: { patientId, day }, orderBy: { createdAt: "asc" } }),
    db.recommendation.findFirst({ where: { patientId, kind: "WATER" }, orderBy: { updatedAt: "desc" } }),
  ]);
  return { water, activity, waterTotal: water.reduce((t, w) => t + w.ml, 0), waterGoal: (tip?.data as { ml?: number } | null)?.ml ?? null };
}

// ---------- Lista de la compra ----------

// Suma los alimentos de las comidas previstas; las recetas se deshacen en ingredientes. Solo la opción principal.
export function shoppingFrom(snapshot: Snapshot, from: string, weeks: number) {
  const grams = new Map<string, number>();
  const add = (name: string, g: number) => grams.set(name, (grams.get(name) ?? 0) + g);
  for (let i = 0; i < weeks * 7; i++) {
    const day = addDays(from, i);
    for (const meal of snapshot.days.find((d) => d.mask & weekdayBit(day))?.meals ?? []) {
      for (const item of meal.items) {
        const o = item.options[0]!;
        const recipe = o.recipeId ? snapshot.recipes[o.recipeId] : undefined;
        if (!recipe) { add(o.name, o.grams); continue; }
        const total = recipe.ingredients.reduce((t, x) => t + x.grams, 0);
        for (const x of recipe.ingredients) add(x.name, (x.grams * o.grams) / total);
      }
    }
  }
  return [...grams].map(([name, g]) => ({ name, grams: Math.round(g) })).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export async function createShoppingList(patientId: string, weeks: number | null, name?: string) {
  if (await db.shoppingList.count({ where: { patientId } }) >= 20) throw new UserError("Borra alguna lista antes de crear otra.");
  if (weeks === null) {
    const clean = name?.trim().slice(0, 60);
    if (!clean) throw new UserError("Ponle un nombre.");
    return db.shoppingList.create({ data: { patientId, name: clean } });
  }
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 5) throw new UserError("Elige entre 1 y 5 semanas.");
  const pub = await currentPublication(patientId);
  if (!pub) throw new UserError("Todavía no tienes plan.");
  const items = shoppingFrom(upgradeSnapshot(pub.snapshot), today(), weeks);
  if (!items.length) throw new UserError("Tu plan no tiene alimentos.");
  return db.shoppingList.create({
    data: { patientId, name: weeks === 1 ? "Compra de 1 semana" : `Compra de ${weeks} semanas`, items: { create: items.map((i, sortOrder) => ({ name: i.name, gramsMin: i.grams, sortOrder })) } },
  });
}

export const shoppingLists = (patientId: string) =>
  db.shoppingList.findMany({ where: { patientId }, orderBy: { createdAt: "desc" }, include: { items: { orderBy: { sortOrder: "asc" } } } });

export async function addShoppingItem(patientId: string, listId: string, name: string) {
  const clean = name.trim().slice(0, 80);
  if (!clean) throw new UserError("Escribe el producto.");
  const list = await db.shoppingList.findFirst({ where: { id: listId, patientId }, include: { items: true } });
  if (!list) throw new NotFound();
  await db.shoppingItem.create({ data: { listId, name: clean, sortOrder: list.items.length + 1000 } });
}

export async function toggleShoppingItem(patientId: string, id: string) {
  const item = await db.shoppingItem.findFirst({ where: { id, list: { patientId } } });
  if (!item) throw new NotFound();
  await db.shoppingItem.update({ where: { id }, data: { doneAt: item.doneAt ? null : new Date() } });
}

export async function removeShoppingList(patientId: string, id: string) {
  const gone = await db.shoppingList.deleteMany({ where: { id, patientId } });
  if (!gone.count) throw new NotFound();
}

// ---------- Valoración de la consulta ----------

export function visitToReview(patientId: string, now = new Date()) {
  return db.appointment.findFirst({
    where: { patientId, review: null, status: { in: ["CONFIRMED", "COMPLETED"] }, endAt: { lt: now, gt: new Date(now.getTime() - 14 * 864e5) } },
    orderBy: { endAt: "desc" },
    include: { professional: true },
  });
}

export async function reviewVisit(patientId: string, appointmentId: string, input: { score: number; comment?: string; anonymous: boolean }) {
  if (!Number.isInteger(input.score) || input.score < 1 || input.score > 10) throw new UserError("Puntúa de 1 a 10.");
  const visit = await db.appointment.findFirst({ where: { id: appointmentId, patientId, endAt: { lt: new Date() }, review: null } });
  if (!visit) throw new NotFound();
  await db.appointmentReview.create({ data: { appointmentId, score: input.score, comment: input.comment?.trim().slice(0, 1000) || null, anonymous: input.anonymous } });
}

// Las anónimas no dicen de quién son.
export async function reviews(professionalId: string) {
  const rows = await db.appointmentReview.findMany({ where: { appointment: { professionalId } }, include: { appointment: { include: { patient: true } } }, orderBy: { createdAt: "desc" }, take: 50 });
  return rows.map((r) => ({ id: r.id, score: r.score, comment: r.comment, who: r.anonymous ? null : r.appointment.patient.name }));
}
