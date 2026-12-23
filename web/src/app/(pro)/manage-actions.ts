"use server";

import { upload } from "@/server/upload";

import { removeLogo, setBranding } from "@/server/branding";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parse, run, type FormState } from "@/server/action";
import { changePassword } from "@/server/accounts";
import { appOrigin } from "@/server/origin";
import * as patients from "@/server/patients";
import { createSession, requireProfessional } from "@/server/session";
import { saveFormQuestions, saveProfile } from "@/server/settings";

const refresh = () => revalidatePath("/", "layout");
const optional = (max: number) => z.string().max(max).optional();

async function act(form: FormData, work: (pro: Awaited<ReturnType<typeof requireProfessional>>) => Promise<unknown>, ok: string): Promise<FormState> {
  return run(form, async () => {
    await work(await requireProfessional());
    refresh();
    return { ok };
  });
}

export async function editPatient(patientId: string, _: FormState, form: FormData) {
  return act(form, (pro) => patients.updatePatient(pro.id, patientId, parse(z.object({
    name: z.string().trim().min(2, "Escribe el nombre.").max(120),
    sex: z.enum(["FEMALE", "MALE"]),
    birthDate: z.iso.date("Escribe una fecha válida."),
    country: z.string().trim().min(2, "Escribe el país.").max(60),
    email: z.union([z.literal(""), z.email("Escribe un correo válido.")]),
    phone: optional(30),
  }), form)), "Datos guardados.");
}

export async function savePermissions(patientId: string, _: FormState, form: FormData) {
  return act(form, (pro) => patients.setPermissions(pro.id, patientId, form.getAll("allow").map(String)), "Permisos guardados.");
}

export async function sendPlan(patientId: string, _: FormState, form: FormData) {
  return act(form, async (pro) => patients.emailPlan(pro.id, patientId, await appOrigin()), "Correo dejado en la bandeja local.");
}

export async function archive(patientId: string) {
  const pro = await requireProfessional();
  await patients.archivePatient(pro.id, patientId);
  refresh();
}

export async function restore(patientId: string) {
  const pro = await requireProfessional();
  await patients.restorePatient(pro.id, patientId);
  refresh();
}

export async function destroy(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await patients.deletePatient(pro.id, patientId, String(form.get("confirm") ?? ""));
    refresh();
    redirect("/pacientes");
  });
}

export async function editProfile(_: FormState, form: FormData) {
  return act(form, (pro) => saveProfile(pro.id, parse(z.object({
    name: z.string().trim().min(2, "Escribe tu nombre.").max(120),
    licenseNumber: optional(60),
    phone: optional(30),
    address: optional(200),
    timezone: z.string().max(60),
  }), form)), "Perfil guardado.");
}

export async function editFormQuestions(_: FormState, form: FormData) {
  return act(form, (pro) => saveFormQuestions(pro.id, form.getAll("question").map(String)), "Preguntas guardadas.");
}

export async function editPassword(_: FormState, form: FormData) {
  return act(form, async (pro) => {
    await changePassword(pro.userId, String(form.get("password")), String(form.get("next")));
    await createSession(pro.userId);
  }, "Contraseña cambiada.");
}

export async function editBranding(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await setBranding(pro.id, { color: form.get("useColor") === "on" ? String(form.get("color")) : null, footer: String(form.get("footer") ?? ""), logo: await upload(form, "logo") });
    revalidatePath("/", "layout");
    return { ok: "Documentos actualizados." };
  });
}
export async function dropLogo() {
  const pro = await requireProfessional();
  await removeLogo(pro.id);
  revalidatePath("/", "layout");
}
