import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today } from "@/lib/dates";
import { checkCredentials, changePassword, registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { addEaten, mealsOn, monthSummary, saveMeal, streak, toggleLike, undoMeal } from "@/server/diary";
import { NotFound, UserError } from "@/server/errors";
import { openFile, openPatientFile, saveFile } from "@/server/files";
import { createFood } from "@/server/foods";
import { inbox, markRead, sendMessage, thread, unreadForPatient, type Sender } from "@/server/messages";
import { createPatient } from "@/server/patients";
import { addLine, getDraft, publishPlan, saveMeal as savePlanMeal, toView, addAlternative } from "@/server/plans";
import { deleteOwnWeight, logWeight, myProgress, toggleOwnGoal } from "@/server/progress";

const macros = { energy_kcal: 100, protein: 10, carbohydrate: 10, fat: 2, fiber: 1 };
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0]);
const day = today();
const month = day.slice(0, 7);

let me = "", other = "", mealId = "", rice = "", bread = "";
let patient: { id: string; userId: string; canLogDiary: boolean; canLogWeight: boolean };
let pro: Sender, pat: Sender;
const logged = async () => (await mealsOn(patient.id, day)).find((m) => m.plannedMealId === mealId)!;

beforeAll(async () => {
  for (const [code, unit] of [["energy_kcal", "kcal"], ["protein", "g"], ["carbohydrate", "g"], ["fat", "g"], ["fiber", "g"]] as const) {
    await db.nutrient.upsert({ where: { code }, update: {}, create: { code, name: code, group: "MACRO", unit } });
  }
  await db.measurementType.upsert({ where: { code: "weight" }, update: {}, create: { code: "weight", name: "Peso", group: "BASIC", unit: "kg", minValue: 20, maxValue: 350 } });
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return { userId: user.id, id: (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id };
  };
  const mine = await id("diario@racio.test");
  me = mine.id;
  other = (await id("diario2@racio.test")).id;
  const row = await createPatient(me, { name: "Olga Ejemplo", sex: "FEMALE", birthDate: "1993-04-04", country: "ES" });
  const account = await db.user.create({ data: { email: "olga@racio.test", passwordHash: "x:00", role: "PATIENT" } });
  await db.patient.update({ where: { id: row.id }, data: { userId: account.id } });
  patient = { id: row.id, userId: account.id, canLogDiary: true, canLogWeight: true };
  pro = { role: "professional", professionalId: me, userId: mine.userId, patientId: row.id };
  pat = { role: "patient", userId: account.id, patientId: row.id };

  rice = (await createFood(me, { name: "Arroz del diario", supplement: false, per100g: macros })).id;
  bread = (await createFood(me, { name: "Pan del diario", supplement: false, per100g: macros })).id;
  const draft = toView(await getDraft(me, row.id));
  mealId = draft.days[0]!.meals[0]!.id;
  await addLine(me, mealId, { type: "food", id: rice }, 100);
  const item = toView(await getDraft(me, row.id)).days[0]!.meals[0]!.items[0]!;
  await addAlternative(me, item.id, bread, "ENERGY");
  await publishPlan(me, row.id);
});
afterAll(() => db.$disconnect());

describe("diario", () => {
  it("sin cambios es «según el plan»; al cambiar gramos pasa a editada y deja de estar en objetivo", async () => {
    await saveMeal(patient, { day, mealId, status: "EATEN", choices: [{ option: 0, grams: 100 }], comment: " rico " });
    expect(await logged()).toMatchObject({ status: "AS_PLANNED", comment: "rico" });
    await saveMeal(patient, { day, mealId, status: "EATEN", choices: [{ option: 0, grams: 200 }] });
    const entry = await logged();
    expect(entry.status).toBe("EDITED");
    expect(entry.comment).toBe("rico");
    expect(entry.items[0]!.nutrients).toMatchObject({ protein: 20 });
  });

  it("alternativa, no comido y alimento añadido quedan marcados", async () => {
    await saveMeal(patient, { day, mealId, status: "EATEN", choices: [{ option: 1, grams: 100 }] });
    expect((await logged()).items[0]).toMatchObject({ change: "SWAPPED", name: "Pan del diario" });
    await saveMeal(patient, { day, mealId, status: "EATEN", choices: [{ option: 0, grams: 0 }] });
    expect((await logged()).items[0]).toMatchObject({ change: "NOT_EATEN", grams: 0 });
    await saveMeal(patient, { day, mealId, status: "AS_PLANNED" });
    await addEaten(patient, day, mealId, bread, 50);
    expect((await logged()).items.map((i) => i.change)).toEqual(["SAME", "ADDED"]);
    await saveMeal(patient, { day, mealId, status: "EATEN", choices: [{ option: 0, grams: 100 }], extraGrams: [0] });
    expect((await logged()).status).toBe("AS_PLANNED");
    await expect(addEaten(patient, day, mealId, randomUUID(), 50)).rejects.toThrow(NotFound);
  });

  it("respeta el permiso y la ventana de días, y no acepta comidas inventadas", async () => {
    await expect(saveMeal({ ...patient, canLogDiary: false }, { day, mealId, status: "SKIPPED" })).rejects.toThrow(UserError);
    await expect(saveMeal(patient, { day: addDays(day, -8), mealId, status: "SKIPPED" })).rejects.toThrow(UserError);
    await expect(saveMeal(patient, { day: addDays(day, 1), mealId, status: "SKIPPED" })).rejects.toThrow(UserError);
    await expect(saveMeal(patient, { day, mealId: randomUUID(), status: "SKIPPED" })).rejects.toThrow(NotFound);
  });

  it("guarda la foto, la cambia sin dejar restos y la borra con la comida", async () => {
    const extra = `extra:${randomUUID()}`;
    const input = { day, mealId: extra, status: "PHOTO_ONLY" as const, name: "Merienda", timeMin: 1000 };
    await expect(saveMeal(patient, input)).rejects.toThrow(UserError);
    await expect(saveMeal(patient, { ...input, photo: { name: "a.pdf", bytes: pdf } })).rejects.toThrow(UserError);
    await saveMeal(patient, { ...input, photo: { name: "a.png", bytes: png } });
    await saveMeal(patient, { ...input, photo: { name: "b.png", bytes: png } });
    const files = await db.storedFile.findMany({ where: { patientId: patient.id, category: "DIARY_PHOTO" } });
    expect(files).toHaveLength(1);
    const onDisk = join(process.env.STORAGE_DIR!, files[0]!.path);
    expect(existsSync(onDisk)).toBe(true);
    expect((await openPatientFile(patient.id, files[0]!.id)).mimeType).toBe("image/png");
    await expect(openPatientFile(randomUUID(), files[0]!.id)).rejects.toThrow(NotFound);
    await expect(openFile(other, files[0]!.id)).rejects.toThrow(NotFound);
    await undoMeal(patient, (await mealsOn(patient.id, day)).find((m) => m.plannedMealId === extra)!.id);
    expect(existsSync(onDisk)).toBe(false);
  });

  it("el color del día y la racha ignoran las comidas fuera del plan; el me gusta es del nutricionista dueño", async () => {
    await saveMeal(patient, { day, mealId, status: "AS_PLANNED" });
    // Las comidas vacías no se publican: la única prevista, según el plan, cumple el día.
    expect((await monthSummary(me, patient.id, month)).get(day)).toBe("ok");
    expect(await streak(patient.id)).toBe(1);
    const entry = await logged();
    await expect(toggleLike(other, entry.id)).rejects.toThrow(NotFound);
    await toggleLike(me, entry.id);
    expect((await logged()).likedAt).not.toBeNull();
    await saveMeal(patient, { day, mealId, status: "SKIPPED" });
    expect((await logged()).likedAt).toBeNull();
  });

  it("no deja al paciente abrir los documentos del profesional", async () => {
    const file = await saveFile(me, patient.id, "BLOOD_TEST", "analitica.pdf", pdf);
    await expect(openPatientFile(patient.id, file.id)).rejects.toThrow(NotFound);
  });
});

