"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { parse, run, type FormState } from "@/server/action";
import { requestBooking } from "@/server/booking";

const schema = z.object({
  serviceId: z.string().min(1),
  startAt: z.iso.datetime("Elige una hora."),
  name: z.string().trim().min(2, "Escribe tu nombre.").max(120),
  email: z.email("Escribe un correo válido."),
  phone: z.string().max(30).optional(),
  sex: z.enum(["FEMALE", "MALE"], "Elige el sexo."),
  birthDate: z.iso.date("Escribe tu fecha de nacimiento.").refine((d) => d > "1900-01-01" && d < new Date().toISOString().slice(0, 10), "Revisa la fecha de nacimiento."),
  reason: z.string().max(500).optional(),
});

export async function book(slug: string, _: FormState, form: FormData): Promise<FormState> {
  return run(form, async () => {
    await requestBooking(slug, parse(schema, form));
    redirect(`/reservar/${encodeURIComponent(slug)}?enviado=1`);
  });
}
