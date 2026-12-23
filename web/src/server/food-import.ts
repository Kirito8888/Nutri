// Importa una tabla de composición: CSV propio o el JSON de USDA FoodData Central.
import { CATALOG, NUTRIENTS, type NutrientCode } from "@/lib/nutrition/nutrients";
import { normalize } from "@/lib/text";
import { db } from "./db";
import { UserError } from "./errors";

export type ImportedFood = { externalId: string; name: string; group: string | null; values: Partial<Record<NutrientCode, number>>; measures: { name: string; grams: number }[] };
export type SourceInfo = { name: string; version: string; license: string; attribution: string };

// CSV con comillas; separador «;» o «,» según la cabecera.
export function parseCsv(text: string) {
  const clean = text.replace(/^\uFEFF/, "");
  const sep = clean.slice(0, clean.indexOf("\n") + 1 || clean.length).includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (clean[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const value = (raw: unknown) => {
  if (typeof raw === "number") return Number.isFinite(raw) && raw >= 0 ? raw : undefined;
  const s = String(raw ?? "").trim().replace(",", ".");
  const n = Number(s);
  return s && Number.isFinite(n) && n >= 0 ? n : undefined;
};

// Columnas: id, nombre, grupo (opcional) y los códigos o nombres de los nutrientes, por 100 g.
export function fromCsv(text: string): ImportedFood[] {
  const [head, ...rows] = parseCsv(text);
  if (!head) throw new UserError("El archivo está vacío.");
  const keys = head.map((h) => normalize(h));
  const id = keys.indexOf("id"), name = keys.indexOf("nombre"), group = keys.indexOf("grupo");
  if (id < 0 || name < 0) throw new UserError("Faltan las columnas «id» y «nombre».");
  const columns = CATALOG.flatMap(([code, label]) => {
    const i = keys.findIndex((k) => k === code || k === normalize(label));
    return i < 0 ? [] : [[code, i] as const];
  });
  if (!columns.length) throw new UserError("No hay ninguna columna de nutrientes reconocida.");
  return rows.flatMap((r) => {
    const externalId = r[id]?.trim(), n = r[name]?.trim();
    if (!externalId || !n) return [];
    const values = Object.fromEntries(columns.flatMap(([code, i]) => { const v = value(r[i]); return v === undefined ? [] : [[code, v]]; }));
    return [{ externalId, name: n.slice(0, 200), group: (group < 0 ? "" : r[group]?.trim()) || null, values, measures: [] }];
  });
}

type FdcFood = {
  fdcId: number;
  description: string;
  foodCategory?: { description?: string };
  foodNutrients?: { nutrient?: { number?: string }; amount?: number }[];
  foodPortions?: { amount?: number; modifier?: string; portionDescription?: string; gramWeight?: number; measureUnit?: { name?: string } }[];
};

export function fromFdc(json: unknown): ImportedFood[] {
  const doc = json as Record<string, unknown>;
  const list = (Array.isArray(json) ? json : (doc.SRLegacyFoods ?? doc.FoundationFoods ?? doc.SurveyFoods)) as FdcFood[] | undefined;
  if (!list?.length) throw new UserError("No parece un archivo de FoodData Central.");
  const byNumber = new Map<string, NutrientCode>(CATALOG.map((n) => [n[4], n[0]]));
  return list.map((f) => {
    const values: ImportedFood["values"] = {};
    for (const n of f.foodNutrients ?? []) {
      const code = byNumber.get(n.nutrient?.number ?? "");
      const v = value(n.amount);
      if (code && v !== undefined) values[code] = v;
    }
    const measures = new Map<string, number>();
    for (const p of f.foodPortions ?? []) {
      const unit = p.portionDescription || p.modifier || p.measureUnit?.name;
      if (!unit || !p.gramWeight) continue;
      measures.set(`${p.amount && p.amount !== 1 ? `${p.amount} ` : ""}${unit}`.slice(0, 40), p.gramWeight);
    }
    return { externalId: String(f.fdcId), name: f.description.slice(0, 200), group: f.foodCategory?.description ?? null, values, measures: [...measures].map(([name, grams]) => ({ name, grams })) };
  });
}

export const readFoodFile = (name: string, text: string) => {
  if (!/\.json$/i.test(name)) return fromCsv(text);
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new UserError("El JSON no se puede leer.");
  }
  return fromFdc(json);
};

const sourceCode = (professionalId: string, name: string) => `${professionalId}:${normalize(name)}`;

// Repetir la importación actualiza los mismos alimentos: no los duplica.
export async function importFoods(professionalId: string, info: SourceInfo, foods: ImportedFood[]) {
  const clean = { name: info.name.trim(), version: info.version.trim(), license: info.license.trim(), attribution: info.attribution.trim() };
  if (!clean.name || !clean.license || !clean.attribution) throw new UserError("Indica el nombre de la base, su licencia y cómo citarla.");
  if (!foods.length) throw new UserError("No hay alimentos en el archivo.");
  const code = sourceCode(professionalId, clean.name);
  const source = await db.foodSource.upsert({ where: { code }, update: clean, create: { code, ...clean } });
  const existing = new Map((await db.food.findMany({ where: { sourceId: source.id }, select: { id: true, externalId: true } })).map((f) => [f.externalId, f.id]));
  let added = 0, updated = 0;
  for (let i = 0; i < foods.length; i += 200) {
    await db.$transaction(
      async (tx) => {
        for (const f of foods.slice(i, i + 200)) {
          const data = { name: f.name, searchName: normalize(f.name), foodGroup: f.group, archivedAt: null };
          const nutrients = NUTRIENTS.flatMap((c) => (f.values[c] === undefined ? [] : [{ nutrientCode: c, valuePer100g: f.values[c]! }]));
          const id = existing.get(f.externalId);
          if (id) {
            await tx.food.update({ where: { id }, data: { ...data, nutrients: { deleteMany: {}, createMany: { data: nutrients } } } });
            updated++;
          } else {
            const made = await tx.food.create({ data: { ...data, professionalId, sourceId: source.id, externalId: f.externalId, nutrients: { createMany: { data: nutrients } }, measures: { create: f.measures } } });
            existing.set(f.externalId, made.id);
            added++;
          }
        }
      },
      { timeout: 120_000 },
    );
  }
  return { added, updated };
}

export function listFoodSources(professionalId: string) {
  return db.foodSource.findMany({ where: { OR: [{ code: { startsWith: `${professionalId}:` } }, { code: { startsWith: "comun:" } }] }, include: { _count: { select: { foods: { where: { archivedAt: null } } } } } });
}

// Se archivan: pueden estar en planes y diarios.
export async function removeFoodSource(professionalId: string, id: string) {
  await db.food.updateMany({ where: { sourceId: id, professionalId }, data: { archivedAt: new Date() } });
}
