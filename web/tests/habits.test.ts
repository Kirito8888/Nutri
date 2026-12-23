import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today } from "@/lib/dates";
import type { Snapshot } from "@/lib/snapshot";
import { registerProfessional } from "@/server/accounts";
import { ensureCatalog } from "@/server/catalog";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { createShoppingList, habitsOn, logActivity, logWater, removeWater, reviewVisit, reviews, shoppingFrom, shoppingLists, toggleShoppingItem, visitToReview } from "@/server/habits";
import { recordMeasurements } from "@/server/measurements";
import { createPatient } from "@/server/patients";
import { addTip } from "@/server/tips";

let me = "", patient: { id: string; canLogDiary: boolean }, other: { id: string; canLogDiary: boolean };
beforeAll(async () => {
  await ensureCatalog();
  const user = await registerProfessional({ name: "h", email: "habitos@racio.test", password: randomUUID() });
  me = (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  patient = await createPatient(me, { name: "Hugo Ejemplo", sex: "MALE", birthDate: "1985-01-01", country: "España" });
  other = await createPatient(me, { name: "Otra Persona H", sex: "MALE", birthDate: "1985-01-01", country: "España" });
  await recordMeasurements(me, patient.id, today(), { weight: 80 });
});
afterAll(() => db.$disconnect());

describe("hábitos", () => {
  it("agua y actividad", async () => {
    await addTip(me, patient.id, "WATER", "Bebe agua", undefined, { ml: 2000 });
    await logWater(patient, today(), 500);
    await logActivity(patient, today(), { name: "Bici", minutes: 30, met: 6 });
    const h = await habitsOn(patient.id, today());
    expect(h).toMatchObject({ waterTotal: 500, waterGoal: 2000 });
    expect(h.activity[0]!.kcal).toBe(240);
    await expect(logWater(patient, addDays(today(), -30), 200)).rejects.toThrow(UserError);
    await expect(logWater({ ...patient, canLogDiary: false }, today(), 200)).rejects.toThrow(UserError);
    await expect(removeWater(other, h.water[0]!.id)).rejects.toThrow(NotFound);
  });
  it("lista de la compra", async () => {
    const snapshot = {
      version: 2, name: "p", target: null, tips: [], recipes: { r: { name: "R", servings: 2, prepMinutes: null, steps: null, ingredients: [{ name: "Arroz", grams: 100 }, { name: "Tomate", grams: 300 }] } },
      days: [{ mask: 127, totals: {} as never, meals: [{ id: "m", name: "Comida", timeMin: 800, totals: {} as never, items: [
        { id: "a", options: [{ name: "Arroz", grams: 50, label: "", nutrients: {} as never }, { name: "Pasta", grams: 60, label: "", nutrients: {} as never }] },
        { id: "b", options: [{ recipeId: "r", name: "R", grams: 200, label: "", nutrients: {} as never }] },
      ] }] }],
    } satisfies Snapshot;
    expect(shoppingFrom(snapshot, "2026-03-02", 1)).toEqual([{ name: "Arroz", grams: 700 }, { name: "Tomate", grams: 1050 }]);
    await expect(createShoppingList(patient.id, 1)).rejects.toThrow(UserError);
    await createShoppingList(patient.id, null, "Mía");
    const [list] = await shoppingLists(patient.id);
    const { addShoppingItem } = await import("@/server/habits");
    await addShoppingItem(patient.id, list!.id, "Leche");
    const item = (await shoppingLists(patient.id))[0]!.items[0]!;
    await expect(toggleShoppingItem(other.id, item.id)).rejects.toThrow(NotFound);
    await toggleShoppingItem(patient.id, item.id);
    expect((await shoppingLists(patient.id))[0]!.items[0]!.doneAt).not.toBeNull();
  });
  it("valora una consulta pasada una sola vez", async () => {
    const past = new Date(Date.now() - 2 * 864e5);
    const visit = await db.appointment.create({ data: { professionalId: me, patientId: patient.id, startAt: past, endAt: new Date(past.getTime() + 36e5), status: "CONFIRMED" } });
    expect((await visitToReview(patient.id))!.id).toBe(visit.id);
    await expect(reviewVisit(other.id, visit.id, { score: 5, anonymous: false })).rejects.toThrow(NotFound);
    await reviewVisit(patient.id, visit.id, { score: 9, comment: "Bien", anonymous: true });
    expect(await visitToReview(patient.id)).toBeNull();
    expect((await reviews(me))[0]).toMatchObject({ score: 9, who: null });
  });
});
