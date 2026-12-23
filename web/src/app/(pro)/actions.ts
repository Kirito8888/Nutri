"use server";

import { appOrigin } from "@/server/origin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { decimal, parse, run, type FormState } from "@/server/action";
import { CLINICAL_FIELDS } from "@/lib/clinical";
import { MEASUREMENT_TYPES } from "@/lib/measurement-types";
import { toMetric, units } from "@/lib/units";
import { addObservation, createForm, deleteObservation, saveRecord } from "@/server/clinical";
import { saveConsultation, startConsultation } from "@/server/consultations";
import { deleteEnergyPlan, saveEnergyPlan } from "@/server/energy";
import { bmrEquations, EER_LEVELS, LIFE_STAGES, type BmrKey, type EerLevel, type LifeStage } from "@/lib/nutrition/equations";
import { deleteFile } from "@/server/files";
import { addGoal, toggleGoal } from "@/server/goals";
import { chooseTypes, deleteMeasurement, importMeasurements, recordMeasurements, saveBodyFat, setRange } from "@/server/measurements";
import { createPatient, invitePatient, setLactation, setLastPeriod } from "@/server/patients";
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
    for (const [code, label] of MEASUREMENT_TYPES) {
      const raw = String(form.get(code) ?? "").trim();
      if (raw) values[code] = toMetric(decimal(label, 0, 10000).parse(raw), MEASUREMENT_TYPES.find((t) => t[0] === code)![3], units(pro.units));
    }
    await recordMeasurements(pro.id, patientId, measuredOn, values);
    refresh();
    return { ok: "Medidas registradas." };
  });
}

export async function saveEnergy(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const optional = (label: string, min: number, max: number) => z.preprocess((v) => (String(v ?? "").trim() === "" ? undefined : v), decimal(label, min, max).optional());
    const input = parse(
      z.object({
        name: z.string().max(40).optional(),
        equation: z.enum(Object.keys(bmrEquations) as [BmrKey, ...BmrKey[]]),
        method: z.enum(["PAL", "MET", "EER"]),
        eerLevel: z.enum(Object.keys(EER_LEVELS) as [EerLevel, ...EerLevel[]]),
        activityFactor: decimal("Actividad", 1, 2.5),
        adjustmentKcal: decimal("Ajuste", -1500, 1500),
        macroMode: z.enum(["pct", "perKg"]),
        carbPct: optional("Hidratos", 0, 100),
        proteinPct: optional("Proteína", 0, 100),
        fatPct: optional("Grasas", 0, 100),
        proteinPerKg: optional("Proteína por kg", 0, 6),
        fatPerKg: optional("Grasa por kg", 0, 5),
        fiberG: optional("Fibra", 0, 150),
        targetWeightKg: optional("Peso objetivo", 20, 800),
        fatFreeMassKg: optional("Masa libre de grasa", 10, 450),
        referenceSource: z.string().max(40).optional(),
        lifeStage: z.enum(["auto", "none", ...(Object.keys(LIFE_STAGES) as [LifeStage, ...LifeStage[]])]).optional(),
      }),
      form,
    );
    const activities = [0, 1, 2].flatMap((i) => {
      const name = String(form.get(`activity${i}`) ?? "").trim();
      if (!name) return [];
      return [{ name: name.slice(0, 60), met: decimal("MET", 1, 25).parse(form.get(`met${i}`)), minutes: decimal("Minutos", 1, 600).parse(form.get(`minutes${i}`)), perWeek: decimal("Veces por semana", 1, 21).parse(form.get(`times${i}`)) }];
    });
    const { macroMode, carbPct, proteinPct, fatPct, proteinPerKg, fatPerKg, ...rest } = input;
    for (const k of ["targetWeightKg", "fatFreeMassKg"] as const) if (rest[k] !== undefined) rest[k] = toMetric(rest[k], "kg", units(pro.units));
    if (macroMode === "perKg" && (proteinPerKg === undefined || fatPerKg === undefined)) return { error: "Escribe la proteína y la grasa en gramos por kilo.", values: Object.fromEntries([...form].map(([k, v]) => [k, String(v)])) };
    await saveEnergyPlan(pro.id, patientId, { ...rest, activities, ...(macroMode === "perKg" ? { proteinPerKg, fatPerKg } : { carbPct, proteinPct, fatPct }) });
    refresh();
    return { ok: "Objetivo guardado." };
  });
}

