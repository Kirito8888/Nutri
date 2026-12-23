"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { decimal, parse, run, type FormState } from "@/server/action";
import { changePassword } from "@/server/accounts";
import { answerAppointment } from "@/server/booking";
import { toMetric, units } from "@/lib/units";
import * as diary from "@/server/diary";
import { UserError } from "@/server/errors";
import { markRead, sendMessage } from "@/server/messages";
import { deleteOwnWeight, logWeight, toggleOwnGoal } from "@/server/progress";
import { createSession, requirePatient } from "@/server/session";
import { upload } from "@/server/upload";

const id = z.string().max(64);
const day = z.iso.date("Escribe una fecha válida.");
const refresh = () => revalidatePath("/mi", "layout");

async function act(form: FormData, work: (patient: Awaited<ReturnType<typeof requirePatient>>) => Promise<unknown>, ok?: string): Promise<FormState> {
  return run(form, async () => {
    await work(await requirePatient());
    refresh();
    return ok ? { ok } : undefined;
  });
}

export async function markMeal(mealId: string, status: "AS_PLANNED" | "SKIPPED") {
  const patient = await requirePatient();
  await diary.logMeal(patient, id.parse(mealId), z.enum(["AS_PLANNED", "SKIPPED"]).parse(status));
  refresh();
}

export async function unmarkMeal(diaryMealId: string) {
  const patient = await requirePatient();
  await diary.undoMeal(patient, id.parse(diaryMealId));
  refresh();
}

export async function saveDiaryMeal(on: string, mealId: string, lines: number, _: FormState, form: FormData) {
  return act(form, async (patient) => {
    const status = z.enum(["AS_PLANNED", "SKIPPED", "EATEN", "PHOTO_ONLY"]).parse(form.get("status") ?? "EATEN");
    // Los botones rápidos no miran las cantidades escritas.
    const grams = (field: string) => (status === "EATEN" && String(form.get(field) ?? "").trim() ? decimal("Gramos", 0, 5000).parse(form.get(field)) : undefined);
    // Los gramos de cada opción viajan en el valor: vacío significa «la cantidad prevista».
    const choices = Array.from({ length: lines }, (_, i) => {
      const [option, planned] = String(form.get(`choice-${i}`)).split(":").map(Number);
      return option === -1 ? { option: 0, grams: 0 } : { option: option!, grams: grams(`grams-${i}`) ?? planned! };
    });
    const extraGrams = form.getAll("extra").map((v, i) => (status === "EATEN" && String(v).trim() ? decimal("Gramos", 0, 5000).parse(v) : undefined) ?? Number(form.getAll("extraBefore")[i]));
    const time = String(form.get("time") ?? "");
    await diary.saveMeal(patient, {
      day: day.parse(on), mealId: id.parse(mealId), status, choices, extraGrams,
      name: String(form.get("name") ?? ""),
      timeMin: /^\d{2}:\d{2}$/.test(time) ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : undefined,
      comment: form.has("comment") ? String(form.get("comment")) : undefined,
      photo: await upload(form, "photo"),
    });
    redirect(`/mi/diario?dia=${on}`);
  });
}

export async function addEatenFood(on: string, mealId: string, _: FormState, form: FormData) {
  return act(form, (patient) => {
    const { id: foodId } = parse(z.object({ id: z.string().min(1, "Elige un resultado de la lista.") }), form);
    return diary.addEaten(patient, day.parse(on), id.parse(mealId), foodId, decimal("Cantidad", 0.1, 5000).parse(form.get("quantity")), String(form.get("measureId") ?? "") || null);
  });
}

export async function removeDiaryMeal(diaryMealId: string, on: string) {
  await unmarkMeal(diaryMealId);
  redirect(`/mi/diario?dia=${day.parse(on)}`);
}

export async function saveWeight(_: FormState, form: FormData) {
  return act(form, (patient) => logWeight(patient, toMetric(decimal("Peso", 1, 800).parse(form.get("weight")), "kg", units(patient.units)), day.parse(form.get("day"))), "Peso guardado.");
}
export async function removeWeight(measurementId: string) {
  await deleteOwnWeight(await requirePatient(), id.parse(measurementId));
  refresh();
}
export async function toggleGoal(goalId: string) {
  const patient = await requirePatient();
  await toggleOwnGoal(patient.id, id.parse(goalId));
  refresh();
}

export async function sendToPro(_: FormState, form: FormData) {
  return act(form, async (patient) => sendMessage({ role: "patient", userId: patient.userId, patientId: patient.id }, String(form.get("body") ?? ""), await upload(form, "file")));
}
export async function readFromPro() {
  const patient = await requirePatient();
  if (!patient.canMessage) return;
  await markRead({ role: "patient", userId: patient.userId, patientId: patient.id });
  refresh();
}

export async function newPassword(_: FormState, form: FormData) {
  return act(form, async (patient) => {
    await changePassword(patient.userId, String(form.get("password")), String(form.get("next")));
    await createSession(patient.userId);
  }, "Contraseña cambiada.");
}

export async function answerVisit(appointmentId: string, coming: boolean) {
  const patient = await requirePatient();
  // Si la cita cambió mientras tanto, se recarga la pantalla con su estado actual.
  await answerAppointment(patient.id, appointmentId, coming).catch((e) => {
    if (!(e instanceof UserError)) throw e;
  });
  refresh();
}
