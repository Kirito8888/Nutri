"use server";

import { revalidatePath } from "next/cache";
import { decimal, run, type FormState } from "@/server/action";
import * as agenda from "@/server/agenda";
import { db } from "@/server/db";
import * as messages from "@/server/messages";
import { requireProfessional } from "@/server/session";
import { saveProUnits } from "@/server/settings";
import { saveSmtp, testSmtp } from "@/server/smtp";

type Pro = Awaited<ReturnType<typeof requireProfessional>>;
async function act(form: FormData, work: (pro: Pro) => Promise<unknown>, ok?: string): Promise<FormState> {
  return run(form, async () => {
    await work(await requireProfessional());
    revalidatePath("/", "layout");
    return ok ? { ok } : undefined;
  });
}
async function tap(work: (pro: Pro) => Promise<unknown>) {
  await work(await requireProfessional());
  revalidatePath("/", "layout");
}

export const shelve = async (patientId: string, archive: boolean) => tap((pro) => messages.archiveConversation(pro.id, patientId, archive));
export async function writeTag(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const n = await messages.messageTag(pro.id, pro.userId, String(form.get("tagId")), String(form.get("body") ?? ""));
    revalidatePath("/", "layout");
    return { ok: `Enviado a ${n}.` };
  });
}
export async function newWorkplace(_: FormState, form: FormData) {
  return act(form, (pro) => agenda.saveWorkplace(pro.id, String(form.get("name")), String(form.get("address") ?? "")), "Centro añadido.");
}
export const dropWorkplace = async (id: string) => tap((pro) => agenda.archiveWorkplace(pro.id, id));
export async function editService(id: string, _: FormState, form: FormData) {
  return act(form, (pro) => agenda.saveService(pro.id, {
    name: String(form.get("name")),
    description: String(form.get("description") ?? ""),
    durationMin: decimal("Duración", 5, 480).parse(form.get("duration")),
    priceCents: Math.round(decimal("Precio", 0, 10000).parse(String(form.get("price") ?? "").trim() || "0") * 100),
    isPublic: form.get("isPublic") === "on",
  }, id), "Servicio guardado.");
}
export async function editSmtp(_: FormState, form: FormData) {
  return act(form, (pro) => saveSmtp(pro.id, form.get("remove") === "on" ? null : {
    host: String(form.get("host") ?? ""),
    port: Number(form.get("port")),
    user: String(form.get("user") ?? ""),
    from: String(form.get("from") ?? ""),
    password: String(form.get("password") ?? ""),
  }), "Correo guardado.");
}
export async function sendTest(_: FormState, form: FormData) {
  return act(form, async (pro) => testSmtp(pro.id, (await db.user.findUniqueOrThrow({ where: { id: pro.userId } })).email), "Enviado. Revisa tu bandeja.");
}

export async function editUnits(_: FormState, form: FormData) {
  return act(form, (pro) => saveProUnits(pro.id, String(form.get("units"))), "Unidades guardadas.");
}