describe("peso y objetivos", () => {
  it("un peso propio por día, y solo borra los suyos", async () => {
    await logWeight(patient, 70, day);
    await logWeight(patient, 69.5, day);
    const theirs = await db.measurement.create({ data: { patientId: patient.id, typeCode: "weight", value: 72, measuredOn: addDays(day, -30) } });
    const [series] = (await myProgress(patient.id)).series;
    expect(series!.map((m) => m.value)).toEqual([72, 69.5]);
    await expect(deleteOwnWeight(patient, theirs.id)).rejects.toThrow(NotFound);
    await expect(logWeight(patient, 5, day)).rejects.toThrow(UserError);
    await expect(logWeight(patient, 70, addDays(day, 1))).rejects.toThrow(UserError);
    await expect(logWeight({ ...patient, canLogWeight: false }, 70, day)).rejects.toThrow(UserError);
    await deleteOwnWeight(patient, series![1]!.id);
  });

  it("marca solo objetivos propios", async () => {
    const goal = await db.goal.create({ data: { patientId: patient.id, title: "Andar" } });
    await expect(toggleOwnGoal(randomUUID(), goal.id)).rejects.toThrow(NotFound);
    await toggleOwnGoal(patient.id, goal.id);
    expect((await db.goal.findUniqueOrThrow({ where: { id: goal.id } })).completedAt).not.toBeNull();
  });
});

describe("mensajes", () => {
  it("cuenta lo no leído de cada lado y lo marca al abrir", async () => {
    await sendMessage(pat, "Hola");
    await sendMessage(pat, "", { name: "plato.png", bytes: png });
    expect((await inbox(me))[0]!.unread).toBe(2);
    expect(await inbox(other)).toHaveLength(0);
    await markRead(pro);
    expect((await inbox(me))[0]!.unread).toBe(0);
    await sendMessage(pro, "Buenas");
    expect(await unreadForPatient(patient.id, patient.userId)).toBe(1);
    await markRead(pat);
    expect(await unreadForPatient(patient.id, patient.userId)).toBe(0);
    expect((await thread(pat)).messages.map((m) => m.body)).toEqual(["Hola", "", "Buenas"]);
  });

  it("no deja leer ni escribir conversaciones ajenas, vacías o desactivadas", async () => {
    await expect(thread({ ...pro, professionalId: other } as Sender)).rejects.toThrow(NotFound);
    await expect(sendMessage({ ...pat, userId: randomUUID() }, "x")).rejects.toThrow(NotFound);
    await expect(sendMessage(pat, "   ")).rejects.toThrow(UserError);
    await db.patient.update({ where: { id: patient.id }, data: { canMessage: false } });
    await expect(sendMessage(pat, "x")).rejects.toThrow(UserError);
    await db.patient.update({ where: { id: patient.id }, data: { canMessage: true } });
  });
});

describe("contraseña", () => {
  it("exige la actual y cambia", async () => {
    const old = randomUUID(), next = randomUUID();
    const user = await registerProfessional({ name: "p", email: "clave@racio.test", password: old });
    await expect(changePassword(user.id, randomUUID(), next)).rejects.toThrow(UserError);
    await expect(changePassword(user.id, old, "corta")).rejects.toThrow(UserError);
    await changePassword(user.id, old, next);
    await expect(checkCredentials("clave@racio.test", old)).rejects.toThrow(UserError);
    expect((await checkCredentials("clave@racio.test", next)).id).toBe(user.id);
  });
});
