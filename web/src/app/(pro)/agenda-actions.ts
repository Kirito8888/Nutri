"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { decimal, parse, run, type FormState } from "@/server/action";
import * as agenda from "@/server/agenda";
import { UserError } from "@/server/errors";
import { requireProfessional } from "@/server/session";

const day = z.iso.date("Escribe una fecha válida.");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Escribe la hora.").transform((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
const visit = z.object({ day, time, duration: z.coerce.number().int(), serviceId: z.string().optional(), notes: z.string().optional(), videoUrl: z.string().optional() });
const input = (form: FormData) => {
  const { time: min, duration: durationMin, ...rest } = parse(visit, form);
  return { ...rest, min, durationMin };
};

async function act(form: FormData, work: (professionalId: string) => Promise<unknown>, ok?: string): Promise<FormState> {
  return run(form, async () => {
    const pro = await requireProfessional();
    await work(pro.id);
    revalidatePath("/", "layout");
    return ok ? { ok } : undefined;
  });
}

export async function newAppointment(patientId: string, _: FormState, form: FormData) {
  return act(form, async (pro) => redirect(`/agenda/${(await agenda.createAppointment(pro, patientId, input(form))).id}`));
}
export async function saveAppointment(id: string, _: FormState, form: FormData) {
  return act(form, (pro) => agenda.updateAppointment(pro, id, input(form)), "Cita guardada.");
}
export async function changeStatus(id: string, what: "accept" | "reject" | "cancel" | "confirm" | "done", _: FormState, form: FormData) {
  return act(form, (pro) =>
    what === "accept" || what === "reject" ? agenda.resolveRequest(pro, id, what === "accept")
    : what === "cancel" ? agenda.cancelAppointment(pro, id)
    : agenda.markAppointment(pro, id, what === "confirm" ? "CONFIRMED" : "COMPLETED"));
}
export async function cancelVisit(id: string) {
  const pro = await requireProfessional();
  // Si ya no estaba pendiente, basta con recargar.
  await agenda.cancelAppointment(pro.id, id).catch((e) => {
    if (!(e instanceof UserError)) throw e;
  });
  revalidatePath("/", "layout");
}
export async function openConsultation(id: string, _: FormState, form: FormData) {
  return act(form, async (pro) => redirect(`/pacientes/${await agenda.consultationFor(pro, id)}/informacion`));
}

export async function newEvent(_: FormState, form: FormData) {
  return act(form, async (pro) => {
    const { time: min, duration, day: on, title } = parse(z.object({ day, time, duration: z.coerce.number().int(), title: z.string() }), form);
    await agenda.createEvent(pro, { title, day: on, min, durationMin: duration });
  }, "Evento añadido.");
}
export async function dropEvent(id: string) {
  const pro = await requireProfessional();
  await agenda.deleteEvent(pro.id, id);
  revalidatePath("/", "layout");
}

export async function newHours(_: FormState, form: FormData) {
  return act(form, (pro) => {
    const { from, to } = parse(z.object({ from: time, to: time }), form);
    return agenda.addHours(pro, form.getAll("weekday").map(Number), from, to, String(form.get("workplaceId") ?? "") || null);
  }, "Franja añadida.");
}
export async function dropHours(id: string) {
  const pro = await requireProfessional();
  await agenda.removeHours(pro.id, id);
  revalidatePath("/", "layout");
}
export async function newService(_: FormState, form: FormData) {
  return act(form, (pro) =>
    agenda.saveService(pro, {
      name: String(form.get("name")),
      description: String(form.get("description") ?? ""),
      durationMin: decimal("Duración", 5, 480).parse(form.get("duration")),
      priceCents: Math.round(decimal("Precio", 0, 10000).parse(String(form.get("price") ?? "").trim() || "0") * 100),
      isPublic: form.get("isPublic") === "on",
    }), "Servicio añadido.");
}
export async function dropService(id: string) {
  const pro = await requireProfessional();
  await agenda.archiveService(pro.id, id);
  revalidatePath("/", "layout");
}
export async function saveBookingSettings(_: FormState, form: FormData) {
  return act(form, (pro) => agenda.saveBooking(pro, form.get("enabled") === "on", decimal("Plazo", 1, 336).parse(form.get("ttl"))), "Reserva guardada.");
}