export async function removeEnergyPlan(id: string) {
  const pro = await requireProfessional();
  await deleteEnergyPlan(pro.id, id);
  refresh();
}

export async function invite(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const url = await invitePatient(pro.id, patientId, await appOrigin());
    return { ok: "Invitación creada. En local no se envía correo: está en /dev/correo.", url };
  });
}

export async function saveClinical(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await saveRecord(pro.id, patientId, Object.fromEntries(CLINICAL_FIELDS.map((f) => [f.key, form.get(f.key)])));
    refresh();
    return { ok: "Historia guardada." };
  });
}

export async function observe(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await addObservation(pro.id, patientId, day.parse(form.get("observedOn")), String(form.get("body") ?? ""));
    refresh();
  });
}

export async function removeObservation(id: string) {
  const pro = await requireProfessional();
  await deleteObservation(pro.id, id);
  refresh();
}

export async function sendForm(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const url = await createForm(pro.id, patientId, await appOrigin());
    refresh();
    return { ok: "Enlace creado. Compártelo con el paciente; admite una sola respuesta y caduca en 14 días.", url };
  });
}

export async function openConsultation(patientId: string) {
  const pro = await requireProfessional();
  await startConsultation(pro.id, patientId);
  refresh();
}

export async function writeConsultation(id: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const finish = form.get("finish") === "1";
    await saveConsultation(pro.id, id, String(form.get("notes") ?? ""), finish);
    refresh();
    return { ok: finish ? "Consulta finalizada." : "Notas guardadas." };
  });
}

export async function createGoal(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const input = parse(
      z.object({
        title: z.string().trim().min(2, "Describe el objetivo.").max(200),
        typeCode: z.string().max(40),
        targetValue: z.union([z.literal(""), decimal("Valor", 0, 10000)]),
        dueOn: z.union([z.literal(""), day]),
      }),
      form,
    );
    await addGoal(pro.id, patientId, {
      title: input.title,
      typeCode: input.typeCode || undefined,
      targetValue: input.targetValue === "" ? undefined : toMetric(input.targetValue, MEASUREMENT_TYPES.find((t) => t[0] === input.typeCode)?.[3] ?? "", units(pro.units)),
      dueOn: input.dueOn || undefined,
    });
    refresh();
  });
}

export async function completeGoal(id: string) {
  const pro = await requireProfessional();
  await toggleGoal(pro.id, id);
  refresh();
}

export async function removeMeasurement(id: string) {
  const pro = await requireProfessional();
  await deleteMeasurement(pro.id, id);
  refresh();
}

export async function removeFile(id: string) {
  const pro = await requireProfessional();
  await deleteFile(pro.id, id);
  refresh();
}

// Guarda la estimación por pliegues como grasa corporal, con la ecuación usada.
export async function keepBodyFat(patientId: string, key: string) {
  const pro = await requireProfessional();
  await saveBodyFat(pro.id, patientId, key);
  refresh();
}

export async function uploadMeasurements(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) return { error: "Elige un CSV de hasta 5 MB." };
    const days = await importMeasurements(pro.id, patientId, await file.text());
    refresh();
    return { ok: `Importadas ${days} fechas.` };
  });
}

export async function pickMeasures(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    await chooseTypes(pro.id, form.getAll("code").map(String));
    revalidatePath("/", "layout");
    return { ok: "Selección guardada." };
  });
}

export async function saveRange(_: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const bound = (label: string, v: FormDataEntryValue | null) => (String(v ?? "").trim() ? decimal(label, 0, 100000).parse(v) : null);
    await setRange(pro.id, String(form.get("code")), bound("Mínimo", form.get("low")), bound("Máximo", form.get("high")));
    revalidatePath("/", "layout");
    return { ok: "Rango guardado." };
  });
}

export async function savePregnancy(patientId: string, _: FormState, form: FormData) {
  return run(form, async () => {
    const pro = await requireProfessional();
    const value = String(form.get("lastPeriodOn") ?? "");
    await setLastPeriod(pro.id, patientId, value ? day.parse(value) : null);
    const born = String(form.get("lactationSince") ?? "");
    await setLactation(pro.id, patientId, born ? day.parse(born) : null);
    refresh();
    return { ok: "Guardado." };
  });
}
