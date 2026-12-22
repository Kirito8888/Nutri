"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { parse, run, type FormState } from "@/server/action";
import { acceptInvite, checkCredentials, registerProfessional, requestReset, resetPassword } from "@/server/accounts";
import { appOrigin } from "@/server/origin";
import { createSession, destroySession } from "@/server/session";

const email = z.email("Escribe un correo válido.");
const password = z.string().min(10, "La contraseña debe tener al menos 10 caracteres.").max(200);

export async function register(_: FormState, form: FormData) {
  return run(form, async () => {
    const input = parse(z.object({ name: z.string().trim().min(2, "Escribe tu nombre.").max(120), email, password }), form);
    const user = await registerProfessional(input);
    await createSession(user.id);
    redirect("/inicio");
  });
}

export async function login(_: FormState, form: FormData) {
  return run(form, async () => {
    const input = parse(z.object({ email, password: z.string().min(1, "Escribe la contraseña.").max(200) }), form);
    const user = await checkCredentials(input.email, input.password);
    await createSession(user.id);
    redirect(user.role === "PATIENT" ? "/mi" : "/inicio");
  });
}

export async function join(token: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const input = parse(z.object({ password }), form);
    const user = await acceptInvite(token, input.password);
    await createSession(user.id);
    redirect("/mi");
  });
}

export async function logout() {
  await destroySession();
  redirect("/entrar");
}

export async function askReset(_: FormState, form: FormData) {
  return run(form, async () => {
    const input = parse(z.object({ email }), form);
    await requestReset(input.email, await appOrigin());
    return { ok: "Si hay una cuenta con ese correo, le hemos enviado un enlace." };
  });
}

export async function chooseNewPassword(token: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const input = parse(z.object({ password }), form);
    const user = await resetPassword(token, input.password);
    await createSession(user.id);
    redirect(user.role === "PATIENT" ? "/mi" : "/inicio");
  });
}
