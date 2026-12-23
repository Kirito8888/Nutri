"use server";

import { setRecipePhoto } from "@/server/branding";
import { UserError } from "@/server/errors";
import { upload } from "@/server/upload";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { INFO, NUTRIENTS } from "@/lib/nutrition/nutrients";
import { removeFoodSource } from "@/server/food-import";
import { decimal, parse, run, type FormState } from "@/server/action";
import { archiveFood, addMeasure, createFood, removeMeasure, updateFood } from "@/server/foods";
import { addToList, createList, deleteList, removeFromList, setListGrams } from "@/server/lists";
import { saveMealSections } from "@/server/settings";
import { addStarterTemplates } from "@/server/starter-templates";
import * as plans from "@/server/plans";
import { addIngredient, archiveRecipe, removeIngredient, saveRecipe } from "@/server/recipes";
import { requireProfessional } from "@/server/session";
import { addTip, applyTipTemplate, avoidFood, removeTip, removeTipTemplate, saveTipAsTemplate } from "@/server/tips";

const refresh = () => revalidatePath("/", "layout");
const day = z.iso.date("Escribe una fecha válida.");
const basis = z.enum(["ENERGY", "PROTEIN", "CARBOHYDRATE", "FAT"]);
const source = z.object({ type: z.enum(["food", "recipe"]), id: z.string().min(1, "Elige un resultado de la lista.") });

// Comprueba la sesión, ejecuta y refresca. Los fallos previstos vuelven como mensaje.
async function act(form: FormData, work: (professionalId: string) => Promise<unknown>, ok?: string): Promise<FormState> {
  return run(form, async () => {
    const pro = await requireProfessional();
    await work(pro.id);
    refresh();
    return ok ? { ok } : undefined;
  });
}
// Botones sin formulario propio.
async function tap(work: (professionalId: string) => Promise<unknown>) {
  const pro = await requireProfessional();
  await work(pro.id);
  refresh();
}
const mask = (form: FormData) => form.getAll("weekday").reduce<number>((m, v) => m | (1 << Number(v)), 0);

export async function addLine(mealId: string, _: FormState, form: FormData) {
  return act(form, (pro) => {
    const s = parse(source, form);
    const quantity = decimal("Cantidad", 0.1, 5000).parse(form.get("quantity"));
    return plans.addLine(pro, mealId, s, quantity, String(form.get("measureId") ?? "") || null);
  });
}
export async function addAlternative(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.addAlternative(pro, itemId, parse(source, form).id, basis.parse(form.get("basis"))));
}
export async function addFromList(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.addFromList(pro, itemId, String(form.get("listId")), basis.parse(form.get("basis"))));
}
export async function setQuantity(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.setQuantity(pro, itemId, decimal("Cantidad", 0.1, 5000).parse(form.get("quantity")), String(form.get("displayName") ?? "")), "Línea actualizada.");
}
export async function changeSection(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.setSection(pro, itemId, String(form.get("section") ?? "")));
}
export async function recalc(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.recalculate(pro, itemId, basis.parse(form.get("basis"))), "Alternativas recalculadas.");
}
export async function addGroup(mealId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.addGroup(pro, mealId, String(form.get("listId")), decimal("Gramos", 1, 5000).parse(form.get("grams")), basis.parse(form.get("basis"))));
}
export async function copyMealFrom(mealId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.importMeal(pro, mealId, String(form.get("sourceMealId"))), "Comida copiada.");
}
export const reorderItem = async (id: string, to: number) => tap((pro) => plans.reorderItem(pro, id, Math.trunc(to)));
export async function addSystemTemplates(_: FormState, form: FormData) {
  return act(form, (pro) => addStarterTemplates(pro), "Plantillas de ejemplo añadidas.");
}
export async function changeListGrams(itemId: string, _: FormState, form: FormData) {
  return act(form, (pro) => setListGrams(pro, itemId, decimal("Gramos", 1, 5000).parse(form.get("grams"))), "Guardado.");
}
export async function editSections(_: FormState, form: FormData) {
  return act(form, (pro) => saveMealSections(pro, String(form.get("sections") ?? "")), "Secciones guardadas.");
}
export const removeOption = async (id: string) => tap((pro) => plans.removeOption(pro, id));
export const removeItem = async (id: string) => tap((pro) => plans.removeItem(pro, id));
export const moveItem = async (id: string, by: -1 | 1) => tap((pro) => plans.moveItem(pro, id, by === -1 ? -1 : 1));

