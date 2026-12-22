"use server";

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
