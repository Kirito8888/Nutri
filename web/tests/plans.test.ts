import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { today, weekdayBit } from "@/lib/dates";
import { equivalentGrams } from "@/lib/nutrition/equivalents";
import { upgradeSnapshot } from "@/lib/snapshot";
import { maskLabel } from "@/lib/week";
import { registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { logMeal, mealsOn } from "@/server/diary";
import { NotFound, UserError } from "@/server/errors";
import { createFood } from "@/server/foods";
import { addToList, createList, listEquivalentLists } from "@/server/lists";
import { createPatient } from "@/server/patients";
import {
  addAlternative, addFromList, addLine, cancelScheduled, currentPublication, deleteTemplate, getDraft, getPlan, importPlan,
  listScheduled, publishPlan, removeOption, saveAsTemplate, saveMeal, setQuantity, splitDay, toView, zonedMidnight,
} from "@/server/plans";
import { addIngredient, saveRecipe } from "@/server/recipes";
import { addTip } from "@/server/tips";

let me = "", other = "", patientId = "", rice = "", pasta = "", recipeId = "";
const macros = (energy_kcal: number, protein: number, carbohydrate: number, fat: number) => ({ energy_kcal, protein, carbohydrate, fat, fiber: 1 });
const view = async () => toView(await getDraft(me, patientId));

beforeAll(async () => {
  for (const [code, unit] of [["energy_kcal", "kcal"], ["protein", "g"], ["carbohydrate", "g"], ["fat", "g"], ["fiber", "g"]] as const) {
    await db.nutrient.upsert({ where: { code }, update: {}, create: { code, name: code, group: "MACRO", unit } });
  }
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("e@racio.test");
  other = await id("f@racio.test");
  patientId = (await createPatient(me, { name: "Nora Ejemplo", sex: "FEMALE", birthDate: "1991-03-03", country: "España" })).id;
  rice = (await createFood(me, { name: "Arroz de prueba", supplement: false, per100g: macros(130, 3, 28, 0.3), measureName: "taza", measureGrams: 150 })).id;
  pasta = (await createFood(me, { name: "Pasta de prueba", supplement: false, per100g: macros(160, 6, 31, 1) })).id;
  recipeId = await saveRecipe(me, null, { name: "Arroz con pasta", servings: 2 });
  await addIngredient(me, recipeId, rice, 200);
  await addIngredient(me, recipeId, pasta, 100);
});
afterAll(() => db.$disconnect());

describe("planes", () => {
  it("cálculos pequeños", () => {
    expect(maskLabel(127)).toBe("Todos los días");
    expect(maskLabel(31)).toBe("Lun–Vie");
    expect(maskLabel(96)).toBe("Sáb, Dom");
    const original = { energy_kcal: 260, protein: 6, carbohydrate: 56, fat: 0, fiber: null };
    expect(equivalentGrams(original, { ...macros(160, 6, 31, 1) }, "ENERGY")).toBe(163);
    expect(equivalentGrams(original, { ...macros(160, 6, 31, 1) }, "FAT")).toBeNull();
    expect(zonedMidnight("2027-07-01", "Europe/Madrid").toISOString()).toBe("2027-06-30T22:00:00.000Z");
    expect(zonedMidnight("2027-01-15", "Europe/Madrid").toISOString()).toBe("2027-01-14T23:00:00.000Z");
  });

  it("raciones de receta, medidas caseras y alternativas que se recalculan", async () => {
    const mealId = (await view()).days[0]!.meals[0]!.id;
    await addLine(me, mealId, { type: "recipe", id: recipeId }, 1);
    let line = (await view()).days[0]!.meals[0]!.items[0]!;
    expect(line.options[0]!.grams).toBe(150);
    expect(line.options[0]!.nutrients.energy_kcal).toBe(210);
    const measure = (await db.foodMeasure.findFirstOrThrow({ where: { foodId: rice } })).id;
    await addLine(me, mealId, { type: "food", id: rice }, 2, measure);
    line = (await view()).days[0]!.meals[0]!.items[1]!;
    expect(line.options[0]!.grams).toBe(300);
    await addAlternative(me, line.id, pasta, "CARBOHYDRATE");
    await setQuantity(me, line.id, 1);
    line = (await view()).days[0]!.meals[0]!.items[1]!;
    expect(line.options[1]!.grams).toBe(Math.round(((28 * 1.5) / 31) * 100));
    // El total del día cuenta solo la opción principal.
    expect((await view()).days[0]!.totals.energy_kcal).toBe(210 + 195);
    await removeOption(me, line.options[1]!.optionId);
    await createList(me, "Cereales");
    const listId = (await listEquivalentLists(me))[0]!.id;
    await addToList(me, listId, pasta);
    expect(await addFromList(me, line.id, listId, "ENERGY")).toBe(1);
    await expect(addFromList(me, line.id, listId, "ENERGY")).rejects.toThrow(UserError);
  });

  it("otro profesional no toca nada", async () => {
    const plan = await view();
    const meal = plan.days[0]!.meals[0]!;
    await expect(getPlan(other, plan.id)).rejects.toThrow(NotFound);
    await expect(addLine(other, meal.id, { type: "food", id: rice }, 10)).rejects.toThrow(NotFound);
    await expect(setQuantity(other, meal.items[0]!.id, 2)).rejects.toThrow(NotFound);
    await expect(removeOption(other, meal.items[0]!.options[0]!.optionId)).rejects.toThrow(NotFound);
    await expect(splitDay(other, plan.days[0]!.id, 96)).rejects.toThrow(NotFound);
    await expect(saveMeal(other, { dayId: plan.days[0]!.id, name: "x", timeMin: 1 })).rejects.toThrow(NotFound);
    await expect(addIngredient(other, recipeId, rice, 10)).rejects.toThrow(NotFound);
    await expect(addAlternative(other, meal.items[0]!.id, pasta, "ENERGY")).rejects.toThrow(NotFound);
  });

  it("separar días, plantillas e importar", async () => {
    let plan = await view();
    await splitDay(me, plan.days[0]!.id, 96);
    plan = await view();
    expect(plan.days.map((d) => d.mask).sort()).toEqual([31, 96].sort());
    expect(plan.days[1]!.meals[0]!.items).toHaveLength(2);
    const template = await saveAsTemplate(me, plan.id, "Base");
    await expect(importPlan(other, plan.id, template.id, "replace")).rejects.toThrow(NotFound);
    await importPlan(me, plan.id, template.id, "append");
    expect((await view()).days[0]!.meals[0]!.items).toHaveLength(4);
    await importPlan(me, plan.id, template.id, "replace");
    expect((await view()).days[0]!.meals[0]!.items).toHaveLength(2);
    await deleteTemplate(me, template.id);
    expect((await view()).days).toHaveLength(2);
  });

  it("publicar ahora, programar y diario con la semana", async () => {
    await addTip(me, patientId, "AVOID", "Refrescos");
    await publishPlan(me, patientId);
    await publishPlan(me, patientId, "2099-01-01");
    expect(await listScheduled(me, patientId)).toHaveLength(1);
    await expect(publishPlan(me, patientId, "2000-01-01")).rejects.toThrow(UserError);
    const pub = (await currentPublication(patientId))!;
    expect(pub.snapshot.tips[0]!.title).toBe("Refrescos");
    expect(Object.values(pub.snapshot.recipes)[0]!.ingredients).toHaveLength(2);
    const todays = pub.snapshot.days.find((d) => d.mask & weekdayBit(today()))!;
    await logMeal({ id: patientId, canLogDiary: true }, todays.meals[0]!.id, "AS_PLANNED");
    expect((await mealsOn(patientId, today()))[0]!.items).toHaveLength(2);
    const [scheduled] = await listScheduled(me, patientId);
    await expect(cancelScheduled(other, scheduled!.id)).rejects.toThrow(NotFound);
    await cancelScheduled(me, scheduled!.id);
  });

  it("las publicaciones antiguas se siguen leyendo", () => {
    const old = { name: "Plan", target: null, meals: [{ id: "m", name: "Desayuno", timeMin: 480, totals: macros(1, 1, 1, 1), items: [{ id: "i", foodId: "f", name: "Pan", grams: 40, nutrients: macros(1, 1, 1, 1) }] }] };
    const s = upgradeSnapshot(old);
    expect(s.days[0]!.mask).toBe(127);
    expect(s.days[0]!.meals[0]!.items[0]!.options[0]!.label).toBe("40 g");
  });
});
