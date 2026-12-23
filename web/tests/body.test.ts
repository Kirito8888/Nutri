import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today } from "@/lib/dates";
import { bodyFat, durninWomersley, jacksonPollock3, siri } from "@/lib/nutrition/body";
import { registerProfessional } from "@/server/accounts";
import { ensureCatalog } from "@/server/catalog";
import { db } from "@/server/db";
import { UserError } from "@/server/errors";
import { chooseTypes, fatEstimates, importMeasurements, listMeasurements, measureRanges, outOfRange, recordMeasurements, saveBodyFat, setRange, visibleTypes } from "@/server/measurements";
import { createPatient, getPatient, setLastPeriod } from "@/server/patients";

let me = "", patientId = "";
beforeAll(async () => {
  await ensureCatalog();
  const user = await registerProfessional({ name: "m", email: "med@racio.test", password: randomUUID() });
  me = (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  patientId = (await createPatient(me, { name: "Bea Ejemplo", sex: "FEMALE", birthDate: "1996-01-01", country: "España" })).id;
});
afterAll(() => db.$disconnect());

describe("composición corporal", () => {
  it("ecuaciones", () => {
    expect(siri(1.05)).toBeCloseTo(21.43, 2);
    expect(durninWomersley("MALE", 25, 40)).toBeCloseTo(siri(1.1631 - 0.0632 * Math.log10(40)), 9);
    expect(jacksonPollock3("MALE", 30, 45)).toBeCloseTo(siri(1.10938 - 0.0372015 + 0.00324 - 0.007722), 6);
    expect(bodyFat("FEMALE", 30, { sf_triceps: 15 })).toEqual([]);
  });
  it("estima con los pliegues y lo registra", async () => {
    await recordMeasurements(me, patientId, today(), { sf_triceps: 15, sf_biceps: 8, sf_subscapular: 14, sf_suprailiac: 16, sf_thigh: 22, weight: 60 });
    const list = await fatEstimates(me, patientId);
    expect(list.map((e) => e.key)).toEqual(["durnin", "jackson3"]);
    await saveBodyFat(me, patientId, "durnin");
    const saved = (await listMeasurements(me, patientId)).find((m) => m.typeCode === "body_fat")!;
    expect(saved.equation).toContain("Durnin");
    await expect(saveBodyFat(me, patientId, "otra")).rejects.toThrow(UserError);
  });
  it("selección de medidas, rangos e importación", async () => {
    expect((await visibleTypes(me)).length).toBeGreaterThan(50);
    await chooseTypes(me, ["waist"]);
    expect((await visibleTypes(me)).map((t) => t.code).sort()).toEqual(["height", "waist", "weight"]);
    await setRange(me, "glucose", 70, 100);
    expect(outOfRange(await measureRanges(me), "glucose", 120)).toBe("alto");
    await expect(setRange(me, "glucose", 100, 70)).rejects.toThrow(UserError);
    await setRange(me, "glucose", null, null);
    expect(await measureRanges(me)).toEqual({});
    expect(await importMeasurements(me, patientId, "Fecha;Peso;Cintura\n01/03/2026;61,5;70\n02/03/2026;;\n")).toBe(1);
    expect((await listMeasurements(me, patientId)).find((m) => m.measuredOn === "2026-03-01" && m.typeCode === "weight")!.value).toBe(61.5);
    await expect(importMeasurements(me, patientId, "Peso\n60")).rejects.toThrow("fecha");
  });
  it("embarazo", async () => {
    await setLastPeriod(me, patientId, addDays(today(), -100));
    expect((await getPatient(me, patientId)).lastPeriodOn).not.toBeNull();
    await expect(setLastPeriod(me, patientId, "2000-01-01")).rejects.toThrow(UserError);
    await setLastPeriod(me, patientId, null);
  });
});
