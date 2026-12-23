// Datos de referencia que toda base necesita, también las creadas con versiones anteriores.
import { CATALOG } from "@/lib/nutrition/nutrients";
import { MEASUREMENT_TYPES } from "@/lib/measurement-types";
import { randomUUID } from "node:crypto";
import off from "../../prisma/data/openfoodfacts.json";
import usda from "../../prisma/data/usda.json";
import { normalize } from "@/lib/text";
import { db } from "./db";

// Valores de referencia de nutrientes para adultos del Reglamento (UE) 1169/2011, anexo XIII,
// leídos el 2026-12-23 en legislation.gov.uk (versión conservada en el Reino Unido).
export const EU_SOURCE = "UE 1169/2011";
const EU: [string, number][] = [
  ["vit_a", 800], ["vit_d", 5], ["vit_e", 12], ["vit_k", 75], ["vit_c", 80], ["thiamin", 1.1], ["riboflavin", 1.4], ["niacin", 16],
  ["vit_b6", 1.4], ["folate", 200], ["vit_b12", 2.5], ["pantothenic", 6], ["potassium", 2000], ["calcium", 800], ["phosphorus", 700],
  ["magnesium", 375], ["iron", 14], ["zinc", 10], ["copper", 1], ["manganese", 2], ["selenium", 55], ["iodine", 150],
];

// Alimentos comunes que vienen con la aplicación (prisma/data/LICENCIAS.md). Solo se añaden
// los que falten: nada de lo que ya hay se toca.
const BUNDLED = [
  { code: "comun:usda-sr", name: "USDA SR Legacy", version: "2018-04", license: "Dominio público (CC0)", attribution: "U.S. Department of Agriculture, FoodData Central", foods: usda },
  { code: "comun:openfoodfacts", name: "Open Food Facts", version: "2026-12", license: "ODbL 1.0", attribution: "Colaboradores de Open Food Facts (openfoodfacts.org)", foods: off },
];
type Bundled = { id: string; name: string; group: string; values: Record<string, number>; measures: (string | number)[][] };

export async function ensureFoods() {
  for (const { foods, code, ...info } of BUNDLED) {
    const source = await db.foodSource.upsert({ where: { code }, update: info, create: { code, ...info } });
    const present = new Set((await db.food.findMany({ where: { sourceId: source.id }, select: { externalId: true } })).map((f) => f.externalId));
    const missing = (foods as unknown as Bundled[]).filter((f) => !present.has(f.id)).map((f) => ({ ...f, key: randomUUID() }));
    if (!missing.length) continue;
    await db.$transaction([
      db.food.createMany({ data: missing.map((f) => ({ id: f.key, sourceId: source.id, externalId: f.id, name: f.name, searchName: normalize(f.name), foodGroup: f.group })) }),
      db.foodNutrient.createMany({ data: missing.flatMap((f) => Object.entries(f.values).map(([nutrientCode, valuePer100g]) => ({ foodId: f.key, nutrientCode, valuePer100g }))) }),
      db.foodMeasure.createMany({ data: missing.flatMap((f) => f.measures.map(([name, grams]) => ({ foodId: f.key, name: String(name), grams: Number(grams) }))) }),
    ]);
  }
}

export async function ensureCatalog() {
  for (const [i, [code, name, group, unit, minValue, maxValue]] of MEASUREMENT_TYPES.entries()) {
    const data = { name, group, unit, minValue, maxValue, sortOrder: i };
    await db.measurementType.upsert({ where: { code }, update: data, create: { code, ...data } });
  }
  for (const [i, [code, name, unit, group]] of CATALOG.entries()) {
    const data = { name, unit, group, sortOrder: i };
    await db.nutrient.upsert({ where: { code }, update: data, create: { code, ...data } });
  }
  for (const [nutrientCode, amount] of EU) {
    for (const sex of ["FEMALE", "MALE"] as const) {
      const key = { source: EU_SOURCE, nutrientCode, sex, ageMinYears: 18 };
      await db.nutrientReference.upsert({ where: { source_nutrientCode_sex_ageMinYears: key }, update: { amount, ageMaxYears: 120 }, create: { ...key, amount, ageMaxYears: 120 } });
    }
  }
}
