"use server";

import { revalidatePath } from "next/cache";
import { run, type FormState } from "@/server/action";
import { toggleLike } from "@/server/diary";
import { markRead, sendMessage } from "@/server/messages";
import { requireProfessional } from "@/server/session";
import { upload } from "@/server/upload";

export async function like(diaryMealId: string) {
  const pro = await requireProfessional();
  await toggleLike(pro.id, diaryMealId);
  revalidatePath("/", "layout");
}

export async function sendToPatient(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await sendMessage({ role: "professional", professionalId: pro.id, userId: pro.userId, patientId }, String(form.get("body") ?? ""), await upload(form, "file"));
    revalidatePath("/", "layout");
  });
}

export async function readFromPatient(patientId: string) {
  const pro = await requireProfessional();
  await markRead({ role: "professional", professionalId: pro.id, userId: pro.userId, patientId });
  revalidatePath("/", "layout");
}
