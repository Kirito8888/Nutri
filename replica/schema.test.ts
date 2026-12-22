// Pruebas del esquema contra una base SQLite recién creada y vacía (npx tsx schema.test.ts).
// Al construir, pasan a web/tests/. Nunca ejecutar contra una base con datos.
import { PrismaClient } from "./src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: "file:./dev.db" }) });
let bad = 0;
const ok = (n: string, c: boolean, x: any = "") => { if (!c) bad++; console.log(c ? "OK  " : "FALLO", n, x); };
const code = async (p: () => Promise<any>) => { try { await p(); return "sin error"; } catch (e: any) { return e.code ?? e.message; } };
const mk = async (n: string) => {
  const u = await db.user.create({ data: { email: n + "@test.local", passwordHash: "x", role: "PROFESSIONAL" } });
  return db.professional.create({ data: { userId: u.id, slug: n, name: n, mealSections: [], hiddenFormFields: [], enabledMeasures: ["weight"] } });
};
const pat = (p: string, n: string) => db.patient.create({ data: { professionalId: p, name: n, searchName: n, sex: "FEMALE", birthDate: "1990-02-03" } });
const book = (p: string, pa: string, start: string, min: number) => db.$transaction(async tx => {
  const s = new Date(start);
  const a = await tx.appointment.create({ data: { professionalId: p, patientId: pa, startAt: s, endAt: new Date(+s + min * 6e4), status: "CONFIRMED" } });
  await tx.appointmentSlot.createMany({ data: Array.from({ length: min / 5 }, (_, i) => ({ professionalId: p, slotAt: new Date(+s + i * 3e5), appointmentId: a.id })) });
  return a;
});
const A = await mk("ana"), B = await mk("bea");
const p1 = await pat(A.id, "lucia"), p2 = await pat(A.id, "marta"), p3 = await pat(B.id, "eva");
// agenda
const T = "2027-01-11T09:00:00Z";
const r = await Promise.allSettled([book(A.id, p1.id, T, 30), book(A.id, p2.id, "2027-01-11T09:15:00Z", 30)]);
ok("dos reservas simultáneas solapadas: solo entra una", r.filter(x => x.status === "fulfilled").length === 1, (r.find(x => x.status === "rejected") as any)?.reason?.code);
ok("la transacción fallida no deja cita huérfana", await db.appointment.count() === 1);
const first = await db.appointment.findFirstOrThrow();
ok("cita contigua permitida", await code(() => book(A.id, p2.id, new Date(+first.endAt).toISOString(), 30)) === "sin error");
ok("misma hora con otro profesional permitida", await code(() => book(B.id, p3.id, T, 30)) === "sin error");
await db.$transaction([db.appointmentSlot.deleteMany({ where: { appointmentId: first.id } }), db.appointment.update({ where: { id: first.id }, data: { status: "CANCELLED" } })]);
ok("cancelar libera el hueco", await code(() => book(A.id, p2.id, first.startAt.toISOString(), 30)) === "sin error");
// alimentos y plan
await db.nutrient.createMany({ data: [{ code: "protein", name: "Proteína", group: "MACRO", unit: "g" }, { code: "vit_d", name: "Vitamina D", group: "VITAMIN", unit: "µg" }] });
await db.measurementType.create({ data: { code: "weight", name: "Peso", group: "BASIC", unit: "kg" } });
await db.measurement.create({ data: { patientId: p1.id, typeCode: "weight", value: 70, measuredOn: "2027-01-11" } });
const f = await db.food.create({ data: { professionalId: A.id, name: "Prueba", searchName: "prueba", nutrients: { create: [{ nutrientCode: "protein", valuePer100g: 10 }, { nutrientCode: "vit_d", valuePer100g: null }] } }, include: { nutrients: true } });
ok("dato desconocido sigue siendo nulo", f.nutrients.some(n => n.valuePer100g === null));
await db.recipe.create({ data: { professionalId: A.id, name: "R", searchName: "r", tags: [], ingredients: { create: { foodId: f.id, quantity: 1, grams: 50 } } } });
const plan = await db.mealPlan.create({ data: { professionalId: A.id, patientId: p1.id, kind: "PATIENT", name: "Plan", days: { create: { weekdayMask: 127, meals: { create: { name: "Desayuno", timeMin: 480, items: { create: { options: { create: { foodId: f.id, quantity: 1, grams: 100 } } } } } } } } } });
ok("no se borra un alimento en uso", ["P2003", "P2014"].includes(await code(() => db.food.delete({ where: { id: f.id } }))));
const d = (x: string) => new Date(x);
await db.planPublication.createMany({ data: [{ patientId: p1.id, mealPlanId: plan.id, effectiveFrom: d("2027-01-01"), snapshot: { v: 1 } }, { patientId: p1.id, mealPlanId: plan.id, effectiveFrom: d("2027-02-01"), snapshot: { v: 2 } }] });
const cur = (x: string) => db.planPublication.findFirst({ where: { patientId: p1.id, effectiveFrom: { lte: d(x) } }, orderBy: { effectiveFrom: "desc" } });
ok("plan programado entra solo en su fecha", (await cur("2027-01-31T23:00:00Z") as any).snapshot.v === 1 && (await cur("2027-02-01T00:00:01Z") as any).snapshot.v === 2);
const dm = () => db.diaryMeal.create({ data: { patientId: p1.id, eatenOn: "2027-01-12", plannedMealId: "m1", timeMin: 480, name: "Desayuno", status: "AS_PLANNED", items: { create: { foodId: f.id, name: "Prueba", grams: 100, nutrients: { protein: 10 } } } } });
await dm(); ok("doble toque no duplica la comida", await code(dm) === "P2002");
// borrados
ok("borrar paciente arrastra sus datos", await code(() => db.patient.delete({ where: { id: p1.id } })) === "sin error" && await db.diaryMeal.count() + await db.planPublication.count() + await db.measurement.count() === 0);
await db.mealPlan.create({ data: { professionalId: A.id, kind: "TEMPLATE", name: "T", days: { create: { weekdayMask: 1, meals: { create: { name: "D", timeMin: 1, items: { create: { options: { create: { foodId: f.id, quantity: 1, grams: 1 } } } } } } } } } });
const del = await code(() => db.user.delete({ where: { id: A.userId } }));
ok("borrar cuenta con alimentos en uso", del === "sin error", del);
ok("no quedan restos de esa cuenta", await db.food.count() + await db.mealItemOption.count() + await db.recipeIngredient.count() === 0 && await db.patient.count() === 1);
const fk: any = await db.$queryRawUnsafe("PRAGMA foreign_key_check"); ok("claves foráneas íntegras", fk.length === 0);
// catálogo grande
const t0 = Date.now();
for (let k = 0; k < 8; k++) await db.food.createMany({ data: Array.from({ length: 1000 }, (_, i) => ({ name: `Alimento ${k}-${i}`, searchName: `alimento ${k}-${i} arroz` })) });
const t1 = Date.now(); for (let i = 0; i < 20; i++) await db.food.findMany({ where: { searchName: { contains: `${i}99` }, archivedAt: null, OR: [{ professionalId: null }, { professionalId: B.id }] }, take: 20 });
ok("búsqueda en 8000 alimentos", (Date.now() - t1) / 20 < 100, `${((Date.now() - t1) / 20).toFixed(1)} ms de media (carga ${t1 - t0} ms)`);
await db.$disconnect(); console.log(bad ? `${bad} fallos` : "TODO CORRECTO"); process.exit(bad ? 1 : 0);