export async function saveMeal(dayId: string, mealId: string | null, _: FormState, form: FormData) {
  return act(form, (pro) => {
    const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Escribe la hora.").parse(form.get("time"));
    const [h, m] = time.split(":").map(Number);
    return plans.saveMeal(pro, { dayId, mealId: mealId ?? undefined, name: String(form.get("name")), timeMin: h! * 60 + m!, notes: String(form.get("notes") ?? "") });
  }, "Comida guardada.");
}
export const removeMeal = async (id: string) => tap((pro) => plans.removeMeal(pro, id));

export async function changeDays(dayId: string, _: FormState, form: FormData) {
  return act(form, (pro) => (form.get("mode") === "split" ? plans.splitDay(pro, dayId, mask(form)) : plans.setDayWeekdays(pro, dayId, mask(form))), "Semana actualizada.");
}

export async function changeDayTarget(dayId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.setDayTarget(pro, dayId, String(form.get("energyPlanId") ?? "") || null), "Objetivo de estos días actualizado.");
}

export async function publish(patientId: string, _: FormState, form: FormData) {
  const from = String(form.get("from") ?? "");
  return act(form, (pro) => plans.publishPlan(pro, patientId, from ? day.parse(from) : undefined), from ? "Publicación guardada." : "Plan publicado. El paciente ya ve esta versión.");
}
export const cancelScheduled = async (id: string) => tap((pro) => plans.cancelScheduled(pro, id));

export async function importPlan(targetId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.importPlan(pro, targetId, String(form.get("sourceId")), z.enum(["replace", "append"]).parse(form.get("mode")), String(form.get("dayId") ?? "") || undefined), "Plan importado.");
}
export async function saveTemplate(planId: string, _: FormState, form: FormData) {
  return act(form, (pro) => plans.saveAsTemplate(pro, planId, String(form.get("name"))), "Guardado en Plantillas.");
}
export async function newTemplate(_: FormState, form: FormData) {
  return act(form, async (pro) => redirect(`/plantillas/${(await plans.createTemplate(pro, String(form.get("name")))).id}`));
}
export const deleteTemplate = async (id: string) => tap((pro) => plans.deleteTemplate(pro, id));

function foodInput(form: FormData) {
  const optional = (label: string, max: number, raw: FormDataEntryValue | null) => (String(raw ?? "").trim() ? decimal(label, 0, max).parse(raw) : null);
  const per100g = Object.fromEntries(NUTRIENTS.map((c) => [c, optional(INFO[c].name, c === "energy_kcal" ? 900 : INFO[c].unit === "g" ? 100 : 100000, form.get(c))]));
  return {
    name: String(form.get("name")),
    group: String(form.get("group") ?? ""),
    supplement: form.get("supplement") === "on",
    per100g,
    measureName: String(form.get("measureName") ?? ""),
    measureGrams: optional("Gramos de la medida", 5000, form.get("measureGrams")) ?? undefined,
  };
}
export async function newFood(_: FormState, form: FormData) {
  return act(form, (pro) => createFood(pro, foodInput(form)), "Alimento creado.");
}
export async function editFood(id: string, _: FormState, form: FormData) {
  return act(form, (pro) => updateFood(pro, id, foodInput(form)), "Alimento guardado.");
}
export const dropMeasure = async (id: string) => tap((pro) => removeMeasure(pro, id));
export const dropFoodSource = async (id: string) => tap((pro) => removeFoodSource(pro, id));
export async function newMeasure(foodId: string, _: FormState, form: FormData) {
  return act(form, (pro) => addMeasure(pro, foodId, String(form.get("name")), decimal("Gramos", 1, 5000).parse(form.get("grams"))));
}
export const removeFood = async (id: string) => tap((pro) => archiveFood(pro, id));

