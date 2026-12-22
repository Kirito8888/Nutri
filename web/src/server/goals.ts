import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";

export async function listGoals(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.goal.findMany({ where: { patientId }, include: { type: true }, orderBy: [{ completedAt: "asc" }, { createdAt: "desc" }] });
}

export async function addGoal(professionalId: string, patientId: string, input: { title: string; typeCode?: string; targetValue?: number; dueOn?: string }) {
  await getPatient(professionalId, patientId);
  if (input.targetValue !== undefined) {
    if (!input.typeCode) throw new UserError("Elige la medida a la que se refiere el valor.");
    const type = await db.measurementType.findUniqueOrThrow({ where: { code: input.typeCode } });
    if ((type.minValue !== null && input.targetValue < type.minValue) || (type.maxValue !== null && input.targetValue > type.maxValue)) {
      throw new UserError(`El valor debe estar entre ${type.minValue} y ${type.maxValue} ${type.unit}.`);
    }
  }
  await db.goal.create({ data: { patientId, title: input.title, typeCode: input.typeCode, targetValue: input.targetValue, dueOn: input.dueOn } });
}

export async function toggleGoal(professionalId: string, id: string) {
  const goal = await db.goal.findFirst({ where: { id, patient: { professionalId } } });
  if (!goal) throw new NotFound();
  await db.goal.update({ where: { id }, data: { completedAt: goal.completedAt ? null : new Date() } });
}
