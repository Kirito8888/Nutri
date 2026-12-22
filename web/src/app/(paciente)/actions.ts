"use server";

import { answerAppointment } from "@/server/booking";
import { UserError } from "@/server/errors";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logMeal, undoMeal } from "@/server/diary";
import { requirePatient } from "@/server/session";

export async function markMeal(mealId: string, status: "AS_PLANNED" | "SKIPPED") {
  const patient = await requirePatient();
  await logMeal(patient, z.string().max(64).parse(mealId), z.enum(["AS_PLANNED", "SKIPPED"]).parse(status));
  revalidatePath("/mi");
}

export async function unmarkMeal(diaryMealId: string) {
  const patient = await requirePatient();
  await undoMeal(patient, z.string().max(64).parse(diaryMealId));
  revalidatePath("/mi");
}

export async function answerVisit(appointmentId: string, coming: boolean) {
  const patient = await requirePatient();
  // Si la cita cambió mientras tanto, se recarga la pantalla con su estado actual.
  await answerAppointment(patient.id, appointmentId, coming).catch((e) => {
    if (!(e instanceof UserError)) throw e;
  });
  revalidatePath("/mi");
}