export async function writeRecipe(id: string | null, _: FormState, form: FormData) {
  return act(form, async (pro) => {
    const prep = String(form.get("prepMinutes") ?? "").trim();
    const saved = await saveRecipe(pro, id, {
      name: String(form.get("name")),
      servings: decimal("Raciones", 1, 50).parse(form.get("servings")),
      prepMinutes: prep ? Math.round(decimal("Minutos", 0, 1440).parse(prep)) : undefined,
      steps: String(form.get("steps") ?? ""),
    });
    if (!id) redirect(`/recetas/${saved}`);
  }, "Receta guardada.");
}
export async function newIngredient(recipeId: string, _: FormState, form: FormData) {
  return act(form, (pro) => addIngredient(pro, recipeId, parse(source, form).id, decimal("Cantidad", 1, 5000).parse(form.get("quantity"))));
}
export const dropIngredient = async (id: string) => tap((pro) => removeIngredient(pro, id));
export async function dropRecipe(id: string) {
  await tap((pro) => archiveRecipe(pro, id));
  redirect("/recetas");
}

export async function newList(_: FormState, form: FormData) {
  return act(form, (pro) => createList(pro, String(form.get("name")), z.enum(["EQUIVALENTS", "FOOD_GROUP"]).parse(form.get("kind"))));
}
export async function newListItem(listId: string, _: FormState, form: FormData) {
  return act(form, (pro) => addToList(pro, listId, parse(source, form).id));
}
export const dropListItem = async (id: string) => tap((pro) => removeFromList(pro, id));
export const dropList = async (id: string) => tap((pro) => deleteList(pro, id));

export async function newTip(patientId: string, _: FormState, form: FormData) {
  return act(form, (pro) => {
    const kind = z.enum(["ACTIVITY", "AVOID", "WATER", "GENERAL"]).parse(form.get("kind"));
    const number = (name: string, label: string, max: number) => (String(form.get(name) ?? "").trim() ? decimal(label, 1, max).parse(form.get(name)) : undefined);
    const data = kind === "WATER" ? { ml: number("ml", "Agua", 6000) }
      : kind === "ACTIVITY" ? { met: number("met", "MET", 25), minutes: number("minutes", "Minutos", 600), perWeek: number("perWeek", "Veces", 21) }
      : undefined;
    return addTip(pro, patientId, kind, String(form.get("title")), String(form.get("body") ?? ""), data && JSON.parse(JSON.stringify(data)));
  });
}
export async function avoid(patientId: string, _: FormState, form: FormData) {
  return act(form, (pro) => avoidFood(pro, patientId, parse(source, form).id));
}
export async function useTipTemplate(patientId: string, _: FormState, form: FormData) {
  return act(form, (pro) => applyTipTemplate(pro, patientId, String(form.get("templateId"))));
}
export const dropTip = async (id: string) => tap((pro) => removeTip(pro, id));
export const keepTip = async (id: string) => tap((pro) => saveTipAsTemplate(pro, id));
export const dropTipTemplate = async (id: string) => tap((pro) => removeTipTemplate(pro, id));

export async function changeRecipePhoto(id: string, _: FormState, form: FormData) {
  return act(form, async (pro) => {
    const photo = await upload(form, "photo");
    if (!photo) throw new UserError("Elige una imagen.");
    await setRecipePhoto(pro, id, photo);
  }, "Foto guardada.");
}
export const dropRecipePhoto = async (id: string) => tap((pro) => setRecipePhoto(pro, id, null));
