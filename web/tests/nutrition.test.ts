import { describe, expect, it } from "vitest";
import { dayState, mealOnTarget } from "@/lib/nutrition/compliance";
import { energyPlan } from "@/lib/nutrition/energy";
import { ageOn, bmi, bmrEquations } from "@/lib/nutrition/equations";
import { scale, sum } from "@/lib/nutrition/nutrients";

const woman = { sex: "FEMALE" as const, weightKg: 70, heightCm: 165, ageYears: 30 };

describe("cálculo", () => {
  it("metabolismo basal", () => {
    expect(bmrEquations.mifflin.bmr(woman)).toBeCloseTo(1420.25);
    expect(bmrEquations.mifflin.bmr({ ...woman, sex: "MALE" })).toBeCloseTo(1586.25);
    expect(bmrEquations.harrisRevised.bmr(woman)).toBeCloseTo(1476.153);
  });
  it("objetivo y gramos", () => {
    const r = energyPlan({ ...woman, equation: "mifflin", activityFactor: 1.4, adjustmentKcal: -300, carbPct: 45, proteinPct: 25, fatPct: 30 });
    expect(r.targetKcal).toBeCloseTo(1688.35);
    expect(r.grams.protein).toBeCloseTo(105.52, 1);
    expect(r.grams.fat).toBeCloseTo(56.28, 1);
  });
  it("rechaza menores, macros que no suman 100 y objetivos negativos", () => {
    const base = { ...woman, equation: "mifflin" as const, activityFactor: 1.4, adjustmentKcal: 0, carbPct: 45, proteinPct: 25, fatPct: 30 };
    expect(() => energyPlan({ ...base, ageYears: 17 })).toThrow();
    expect(() => energyPlan({ ...base, fatPct: 40 })).toThrow();
    expect(() => energyPlan({ ...base, adjustmentKcal: -5000 })).toThrow();
  });
  it("edad e IMC", () => {
    expect(ageOn("1990-12-23", "2026-12-22")).toBe(35);
    expect(ageOn("1990-12-22", "2026-12-22")).toBe(36);
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
  });
  it("un dato desconocido no cuenta como cero", () => {
    const a = scale({ energy_kcal: 100, protein: 10, carbohydrate: 0, fat: 0, fiber: null }, 50);
    expect(a.energy_kcal).toBe(50);
    expect(sum([a, a]).fiber).toBeNull();
    expect(sum([a, a]).protein).toBe(10);
  });
  it("cumplimiento", () => {
    expect(mealOnTarget("AS_PLANNED")).toBe(true);
    expect(mealOnTarget("SKIPPED")).toBe(false);
    expect(dayState(5, [])).toBe("none");
    expect(dayState(5, Array(5).fill({ onTarget: true }))).toBe("ok");
    expect(dayState(4, [{ onTarget: true }, { onTarget: true }])).toBe("changed");
    expect(dayState(4, [{ onTarget: false }, { onTarget: true }])).toBe("off");
  });
});
