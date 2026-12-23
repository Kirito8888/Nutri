// Pautas del paciente y sus plantillas.
import type { RecommendationKind } from "@/generated/prisma/enums";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";

export async function listTips(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.recommendation.findMany({ where: { patientId }, orderBy: { sortOrder: "asc" } });
}

export type TipData = { ml?: number; met?: number; minutes?: number; perWeek?: number };

export async function addTip(professionalId: string, patientId: string, kind: RecommendationKind, title: string, body?: string, data?: TipData) {
  await getPatient(professionalId, patientId);
  const clean = title.trim();
  if (!clean || clean.length > 120) throw new UserError("Escribe un título de hasta 120 caracteres.");
  const count = await db.recommendation.count({ where: { patientId } });
  await db.recommendation.create({ data: { patientId, kind, title: clean, body: body?.trim().slice(0, 2000) || null, sortOrder: count, ...(data && { data }) } });
}

// Un alimento del catálogo como pauta «a evitar».
export async function avoidFood(professionalId: string, patientId: string, foodId: string) {
  const food = await db.food.findFirst({ where: { id: foodId, archivedAt: null, OR: [{ professionalId: null }, { professionalId }] } });
  if (!food) throw new NotFound();
  await addTip(professionalId, patientId, "AVOID", food.name.slice(0, 120));
}

export async function removeTip(professionalId: string, id: string) {
  const gone = await db.recommendation.deleteMany({ where: { id, patient: { professionalId } } });
  if (!gone.count) throw new NotFound();
}

export function listTipTemplates(professionalId: string) {
  return db.recommendationTemplate.findMany({ where: { professionalId }, orderBy: { title: "asc" } });
}

export async function saveTipAsTemplate(professionalId: string, tipId: string) {
  const tip = await db.recommendation.findFirst({ where: { id: tipId, patient: { professionalId } } });
  if (!tip) throw new NotFound();
  await db.recommendationTemplate.create({ data: { professionalId, kind: tip.kind, title: tip.title, body: tip.body, ...(tip.data && { data: tip.data }) } });
}

export async function applyTipTemplate(professionalId: string, patientId: string, templateId: string) {
  const t = await db.recommendationTemplate.findFirst({ where: { id: templateId, professionalId } });
  if (!t) throw new NotFound();
  await addTip(professionalId, patientId, t.kind, t.title, t.body ?? undefined, (t.data as TipData | null) ?? undefined);
}

export async function removeTipTemplate(professionalId: string, id: string) {
  const gone = await db.recommendationTemplate.deleteMany({ where: { id, professionalId } });
  if (!gone.count) throw new NotFound();
}
