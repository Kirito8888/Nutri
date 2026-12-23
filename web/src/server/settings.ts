import { CLINICAL_FIELDS } from "@/lib/clinical";
import { units } from "@/lib/units";
import { db } from "./db";
import { UserError } from "./errors";

export const TIMEZONES = Intl.supportedValuesOf("timeZone");
export const FORM_QUESTIONS = CLINICAL_FIELDS.filter((f) => f.patient);

export async function saveProfile(professionalId: string, input: { name: string; licenseNumber?: string; phone?: string; address?: string; timezone: string }) {
  if (!TIMEZONES.includes(input.timezone)) throw new UserError("Elige una zona horaria de la lista.");
  await db.professional.update({
    where: { id: professionalId },
    data: {
      name: input.name.trim(),
      licenseNumber: input.licenseNumber?.trim() || null,
      phone: input.phone?.trim() || null,
      address: input.address?.trim() || null,
      timezone: input.timezone,
    },
  });
}

// Se guardan las ocultas; los enlaces ya enviados conservan sus preguntas.
export async function saveFormQuestions(professionalId: string, shown: string[]) {
  const hidden = FORM_QUESTIONS.map((f) => f.key).filter((k) => !shown.includes(k));
  if (hidden.length === FORM_QUESTIONS.length) throw new UserError("Deja al menos una pregunta.");
  await db.professional.update({ where: { id: professionalId }, data: { hiddenFormFields: hidden } });
}

// Secciones que se pueden poner a una línea del plan (entrante, plato…).
export async function saveMealSections(professionalId: string, raw: string) {
  const list = [...new Set(raw.split("\n").map((s) => s.trim().slice(0, 30)).filter(Boolean))];
  if (list.length > 12) throw new UserError("Como máximo 12 secciones.");
  await db.professional.update({ where: { id: professionalId }, data: { mealSections: list } });
}

export async function saveProUnits(professionalId: string, value: string) {
  await db.professional.update({ where: { id: professionalId }, data: { units: units(value) } });
}
export async function savePatientUnits(patientId: string, value: string) {
  await db.patient.update({ where: { id: patientId }, data: { units: units(value) } });
}
