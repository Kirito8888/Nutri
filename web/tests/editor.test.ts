import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deviations } from "@/lib/nutrition/compliance";
import { avoidFood, listTips } from "@/server/tips";
import { registerProfessional } from "@/server/accounts";
import { ensureCatalog } from "@/server/catalog";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { createFood } from "@/server/foods";
import { addToList, createList, listEquivalentLists, setListGrams } from "@/server/lists";
import { createPatient } from "@/server/patients";
import { addAlternative, addFood, addGroup, createTemplate, getDraft, getPlan, importMeal, importPlan, planSnapshot, recalculate, reorderItem, setSection, splitDay, toView } from "@/server/plans";
import { saveMealSections } from "@/server/settings";
import { addStarterTemplates } from "@/server/starter-templates";

let me = "", other = "", patientId = "", a = "", b = "", c = "";
const view = async () => toView(await getDraft(me, patientId));
const names = async () => (await view()).days[0]!.meals[0]!.items.map((i) => i.options[0]!.name);

beforeAll(async () => {
  await ensureCatalog();
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("ed@racio.test");
  other = await id("ed2@racio.test");
  patientId = (await createPatient(me, { name: "Ada Ejemplo", sex: "FEMALE", birthDate: "1990-01-01", country: "España" })).id;
  const food = async (name: string, energy_kcal: number, protein: number) => (await createFood(me, { name, supplement: false, per100g: { energy_kcal, protein, carbohydrate: 1, fat: 1, fiber: 0 } })).id;
  [a, b, c] = [await food("Editor A", 100, 10), await food("Editor B", 200, 5), await food("Editor C", 50, 20)];
});
afterAll(() => db.$disconnect());

describe("editor del plan", () => {
  it("secciones, orden, recálculo y grupos", async () => {
    const meal = (await view()).days[0]!.meals[0]!.id;
    await addFood(me, meal, a, 100);
    await addFood(me, meal, b, 100);
    const [first, second] = (await view()).days[0]!.meals[0]!.items;
    await reorderItem(me, second!.id, 0);
    expect(await names()).toEqual(["Editor B", "Editor A"]);
    await expect(reorderItem(other, second!.id, 1)).rejects.toThrow(NotFound);

    await saveMealSections(me, "Primero\nSegundo\nPrimero\n");
    await expect(setSection(me, first!.id, "Postre")).rejects.toThrow(UserError);
    await setSection(me, first!.id, "Segundo");

    await addAlternative(me, first!.id, c, "ENERGY");
    expect((await view()).days[0]!.meals[0]!.items[1]!.options[1]!.grams).toBe(200);
    await recalculate(me, first!.id, "PROTEIN");
    expect((await view()).days[0]!.meals[0]!.items[1]!.options[1]!.grams).toBe(50);

    const snap = await planSnapshot(me, (await getDraft(me, patientId)).id);
    expect(snap.days[0]!.meals[0]!.items[1]!.section).toBe("Segundo");

    await createList(me, "Grupo de prueba", "FOOD_GROUP");
    const list = (await listEquivalentLists(me))[0]!;
    await addToList(me, list.id, a);
    await addToList(me, list.id, b);
    await setListGrams(me, (await listEquivalentLists(me))[0]!.items[0]!.id, 80);
    await addGroup(me, meal, list.id, 100, "ENERGY");
    const group = (await view()).days[0]!.meals[0]!.items.at(-1)!;
    expect(group.options.map((o) => [o.name, o.grams])).toEqual([["Editor A", 100], ["Editor B", 50]]);
  });
  it("copia una comida e importa solo en unos días", async () => {
    const template = await createTemplate(me, "Origen");
    const source = (await getPlan(me, template.id)).days[0]!.meals[1]!.id;
    await addFood(me, source, c, 70);
    const draft = await view();
    await importMeal(me, draft.days[0]!.meals[2]!.id, source);
    expect((await view()).days[0]!.meals[2]!.items[0]!.options[0]!.grams).toBe(70);
    await expect(importMeal(other, draft.days[0]!.meals[2]!.id, source)).rejects.toThrow(NotFound);

    const weekend = await splitDay(me, draft.days[0]!.id, 0b1100000);
    await importPlan(me, draft.id, template.id, "replace", weekend);
    const after = await view();
    const changed = after.days.find((d) => d.id === weekend)!;
    expect(changed.meals.flatMap((m) => m.items)).toHaveLength(1);
    expect(after.days.find((d) => d.id !== weekend)!.meals[0]!.items.length).toBe(3);
  });
  it("alimento a evitar desde el catálogo y energía en las desviaciones", async () => {
    await avoidFood(me, patientId, a);
    expect((await listTips(me, patientId)).map((t) => [t.kind, t.title])).toContainEqual(["AVOID", "Editor A"]);
    await expect(avoidFood(other, patientId, a)).rejects.toThrow(NotFound);
    expect(deviations({ energy_kcal: 130 } as never, { energy_kcal: 100 } as never)).toEqual(["más energía"]);
  });
  it("plantillas de ejemplo una sola vez", async () => {
    await db.food.create({ data: { name: "Manzana", searchName: "manzana" } });
    await addStarterTemplates(me);
    expect(await db.mealPlan.count({ where: { professionalId: me, name: { startsWith: "Ejemplo:" } } })).toBe(3);
    await expect(addStarterTemplates(me)).rejects.toThrow(UserError);
  });
});
