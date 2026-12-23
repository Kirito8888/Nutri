import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { partialSum, scale, sum } from "@/lib/nutrition/nutrients";
import { registerProfessional } from "@/server/accounts";
import { ensureCatalog } from "@/server/catalog";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { fromCsv, fromFdc, importFoods, listFoodSources, parseCsv, removeFoodSource } from "@/server/food-import";
import { createFood, getFood, listFoods, updateFood } from "@/server/foods";
import { referencesFor, referenceSources, saveOwnReference, OWN_LABEL } from "@/server/references";

let me = "", other = "";
beforeAll(async () => {
  await ensureCatalog();
  await ensureCatalog(); // repetir no duplica
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("nut@racio.test");
  other = await id("nut2@racio.test");
});
afterAll(() => db.$disconnect());

const info = { name: "Base de prueba", version: "1", license: "Dominio público", attribution: "Inventada para pruebas" };

describe("nutrientes y bases", () => {
  it("suma sin inventar ceros, también con planes antiguos", () => {
    const a = scale({ protein: 10, iron: 2 }, 200);
    const old = { energy_kcal: 100, protein: 5 } as never;
    expect(sum([a, old]).protein).toBe(25);
    expect(sum([a, old]).iron).toBeNull();
    expect(partialSum([a, old], "iron")).toEqual({ value: 4, missing: 1 });
    expect(partialSum([old], "iron")).toEqual({ value: null, missing: 1 });
  });
  it("lee CSV y FoodData Central", () => {
    expect(parseCsv('a;b\r\n"x;""y""";2\r\n')).toEqual([["a", "b"], ['x;"y"', "2"]]);
    const [food] = fromCsv("id;nombre;grupo;Energía;Hierro;vit_c\n7;Lenteja rara;Legumbres;115,5;3,3;\n");
    expect(food).toMatchObject({ externalId: "7", group: "Legumbres", values: { energy_kcal: 115.5, iron: 3.3 } });
    expect(food!.values.vit_c).toBeUndefined();
    expect(() => fromCsv("nombre\nx")).toThrow(UserError);
    const [fdc] = fromFdc({ SRLegacyFoods: [{ fdcId: 1, description: "Oats", foodCategory: { description: "Cereals" }, foodNutrients: [{ nutrient: { number: "208" }, amount: 379 }, { nutrient: { number: "303" }, amount: 4.2 }, { nutrient: { number: "999" }, amount: 1 }], foodPortions: [{ amount: 1, modifier: "cup", gramWeight: 81 }] }] });
    expect(fdc).toMatchObject({ values: { energy_kcal: 379, iron: 4.2 }, measures: [{ name: "cup", grams: 81 }] });
    expect(() => fromFdc({})).toThrow(UserError);
  });
  it("importa sin duplicar, filtra, ordena y retira", async () => {
    const rows = fromCsv("id,nombre,energia,hierro\n1,Zanahoria importada,40,0.3\n2,Berberecho importado,48,24\n3,Aire importado,1,\n");
    await expect(importFoods(me, { ...info, license: "" }, rows)).rejects.toThrow(UserError);
    expect(await importFoods(me, info, rows)).toEqual({ added: 3, updated: 0 });
    expect(await importFoods(me, info, rows)).toEqual({ added: 0, updated: 3 });
    const source = (await listFoodSources(me)).find((s) => s.name === info.name);
    const byIron = await listFoods(me, "importad", "iron", { sourceId: source!.id });
    expect(byIron.map((f) => f.name)).toEqual(["Berberecho importado", "Zanahoria importada", "Aire importado"]);
    expect((await listFoods(me, "importado berbe")).length).toBe(1);
    expect((await listFoods(other, "importad")).length).toBe(0);
    await expect(updateFood(me, byIron[0]!.id, { name: "x", supplement: false, per100g: {} })).rejects.toThrow(NotFound);
    await removeFoodSource(me, source!.id);
    expect((await listFoods(me, "importad")).length).toBe(0);
  });
  it("edita un alimento propio con micronutrientes", async () => {
    const food = await createFood(me, { name: "Propio editable", supplement: false, per100g: { protein: 1 } });
    await updateFood(me, food.id, { name: "Propio editado", supplement: true, per100g: { protein: 2, vit_c: 50 } });
    expect(await getFood(me, food.id)).toMatchObject({ name: "Propio editado", kind: "SUPPLEMENT", per100g: { protein: 2, vit_c: 50, iron: null } });
    await expect(updateFood(other, food.id, { name: "x", supplement: false, per100g: {} })).rejects.toThrow(NotFound);
  });
  it("referencias europeas y propias", async () => {
    expect((await referencesFor(me, "FEMALE", 30)).iron!.amount).toBe(14);
    await saveOwnReference(me, { nutrientCode: "iron", sex: "FEMALE", ageMinYears: 19, ageMaxYears: 50, amount: 18, upperLimit: 40 });
    expect(await referenceSources(me)).toContain(OWN_LABEL);
    expect((await referencesFor(me, "FEMALE", 30, OWN_LABEL)).iron).toEqual({ amount: 18, upper: 40 });
    expect((await referencesFor(me, "FEMALE", 30, OWN_LABEL)).calcium!.amount).toBe(800);
    expect((await referencesFor(other, "FEMALE", 30, OWN_LABEL)).iron!.amount).toBe(14);
  });
});
