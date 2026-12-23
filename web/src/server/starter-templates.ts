// Plantillas propias de partida, con los alimentos del catálogo de ejemplo.
import { ALL_DAYS } from "@/lib/week";
import { db } from "./db";
import { UserError } from "./errors";

type Line = [food: string, grams: number];
const MEALS: [string, number][] = [["Desayuno", 480], ["Media mañana", 660], ["Comida", 840], ["Merienda", 1050], ["Cena", 1260]];

const TEMPLATES: { name: string; meals: Line[][] }[] = [
  {
    name: "Ejemplo: equilibrada",
    meals: [
      [["Leche semidesnatada", 200], ["Pan integral", 60], ["Tomate", 80]],
      [["Manzana", 150], ["Nueces", 20]],
      [["Lentejas cocidas", 200], ["Arroz blanco cocido", 80], ["Lechuga", 100], ["Aceite de oliva virgen extra", 10]],
      [["Yogur natural", 125], ["Copos de avena", 30]],
      [["Merluza al vapor", 150], ["Patata cocida", 150], ["Brócoli cocido", 150], ["Aceite de oliva virgen extra", 10]],
    ],
  },
  {
    name: "Ejemplo: más proteína",
    meals: [
      [["Yogur natural", 250], ["Copos de avena", 50], ["Plátano", 100]],
      [["Queso fresco", 100], ["Pan integral", 40]],
      [["Pechuga de pollo a la plancha", 180], ["Arroz blanco cocido", 180], ["Tomate", 150], ["Aceite de oliva virgen extra", 10]],
      [["Huevo cocido", 100], ["Manzana", 150]],
      [["Merluza al vapor", 200], ["Patata cocida", 150], ["Lechuga", 100], ["Aceite de oliva virgen extra", 10]],
    ],
  },
  {
    name: "Ejemplo: vegetariana",
    meals: [
      [["Leche semidesnatada", 200], ["Copos de avena", 50], ["Nueces", 15]],
      [["Plátano", 120]],
      [["Lentejas cocidas", 250], ["Arroz blanco cocido", 100], ["Tomate", 100], ["Aceite de oliva virgen extra", 10]],
      [["Yogur natural", 125], ["Manzana", 150]],
      [["Huevo cocido", 120], ["Brócoli cocido", 200], ["Pan integral", 60], ["Aceite de oliva virgen extra", 10]],
    ],
  },
];

export async function addStarterTemplates(professionalId: string) {
  const foods = new Map((await db.food.findMany({ where: { professionalId: null, sourceId: null, archivedAt: null }, select: { id: true, name: true } })).map((f) => [f.name, f.id]));
  if (!foods.size) throw new UserError("Falta el catálogo de ejemplo.");
  const present = new Set((await db.mealPlan.findMany({ where: { professionalId, kind: "TEMPLATE" }, select: { name: true } })).map((p) => p.name));
  const missing = TEMPLATES.filter((t) => !present.has(t.name));
  if (!missing.length) throw new UserError("Ya tienes las plantillas de ejemplo.");
  for (const t of missing) {
    await db.mealPlan.create({
      data: {
        professionalId,
        kind: "TEMPLATE",
        name: t.name,
        days: { create: { weekdayMask: ALL_DAYS, meals: { create: MEALS.map(([name, timeMin], sortOrder) => ({
          name, timeMin, sortOrder,
          items: { create: t.meals[sortOrder]!.flatMap(([food, grams], i) => (foods.has(food) ? [{ sortOrder: i, options: { create: { foodId: foods.get(food)!, quantity: grams, grams } } }] : [])) },
        })) } } },
      },
    });
  }
}
