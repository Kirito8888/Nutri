import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { energyNeeds, exerciseKcalPerDay, macrosFromPerKg } from "@/lib/nutrition/energy";
import { bmrEquations, eer, pregnancy, referenceWeights } from "@/lib/nutrition/equations";
import { today } from "@/lib/dates";
import { registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { currentEnergyPlan, deleteEnergyPlan, energyPlans, saveEnergyPlan } from "@/server/energy";
import { NotFound, UserError } from "@/server/errors";
import { recordMeasurements } from "@/server/measurements";
import { createPatient } from "@/server/patients";
import { getDraft, planSnapshot, setDayTarget, splitDay } from "@/server/plans";

const man = { sex: "MALE" as const, weightKg: 80, heightCm: 180, ageYears: 40, fatFreeMassKg: 64 };
const woman = { sex: "FEMALE" as const, weightKg: 60, heightCm: 165, ageYears: 25 };

describe("ecuaciones", () => {
  it("basales con casos calculados a mano", () => {
    expect(bmrEquations.mifflin.bmr(man)).toBeCloseTo(1730, 6);
    expect(bmrEquations.harrisOriginal.bmr(man)).toBeCloseTo(66.473 + 1100.128 + 900.594 - 270.2, 3);
    expect(bmrEquations.harrisRevised.bmr(woman)).toBeCloseTo(447.593 + 554.82 + 511.17 - 108.25, 3);
    expect(bmrEquations.schofield.bmr(man)).toBeCloseTo(11.472 * 80 + 873.1, 6);
    expect(bmrEquations.schofield.bmr(woman)).toBeCloseTo(14.818 * 60 + 486.6, 6);
    expect(bmrEquations.schofield.bmr({ ...man, ageYears: 60 })).toBeCloseTo(11.711 * 80 + 587.7, 6);
    expect(bmrEquations.katch.bmr(man)).toBeCloseTo(370 + 21.6 * 64, 6);
    expect(bmrEquations.cunningham.bmr(man)).toBe(1908);
    expect(() => bmrEquations.katch.bmr(woman)).toThrow("masa libre");
  });
  it("EER, ejercicio, g/kg, peso de referencia y embarazo", () => {
    expect(eer(man, "active")).toBeCloseTo(662 - 381.2 + 1.25 * (1272.8 + 971.28), 3);
    expect(eer(woman, "sedentary")).toBeCloseTo(354 - 172.75 + (561.6 + 1197.9), 3);
    expect(exerciseKcalPerDay([{ name: "Correr", met: 8, minutes: 60, perWeek: 7 }], 80)).toBe(640);
    const met = energyNeeds({ ...man, equation: "mifflin", method: "MET", activityFactor: 1.2, adjustmentKcal: -500, activities: [{ name: "x", met: 8, minutes: 60, perWeek: 7 }] });
    expect(met.targetKcal).toBeCloseTo(1730 * 1.2 + 640 - 500, 6);
    const m = macrosFromPerKg(2000, 80, 2, 1);
    expect([m.proteinPct, m.fatPct, m.carbPct]).toEqual([32, 36, 32]);
    expect(() => macrosFromPerKg(800, 80, 2, 2)).toThrow();
    expect(referenceWeights("MALE", 180).devine).toBeCloseTo(75.2, 6);
    expect(referenceWeights("FEMALE", 165).hamwi).toBeCloseTo(57.1, 6);
    expect(pregnancy("2026-01-01", "2026-04-09")).toEqual({ week: 14, trimester: 2 });
    expect(pregnancy("2025-01-01", "2026-04-09")).toBeNull();
  });
});

let me = "", patientId = "", other = "";
beforeAll(async () => {
  for (const code of ["weight", "height", "body_fat"]) {
    await db.measurementType.upsert({ where: { code }, update: {}, create: { code, name: code, group: "BASIC", unit: "u" } });
  }
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("kcal@racio.test");
  other = await id("kcal2@racio.test");
  patientId = (await createPatient(me, { name: "Teo Ejemplo", sex: "MALE", birthDate: "1986-01-01", country: "España" })).id;
  await recordMeasurements(me, patientId, today(), { weight: 80, height: 180, body_fat: 20 });
});
afterAll(() => db.$disconnect());

describe("planificaciones", () => {
  const base = { equation: "cunningham" as const, activityFactor: 1.5, adjustmentKcal: 0, carbPct: 50, proteinPct: 20, fatPct: 30 };
  it("guarda varias por nombre, usa la masa libre de grasa y las asigna a días", async () => {
    const general = await saveEnergyPlan(me, patientId, base);
    expect(general.bmrKcal).toBeCloseTo(500 + 22 * 64, 6);
    const again = await saveEnergyPlan(me, patientId, { ...base, adjustmentKcal: -200 });
    expect(again.id).toBe(general.id);
    const training = await saveEnergyPlan(me, patientId, { ...base, name: "Entreno", activityFactor: 1.9, carbPct: undefined, proteinPct: undefined, fatPct: undefined, proteinPerKg: 2, fatPerKg: 1, fiberG: 30 });
    expect(training.fiberG).toBe(30);
    expect((await energyPlans(me, patientId)).map((p) => p.name).sort()).toEqual(["Entreno", "General"]);
    expect((await currentEnergyPlan(me, patientId))!.name).toBe("General");

    const draft = await getDraft(me, patientId);
    const weekend = await splitDay(me, draft.days[0]!.id, 0b1100000);
    await setDayTarget(me, weekend, training.id);
    const snap = await planSnapshot(me, draft.id);
    expect(snap.days.find((d) => d.mask === 0b1100000)!.target!.kcal).toBeCloseTo(training.targetKcal, 6);
    expect(snap.days.find((d) => d.mask !== 0b1100000)!.target).toBeUndefined();
    await expect(setDayTarget(other, weekend, training.id)).rejects.toThrow(NotFound);
    await expect(deleteEnergyPlan(other, training.id)).rejects.toThrow(NotFound);
    await deleteEnergyPlan(me, training.id);
    expect((await getDraft(me, patientId)).days.every((d) => d.energyPlanId === null)).toBe(true);
  });
  it("como máximo siete y con macros que sumen 100", async () => {
    await expect(saveEnergyPlan(me, patientId, { ...base, fatPct: 40 })).rejects.toThrow(UserError);
    for (let i = 0; i < 6; i++) await saveEnergyPlan(me, patientId, { ...base, name: `P${i}` });
    await expect(saveEnergyPlan(me, patientId, { ...base, name: "Octava" })).rejects.toThrow("7");
  });
});
