"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decimal, run, type FormState } from "@/server/action";
import * as practice from "@/server/practice";
import { requireProfessional } from "@/server/session";

async function act(form: FormData, work: (professionalId: string) => Promise<FormState | void>) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const result = await work(pro.id);
    revalidatePath("/", "layout");
    return result ?? undefined;
  });
}
async function tap(work: (professionalId: string) => Promise<unknown>) {
  const pro = await requireProfessional();
  await work(pro.id);
  revalidatePath("/", "layout");
}

export async function newTag(_: FormState, form: FormData) {
  return act(form, (pro) => practice.createTag(pro, String(form.get("name"))));
}
export const dropTag = async (id: string) => tap((pro) => practice.deleteTag(pro, id));
export async function tagPatient(patientId: string, _: FormState, form: FormData) {
  return act(form, async (pro) => {
    await practice.setPatientTags(pro, patientId, form.getAll("tag").map(String));
    return { ok: "Etiquetas guardadas." };
  });
}
export async function uploadPatients(_: FormState, form: FormData) {
  return act(form, async (pro) => {
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) return { error: "Elige un CSV de hasta 5 MB." };
    const r = await practice.importPatients(pro, await file.text());
    return { ok: `Creadas ${r.added} fichas, ${r.skipped} ya existían.${r.errors.length ? ` Con errores: ${r.errors.slice(0, 10).join(", ")}.` : ""}` };
  });
}
export async function temporaryAccess(patientId: string, _: FormState, form: FormData) {
  return act(form, async (pro) => ({ ok: `Acceso creado. Contraseña temporal (solo se muestra ahora): ${await practice.createPatientAccess(pro, patientId)}` }));
}
export async function newSecretary(_: FormState, form: FormData) {
  return act(form, async (pro) => {
    const email = z.email("Escribe un correo válido.").parse(form.get("email"));
    return { ok: `Acceso creado. Contraseña temporal (solo se muestra ahora): ${await practice.createSecretary(pro, String(form.get("name")), email)}` };
  });
}
export const dropSecretary = async (id: string) => tap((pro) => practice.removeSecretary(pro, id));
export async function newPayment(_: FormState, form: FormData) {
  return act(form, (pro) => practice.addPayment(pro, String(form.get("patientId")), {
    concept: String(form.get("concept")),
    amountCents: Math.round(decimal("Importe", 0.01, 100000).parse(form.get("amount")) * 100),
    method: String(form.get("method") ?? ""),
    paid: form.get("paid") === "on",
  }));
}
export const markPayment = async (id: string, state: "paid" | "cancelled" | "pending") => tap((pro) => practice.settlePayment(pro, id, state));
