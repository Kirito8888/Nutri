import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import off from "../prisma/data/openfoodfacts.json";
import usda from "../prisma/data/usda.json";
import { addDays, today } from "@/lib/dates";
import { bmrEquations, lifeStage, referenceWeights } from "@/lib/nutrition/equations";
import { energyNeeds } from "@/lib/nutrition/energy";
import { childBmiCategory, lms, percentile, valueAt, zScore } from "@/lib/nutrition/growth";
import { NUTRIENTS } from "@/lib/nutrition/nutrients";
import { measure, show, toMetric, water } from "@/lib/units";
import { registerProfessional } from "@/server/accounts";
import { ensureCatalog, ensureFoods } from "@/server/catalog";
import { db } from "@/server/db";
import { saveEnergyPlan } from "@/server/energy";
import { UserError } from "@/server/errors";
import { listFoods } from "@/server/foods";
import { growth } from "@/server/growth";
import { recordMeasurements } from "@/server/measurements";
import { createPatient, setLactation, setLastPeriod } from "@/server/patients";
import { savePatientUnits } from "@/server/settings";

let me = "";
beforeAll(async () => {
  await ensureCatalog();
  await ensureFoods();
  const user = await registerProfessional({ name: "c", email: "clinica@racio.test", password: randomUUID() });
  me = (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
});
afterAll(() => db.$disconnect());

const man = { sex: "MALE" as const, weightKg: 75, heightCm: 178, ageYears: 40 };
const woman = { sex: "FEMALE" as const, weightKg: 60, heightCm: 165, ageYears: 30 };

describe("ecuaciones y suplementos", () => {
  it("Henry, Black y Robinson", () => {
    expect(bmrEquations.henry.bmr(man)).toBeCloseTo(14.2 * 75 + 593, 6);
    expect(bmrEquations.henry.bmr(woman)).toBeCloseTo(9.74 * 60 + 694, 6);
    expect(bmrEquations.henry.bmr({ ...woman, ageYears: 72 })).toBeCloseTo(10 * 60 + 577, 6);
    expect(bmrEquations.black.bmr(man)).toBeCloseTo(1.083 * 75 ** 0.48 * 1.78 ** 0.5 * 40 ** -0.13 * 239, 6);
    expect(bmrEquations.black.bmr(woman)).toBeGreaterThan(1200);
    expect(bmrEquations.black.bmr(woman)).toBeLessThan(1600);
    expect(referenceWeights("MALE", 177.8).robinson).toBeCloseTo(52 + 1.9 * 10, 6);
    expect(referenceWeights("FEMALE", 165.1).robinson).toBeCloseTo(49 + 1.7 * 5, 6);
  });
  it("embarazo y lactancia", () => {
    expect(lifeStage(addDays("2026-06-01", -100), null, "2026-06-01")).toBe("PREGNANCY_2");
    expect(lifeStage(null, addDays("2026-06-01", -30), "2026-06-01")).toBe("LACTATION_1");
    expect(lifeStage(null, addDays("2026-06-01", -250), "2026-06-01")).toBe("LACTATION_2");
    expect(lifeStage(null, addDays("2026-06-01", -400), "2026-06-01")).toBeNull();
    const base = { ...woman, equation: "henry" as const, activityFactor: 1.4, adjustmentKcal: 0 };
    expect(energyNeeds({ ...base, lifeStage: "PREGNANCY_3" }).targetKcal - energyNeeds(base).targetKcal).toBeCloseTo(452, 6);
  });
  it("la planificación lo aplica sola y usa el peso previo al embarazo", async () => {
    const p = await createPatient(me, { name: "Gala Ejemplo", sex: "FEMALE", birthDate: "1995-01-01", country: "España" });
    const lmp = addDays(today(), -200);
    await recordMeasurements(me, p.id, addDays(lmp, -10), { weight: 60, height: 165 });
    await recordMeasurements(me, p.id, today(), { weight: 70 });
    await setLastPeriod(me, p.id, lmp);
    const input = { equation: "mifflin" as const, activityFactor: 1.4, adjustmentKcal: 0, carbPct: 50, proteinPct: 20, fatPct: 30 };
    const auto = await saveEnergyPlan(me, p.id, input);
    expect(auto).toMatchObject({ lifeStage: "PREGNANCY_3", weightKg: 60 });
    const none = await saveEnergyPlan(me, p.id, { ...input, name: "Sin", lifeStage: "none" });
    expect(none).toMatchObject({ lifeStage: null, weightKg: 70 });
    await setLastPeriod(me, p.id, null);
    await setLactation(me, p.id, addDays(today(), -10));
    expect((await saveEnergyPlan(me, p.id, input)).lifeStage).toBe("LACTATION_1");
    await expect(setLactation(me, p.id, "2000-01-01")).rejects.toThrow(UserError);
  });
});

describe("crecimiento OMS", () => {
  it("la mediana es el percentil 50 y las tablas cubren 0 a 19 años", () => {
    for (const sex of ["MALE", "FEMALE"] as const) {
      expect(lms(sex, "bmi", 0)).not.toBeNull();
      expect(lms(sex, "height", 228)).not.toBeNull();
      expect(lms(sex, "weight", 121)).toBeNull();
      const p = lms(sex, "height", 24)!;
      expect(zScore(sex, "height", 24, p[1])).toBeCloseTo(0, 6);
      expect(zScore(sex, "weight", 36, valueAt(lms(sex, "weight", 36)!, 2))).toBeCloseTo(2, 6);
    }
    // Valores publicados en las tablas: peso mediano al nacer de un niño, 3,3464 kg.
    expect(lms("MALE", "weight", 0)![1]).toBe(3.3464);
    expect(percentile(0)).toBeCloseTo(50, 3);
    expect(percentile(1.88079)).toBeCloseTo(97, 2);
    expect(zScore("MALE", "weight", 0, 9)!).toBeGreaterThan(3);
    expect(childBmiCategory(2.5, 36)).toBe("Sobrepeso");
    expect(childBmiCategory(1.5, 120)).toBe("Sobrepeso");
    expect(childBmiCategory(-2.5, 120)).toBe("Delgadez");
  });
  it("series de un menor", async () => {
    const birth = addDays(today(), -900);
    const p = await createPatient(me, { name: "Nico Ejemplo", sex: "MALE", birthDate: birth, country: "España" });
    await recordMeasurements(me, p.id, addDays(birth, 2), { weight: 3.4, height: 50 });
    await recordMeasurements(me, p.id, today(), { weight: 13, height: 89 });
    const g = await growth(me, p.id);
    expect(g.series.weight).toHaveLength(2);
    expect(g.summary.map((s) => s.indicator).sort()).toEqual(["bmi", "height", "weight"]);
    expect(g.summary.every((s) => s.percentile > 0 && s.percentile < 100)).toBe(true);
  });
});

describe("unidades", () => {
  it("convierte ida y vuelta", async () => {
    expect(show(1, "kg", "imperial")).toBeCloseTo(2.2046, 3);
    expect(toMetric(show(170, "cm", "imperial"), "cm", "imperial")).toBeCloseTo(170, 9);
    expect(measure(5, "%", "imperial")).toBe("5 %");
    expect(water(1500, "metric")).toBe("1,5 l");
    expect(water(500, "imperial")).toBe("16,9 fl oz");
    const p = await createPatient(me, { name: "Uma Ejemplo", sex: "FEMALE", birthDate: "1990-01-01", country: "España" });
    await savePatientUnits(p.id, "cualquier cosa");
    expect((await db.patient.findUniqueOrThrow({ where: { id: p.id } })).units).toBe("metric");
  });
});

describe("alimentos incluidos", () => {
  it("hay más de 300 con macros completos y valores plausibles", () => {
    expect(usda.length).toBeGreaterThanOrEqual(300);
    for (const f of usda) {
      const v = f.values as Record<string, number>;
      for (const c of ["energy_kcal", "protein", "carbohydrate", "fat"]) expect(v[c], f.name).toBeGreaterThanOrEqual(0);
      expect(Object.keys(v).every((k) => (NUTRIENTS as string[]).includes(k)), f.name).toBe(true);
      expect(v.energy_kcal, f.name).toBeLessThanOrEqual(902);
    }
    expect(new Set(usda.map((f) => f.name)).size).toBe(usda.length);
    expect(off.length).toBeGreaterThan(100);
  });
  it("se cargan una sola vez, se buscan en español y no tocan lo que había", async () => {
    await db.food.create({ data: { name: "Manzana", searchName: "manzana" } });
    const before = await db.food.count();
    await ensureFoods();
    expect(await db.food.count()).toBe(before);
    const lentils = await listFoods(me, "lentejas cocidas");
    expect(lentils.some((f) => f.source === "USDA SR Legacy" && f.per100g.iron! > 0)).toBe(true);
    expect((await listFoods(me, "manzana")).length).toBeGreaterThanOrEqual(2);
  });
});
