"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { run, type FormState } from "@/server/action";
import { cancelAppointment, createAppointment } from "@/server/agenda";
import { db } from "@/server/db";
import { createPatient } from "@/server/patients";
import { requireSecretary } from "@/server/session";

const day = z.iso.date("Escribe una fecha válida.");
const log = (pro: { id: string; userId: string }, action: string, patientId: string) =>
  db.auditLog.create({ data: { professionalId: pro.id, actorUserId: pro.userId, action, entity: "Patient", entityId: patientId } });

export async function addContact(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireSecretary();
    const input = z.object({
      name: z.string().trim().min(2, "Escribe el nombre.").max(120),
      sex: z.enum(["FEMALE", "MALE"], "Elige el sexo."),
      birthDate: day,
      email: z.union([z.literal(""), z.email("Escribe un correo válido.")]),
    }).parse(Object.fromEntries(form));
    const patient = await createPatient(pro.id, { ...input, country: "España" });
    const phone = String(form.get("phone") ?? "").trim().slice(0, 30);
    if (phone) await db.patient.update({ where: { id: patient.id }, data: { phone } });
    await log(pro, "create-patient", patient.id);
    revalidatePath("/secretaria");
    return { ok: "Ficha creada." };
  });
}

export async function addVisit(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireSecretary();
    const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Escribe la hora.").parse(form.get("time"));
    const [h, m] = time.split(":").map(Number);
    const patientId = String(form.get("patientId"));
    await createAppointment(pro.id, patientId, { day: day.parse(form.get("day")), min: h! * 60 + m!, durationMin: z.coerce.number().int().min(5).max(480).parse(form.get("duration")) });
    await log(pro, "book-visit", patientId);
    revalidatePath("/secretaria");
    return { ok: "Cita creada." };
  });
}

export async function dropVisit(id: string) {
  const pro = await requireSecretary();
  const visit = await db.appointment.findFirst({ where: { id, professionalId: pro.id } });
  if (!visit) return;
  await cancelAppointment(pro.id, id);
  await log(pro, "cancel-visit", visit.patientId);
  revalidatePath("/secretaria");
}
