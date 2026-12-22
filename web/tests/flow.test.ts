import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { today } from "@/lib/dates";
import { acceptInvite, registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { logMeal, mealsOn, monthSummary, undoMeal } from "@/server/diary";
import { saveEnergyPlan } from "@/server/energy";
import { NotFound, UserError } from "@/server/errors";
import { listMeasurements, recordMeasurements } from "@/server/measurements";
import { createPatient, getPatient, invitePatient, listPatients } from "@/server/patients";
import { addFood, currentPublication, getDraft, publishPlan, removeItem } from "@/server/plans";

let proA = "", proB = "", patientId = "", foodA = "", mealId = "", itemId = "";

beforeAll(async () => {
  for (const [code, unit] of [["energy_kcal", "kcal"], ["protein", "g"], ["carbohydrate", "g"], ["fat", "g"], ["fiber", "g"]] as const) {
    await db.nutrient.upsert({ where: { code }, update: {}, create: { code, name: code, group: "MACRO", unit } });
  }
  await db.measurementType.upsert({ where: { code: "weight" }, update: {}, create: { code: "weight", name: "Peso", unit: "kg", group: "BASIC", minValue: 20, maxValue: 350 } });
  await db.measurementType.upsert({ where: { code: "height" }, update: {}, create: { code: "height", name: "Altura", unit: "cm", group: "BASIC", minValue: 40, maxValue: 250 } });
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  proA = await id("a@racio.test");
  proB = await id("b@racio.test");
  patientId = (await createPatient(proA, { name: "Lucía Ejemplo", sex: "FEMALE", birthDate: "1996-01-10", country: "España", email: "lucia@racio.test" })).id;
  foodA = (await db.food.create({ data: { professionalId: proA, name: "Avena", searchName: "avena", nutrients: { create: [{ nutrientCode: "energy_kcal", valuePer100g: 375 }] } } })).id;
});
afterAll(() => db.$disconnect());

describe("recorrido principal y permisos", () => {
  it("un profesional no ve ni toca lo de otro", async () => {
    await expect(getPatient(proB, patientId)).rejects.toThrow(NotFound);
    await expect(listMeasurements(proB, patientId)).rejects.toThrow(NotFound);
    await expect(getDraft(proB, patientId)).rejects.toThrow(NotFound);
    await expect(publishPlan(proB, patientId)).rejects.toThrow(NotFound);
    expect(await listPatients(proB)).toHaveLength(0);
    expect(await listPatients(proA, "LUCIA")).toHaveLength(1);
  });

  it("medidas y energía", async () => {
    await expect(recordMeasurements(proA, patientId, today(), { weight: 5 })).rejects.toThrow(UserError);
    await expect(saveEnergyPlan(proA, patientId, { equation: "mifflin", activityFactor: 1.4, adjustmentKcal: 0, carbPct: 45, proteinPct: 25, fatPct: 30 })).rejects.toThrow(UserError);
    await recordMeasurements(proA, patientId, today(), { weight: 70, height: 165 });
    const plan = await saveEnergyPlan(proA, patientId, { equation: "mifflin", activityFactor: 1.4, adjustmentKcal: 0, carbPct: 45, proteinPct: 25, fatPct: 30 });
    expect(plan.targetKcal).toBeGreaterThan(1900);
  });

  it("plan, publicación y permisos sobre líneas", async () => {
    const plan = await getDraft(proA, patientId);
    mealId = plan.days[0]!.meals[0]!.id;
    await expect(publishPlan(proA, patientId)).rejects.toThrow(UserError);
    await expect(addFood(proB, mealId, foodA, 60)).rejects.toThrow(NotFound);
    await addFood(proA, mealId, foodA, 60);
    itemId = (await getDraft(proA, patientId)).days[0]!.meals[0]!.items[0]!.id;
    await expect(removeItem(proB, itemId)).rejects.toThrow(NotFound);
    await publishPlan(proA, patientId);
    const pub = await currentPublication(patientId);
    expect(pub!.snapshot.days[0]!.meals).toHaveLength(1);
    expect(pub!.snapshot.days[0]!.meals[0]!.totals.energy_kcal).toBe(225);
  });

  it("lo publicado no cambia al editar el borrador", async () => {
    await removeItem(proA, itemId);
    expect((await currentPublication(patientId))!.snapshot.days[0]!.meals[0]!.items).toHaveLength(1);
  });

  it("la invitación sirve una sola vez", async () => {
    const url = await invitePatient(proA, patientId, "http://localhost:3000");
    const token = url.split("/").pop()!;
    const user = await acceptInvite(token, randomUUID());
    expect(user.role).toBe("PATIENT");
    await expect(acceptInvite(token, randomUUID())).rejects.toThrow(UserError);
  });

  it("el paciente marca la comida y el profesional la ve", async () => {
    const me = { id: patientId, canLogDiary: true };
    await expect(logMeal({ ...me, canLogDiary: false }, mealId, "AS_PLANNED")).rejects.toThrow(UserError);
    await logMeal(me, mealId, "AS_PLANNED");
    await logMeal(me, mealId, "AS_PLANNED");
    const meals = await mealsOn(patientId, today());
    expect(meals).toHaveLength(1);
    expect(meals[0]!.items.map((i) => i.name)).toEqual(["Avena"]);
    expect((await monthSummary(proA, patientId, today().slice(0, 7))).get(today())).toBe("ok");
    await expect(monthSummary(proB, patientId, today().slice(0, 7))).rejects.toThrow(NotFound);
    await expect(undoMeal({ id: "otro", canLogDiary: true }, meals[0]!.id)).rejects.toThrow(NotFound);
    await logMeal(me, mealId, "SKIPPED");
    expect((await mealsOn(patientId, today()))[0]!.items).toHaveLength(0);
  });
});
