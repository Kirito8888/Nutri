"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { decimal, parse, run, type FormState } from "@/server/action";
import { saveEnergyPlan } from "@/server/energy";
import { recordMeasurements } from "@/server/measurements";
import { createPatient, invitePatient } from "@/server/patients";
import { addFood, publishPlan, removeItem } from "@/server/plans";
import { requireProfessional } from "@/server/session";

const day = z.iso.date("Escribe una fecha válida.");
const refresh = () => revalidatePath("/pacientes", "layout");

export async function addPatient(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const input = parse(
      z.object({
        name: z.string().trim().min(2, "Escribe el nombre.").max(120),
        sex: z.enum(["FEMALE", "MALE"], "Elige el sexo para el cálculo."),
        birthDate: day,
        country: z.string().trim().min(2).max(60),
        email: z.union([z.literal(""), z.email("Escribe un correo válido.")]),
      }),
      form,
    );
    const patient = await createPatient(pro.id, input);
    redirect(`/pacientes/${patient.id}/mediciones`);
  });
}

export async function addMeasurements(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const measuredOn = day.parse(form.get("measuredOn"));
    const values: Record<string, number> = {};
    for (const [code, label] of [["weight", "Peso"], ["height", "Altura"]] as const) {
      const raw = String(form.get(code) ?? "").trim();
      if (raw) values[code] = decimal(label, 0, 1000).parse(raw);
    }
    await recordMeasurements(pro.id, patientId, measuredOn, values);
    refresh();
    return { ok: "Medidas registradas." };
  });
}

export async function saveEnergy(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const input = parse(
      z.object({
        equation: z.enum(["mifflin", "harrisRevised"]),
        activityFactor: decimal("Actividad", 1, 2.5),
        adjustmentKcal: decimal("Ajuste", -1500, 1500),
        carbPct: decimal("Hidratos", 0, 100),
        proteinPct: decimal("Proteína", 0, 100),
        fatPct: decimal("Grasas", 0, 100),
      }),
      form,
    );
    await saveEnergyPlan(pro.id, patientId, input);
    refresh();
    return { ok: "Objetivo guardado." };
  });
}

export async function addPlanFood(mealId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const input = parse(z.object({ foodId: z.string().min(1, "Elige un alimento."), grams: decimal("Cantidad", 1, 5000) }), form);
    await addFood(pro.id, mealId, input.foodId, input.grams);
    refresh();
  });
}

export async function removePlanItem(itemId: string) {
  const pro = await requireProfessional();
  await removeItem(pro.id, itemId);
  refresh();
}

export async function publish(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await publishPlan(pro.id, patientId);
    refresh();
    return { ok: "Plan publicado. El paciente ya ve esta versión." };
  });
}

export async function invite(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    // El origen sale de la configuración, no de la cabecera Host, que el cliente controla.
    const local = (await headers()).get("host") ?? "";
    const origin = process.env.APP_URL ?? (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(local) ? `http://${local}` : "http://localhost:3000");
    const url = await invitePatient(pro.id, patientId, origin);
    return { ok: "Invitación creada. En local no se envía correo: está en /dev/correo.", url };
  });
}
