"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { decimal, run, type FormState } from "@/server/action";
import { toMetric, units } from "@/lib/units";
import * as habits from "@/server/habits";
import { savePatientUnits } from "@/server/settings";
import { requirePatient } from "@/server/session";

type Patient = Awaited<ReturnType<typeof requirePatient>>;
async function act(form: FormData, work: (patient: Patient) => Promise<unknown>, ok?: string): Promise<FormState> {
  return run(form, async () => {
    await work(await requirePatient());
    revalidatePath("/mi", "layout");
    return ok ? { ok } : undefined;
  });
}
async function tap(work: (patient: Patient) => Promise<unknown>) {
  await work(await requirePatient());
  revalidatePath("/mi", "layout");
}

export const quickWater = async (day: string, ml: number) => tap((p) => habits.logWater(p, day, ml));
export async function addWater(day: string, _: FormState, form: FormData) {
  return act(form, (p) => habits.logWater(p, day, Math.round(toMetric(decimal("Cantidad", 1, 3000).parse(form.get("ml")), "ml", units(p.units)))), "Apuntado.");
}
export async function addActivity(day: string, _: FormState, form: FormData) {
  return act(form, (p) => habits.logActivity(p, day, {
    name: String(form.get("name")),
    minutes: Math.round(decimal("Minutos", 1, 600).parse(form.get("minutes"))),
    met: String(form.get("met") ?? "").trim() ? decimal("MET", 1, 25).parse(form.get("met")) : undefined,
  }), "Actividad apuntada.");
}
export const dropWater = async (id: string) => tap((p) => habits.removeWater(p, id));
export const dropActivity = async (id: string) => tap((p) => habits.removeActivity(p, id));

export async function newShopping(_: FormState, form: FormData) {
  return act(form, (p) => habits.createShoppingList(p.id, z.coerce.number().int().parse(form.get("weeks"))), "Lista creada.");
}
export async function newManualShopping(_: FormState, form: FormData) {
  return act(form, (p) => habits.createShoppingList(p.id, null, String(form.get("name"))), "Lista creada.");
}
export async function addItem(listId: string, _: FormState, form: FormData) {
  return act(form, (p) => habits.addShoppingItem(p.id, listId, String(form.get("name"))));
}
export const toggleItem = async (id: string) => tap((p) => habits.toggleShoppingItem(p.id, id));
export const dropShopping = async (id: string) => tap((p) => habits.removeShoppingList(p.id, id));

export async function review(appointmentId: string, _: FormState, form: FormData) {
  return act(form, (p) => habits.reviewVisit(p.id, appointmentId, {
    score: z.coerce.number().int().parse(form.get("score")),
    comment: String(form.get("comment") ?? ""),
    anonymous: form.get("anonymous") === "on",
  }), "Gracias por tu opinión.");
}

export async function editMyUnits(_: FormState, form: FormData) {
  return act(form, (p) => savePatientUnits(p.id, String(form.get("units"))), "Unidades guardadas.");
}
