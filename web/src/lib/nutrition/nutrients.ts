// [código, nombre, unidad, grupo, número en USDA FoodData Central]
export const CATALOG = [
  ["energy_kcal", "Energía", "kcal", "ENERGY", "208"],
  ["protein", "Proteína", "g", "MACRO", "203"],
  ["carbohydrate", "Hidratos de carbono", "g", "MACRO", "205"],
  ["fat", "Grasas", "g", "MACRO", "204"],
  ["fiber", "Fibra", "g", "MACRO", "291"],
  ["sugars", "Azúcares", "g", "MACRO", "269"],
  ["saturated_fat", "Grasas saturadas", "g", "MACRO", "606"],
  ["mono_fat", "Grasas monoinsaturadas", "g", "MACRO", "645"],
  ["poly_fat", "Grasas poliinsaturadas", "g", "MACRO", "646"],
  ["cholesterol", "Colesterol", "mg", "MACRO", "601"],
  ["water", "Agua", "g", "MACRO", "255"],
  ["sodium", "Sodio", "mg", "MINERAL", "307"],
  ["potassium", "Potasio", "mg", "MINERAL", "306"],
  ["calcium", "Calcio", "mg", "MINERAL", "301"],
  ["phosphorus", "Fósforo", "mg", "MINERAL", "305"],
  ["magnesium", "Magnesio", "mg", "MINERAL", "304"],
  ["iron", "Hierro", "mg", "MINERAL", "303"],
  ["zinc", "Zinc", "mg", "MINERAL", "309"],
  ["copper", "Cobre", "mg", "MINERAL", "312"],
  ["manganese", "Manganeso", "mg", "MINERAL", "315"],
  ["selenium", "Selenio", "µg", "MINERAL", "317"],
  ["iodine", "Yodo", "µg", "MINERAL", "314"],
  ["vit_a", "Vitamina A", "µg", "VITAMIN", "320"],
  ["vit_d", "Vitamina D", "µg", "VITAMIN", "328"],
  ["vit_e", "Vitamina E", "mg", "VITAMIN", "323"],
  ["vit_k", "Vitamina K", "µg", "VITAMIN", "430"],
  ["vit_c", "Vitamina C", "mg", "VITAMIN", "401"],
  ["thiamin", "Tiamina (B1)", "mg", "VITAMIN", "404"],
  ["riboflavin", "Riboflavina (B2)", "mg", "VITAMIN", "405"],
  ["niacin", "Niacina (B3)", "mg", "VITAMIN", "406"],
  ["pantothenic", "Ácido pantoténico (B5)", "mg", "VITAMIN", "410"],
  ["vit_b6", "Vitamina B6", "mg", "VITAMIN", "415"],
  ["folate", "Folato", "µg", "VITAMIN", "417"],
  ["vit_b12", "Vitamina B12", "µg", "VITAMIN", "418"],
] as const;

export type NutrientCode = (typeof CATALOG)[number][0];
export const NUTRIENTS = CATALOG.map((n) => n[0]) as NutrientCode[];
export const INFO = Object.fromEntries(CATALOG.map(([code, name, unit, group]) => [code, { name, unit, group }])) as Record<NutrientCode, { name: string; unit: string; group: "ENERGY" | "MACRO" | "MINERAL" | "VITAMIN" }>;
// Los cinco que se ven siempre.
export const MAIN = ["energy_kcal", "protein", "carbohydrate", "fat", "fiber"] as const;
export type Values = Record<NutrientCode, number | null>;

export function scale(per100g: Partial<Values>, grams: number): Values {
  return Object.fromEntries(
    NUTRIENTS.map((c) => {
      const v = per100g[c];
      return [c, v == null ? null : (v * grams) / 100];
    }),
  ) as Values;
}

// Si algún alimento no tiene el dato, el total es desconocido: nunca se cuenta como cero.
// Los planes publicados antes solo guardaban los cinco principales: lo que falta también es desconocido.
export function sum(list: Values[]): Values {
  return Object.fromEntries(
    NUTRIENTS.map((c) => [c, list.reduce<number | null>((t, v) => (t === null || v[c] == null ? null : t + v[c]), 0)]),
  ) as Values;
}

export const zeros = () => Object.fromEntries(NUTRIENTS.map((c) => [c, 0])) as Values;

// Suma lo que se conoce y cuenta cuántos alimentos no tienen el dato.
export function partialSum(list: Partial<Values>[], code: NutrientCode) {
  let value = 0, missing = 0;
  for (const v of list) {
    const n = v[code];
    if (n == null) missing++;
    else value += n;
  }
  return { value: missing === list.length && list.length ? null : value, missing };
}
