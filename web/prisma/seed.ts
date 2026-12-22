// Datos ficticios para probar. Se puede ejecutar varias veces.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { db } from "../src/server/db";
import { registerProfessional } from "../src/server/accounts";
import { normalize } from "../src/lib/text";
import { MEASUREMENT_TYPES } from "../src/lib/measurement-types";

// VALORES DE EJEMPLO: cifras aproximadas por 100 g escritas a mano para probar la
// aplicación. No proceden de una tabla de composición verificada. No usar en consulta.
// [nombre, kcal, proteína, hidratos, grasa, fibra]
const FOODS: [string, number, number, number, number, number | null][] = [
  ["Leche semidesnatada", 47, 3.4, 4.8, 1.6, 0],
  ["Yogur natural", 61, 3.5, 4.7, 3.3, 0],
  ["Pan integral", 250, 9, 43, 3, 7],
  ["Copos de avena", 375, 13, 60, 7, 10],
  ["Plátano", 90, 1.1, 21, 0.3, 2.6],
  ["Manzana", 52, 0.3, 12, 0.2, 2.4],
  ["Pechuga de pollo a la plancha", 165, 31, 0, 3.6, 0],
  ["Merluza al vapor", 90, 19, 0, 1.3, 0],
  ["Huevo cocido", 150, 12.5, 1, 10.5, 0],
  ["Arroz blanco cocido", 130, 2.7, 28, 0.3, 0.4],
  ["Lentejas cocidas", 115, 9, 20, 0.4, 8],
  ["Patata cocida", 85, 1.9, 19, 0.1, 1.8],
  ["Tomate", 18, 0.9, 3.9, 0.2, 1.2],
  ["Lechuga", 15, 1.4, 2.9, 0.2, 1.3],
  ["Brócoli cocido", 35, 2.4, 7, 0.4, 3.3],
  ["Aceite de oliva virgen extra", 884, 0, 0, 100, 0],
  ["Nueces", 650, 15, 14, 65, 6.7],
  ["Queso fresco", 100, 10, 3.5, 5, null],
];
const CODES = ["energy_kcal", "protein", "carbohydrate", "fat", "fiber"] as const;

if (existsSync(".env")) process.loadEnvFile(".env");

async function main() {
  const nutrients = [["Energía", "ENERGY", "kcal"], ["Proteína", "MACRO", "g"], ["Hidratos de carbono", "MACRO", "g"], ["Grasas", "MACRO", "g"], ["Fibra", "MACRO", "g"]] as const;
  for (const [i, code] of CODES.entries()) {
    const [name, group, unit] = nutrients[i]!;
    await db.nutrient.upsert({ where: { code }, update: {}, create: { code, name, group, unit, sortOrder: i } });
  }
  for (const [i, [code, name, group, unit, minValue, maxValue]] of MEASUREMENT_TYPES.entries()) {
    const data = { name, group, unit, minValue, maxValue, sortOrder: i };
    await db.measurementType.upsert({ where: { code }, update: data, create: { code, ...data } });
  }
  for (const [name, ...values] of FOODS) {
    if (await db.food.findFirst({ where: { professionalId: null, name } })) continue;
    await db.food.create({
      data: { name, searchName: normalize(name), nutrients: { create: CODES.map((nutrientCode, i) => ({ nutrientCode, valuePer100g: values[i] ?? null })) } },
    });
  }
  // La app de escritorio parte de una base sin cuentas.
  if (!process.env.RACIO_NO_DEMO && !(await db.user.findUnique({ where: { email: "demo@racio.test" } }))) {
    const password = process.env.SEED_PASSWORD || randomBytes(12).toString("base64url");
    await registerProfessional({ name: "Consulta de ejemplo", email: "demo@racio.test", password });
    if (!process.env.SEED_PASSWORD) console.log(`Contraseña de demo@racio.test (solo se muestra ahora): ${password}`);
  }
  console.log(`Alimentos: ${await db.food.count()}. Cuenta de ejemplo: demo@racio.test.`);
}

main().finally(() => db.$disconnect());
