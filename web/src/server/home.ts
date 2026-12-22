import { db } from "./db";

// Resumen de inicio: lo que ha llegado de los pacientes y lo que está a medias.
export async function homeSummary(professionalId: string) {
  const mine = { patient: { professionalId, archivedAt: null } };
  const [meals, forms, open] = await Promise.all([
    db.diaryMeal.findMany({ where: mine, include: { patient: true }, orderBy: { updatedAt: "desc" }, take: 8 }),
    db.assessmentForm.findMany({ where: { ...mine, completedAt: { not: null } }, include: { patient: true }, orderBy: { completedAt: "desc" }, take: 5 }),
    db.consultation.findMany({ where: { ...mine, finishedAt: null }, include: { patient: true }, orderBy: { startedAt: "desc" } }),
  ]);
  return { meals, forms, open };
}
