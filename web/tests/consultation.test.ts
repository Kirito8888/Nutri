import { randomUUID } from "node:crypto";
import { rm } from "node:fs/promises";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { today } from "@/lib/dates";
import { MEASUREMENT_TYPES } from "@/lib/measurement-types";
import { registerProfessional } from "@/server/accounts";
import { addObservation, createForm, deleteObservation, findForm, getRecord, listObservations, saveRecord, submitForm } from "@/server/clinical";
import { listConsultations, saveConsultation, startConsultation } from "@/server/consultations";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { deleteFile, listFiles, openFile, saveFile } from "@/server/files";
import { addGoal, listGoals, toggleGoal } from "@/server/goals";
import { deleteMeasurement, listMeasurements, recordMeasurements } from "@/server/measurements";
import { createPatient } from "@/server/patients";

let mine = "", other = "", patientId = "";

beforeAll(async () => {
  for (const [code, name, group, unit, minValue, maxValue] of MEASUREMENT_TYPES) {
    await db.measurementType.upsert({ where: { code }, update: {}, create: { code, name, group, unit, minValue, maxValue } });
  }
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  mine = await id("c@racio.test");
  other = await id("d@racio.test");
  patientId = (await createPatient(mine, { name: "Marta Ejemplo", sex: "FEMALE", birthDate: "1990-05-05", country: "España" })).id;
});
afterAll(async () => {
  await db.$disconnect();
  await rm("data/test-storage", { recursive: true, force: true });
});

describe("consulta", () => {
  it("formulario previo: una sola respuesta y sin pisar lo del profesional", async () => {
    await saveRecord(mine, patientId, { allergies: "Ninguna conocida" });
    await expect(createForm(other, patientId, "http://x")).rejects.toThrow(NotFound);
    const token = (await createForm(mine, patientId, "http://x")).split("/").pop()!;
    expect((await findForm(token))!.fields).not.toContain("clinicalGoals");
    await expect(submitForm(token, {})).rejects.toThrow(UserError);
    await submitForm(token, { allergies: "Frutos secos", occupation: "Oficina", clinicalGoals: "no permitido" });
    const record = await getRecord(mine, patientId);
    expect(record).toMatchObject({ allergies: "Ninguna conocida", occupation: "Oficina", clinicalGoals: null });
    await expect(submitForm(token, { occupation: "otra" })).rejects.toThrow(UserError);
    expect(await findForm(token)).toBeNull();
  });

  it("observaciones, notas y objetivos son privados", async () => {
    await addObservation(mine, patientId, today(), "Primera visita");
    const [obs] = await listObservations(mine, patientId);
    await expect(deleteObservation(other, obs!.id)).rejects.toThrow(NotFound);
    const c = await startConsultation(mine, patientId);
    expect((await startConsultation(mine, patientId)).id).toBe(c.id);
    await expect(saveConsultation(other, c.id, "x", true)).rejects.toThrow(NotFound);
    await saveConsultation(mine, c.id, "Revisar en un mes", true);
    expect((await listConsultations(mine, patientId))[0]!.finishedAt).not.toBeNull();
    await expect(addGoal(mine, patientId, { title: "Meta", targetValue: 60 })).rejects.toThrow(UserError);
    await addGoal(mine, patientId, { title: "Bajar peso", typeCode: "weight", targetValue: 65 });
    const [goal] = await listGoals(mine, patientId);
    await expect(toggleGoal(other, goal!.id)).rejects.toThrow(NotFound);
    await toggleGoal(mine, goal!.id);
    expect((await listGoals(mine, patientId))[0]!.completedAt).not.toBeNull();
  });

  it("medidas: se borran solo las propias", async () => {
    await recordMeasurements(mine, patientId, today(), { waist: 80, glucose: 90 });
    const [m] = await listMeasurements(mine, patientId);
    await expect(deleteMeasurement(other, m!.id)).rejects.toThrow(NotFound);
    await deleteMeasurement(mine, m!.id);
    expect(await listMeasurements(mine, patientId)).toHaveLength(1);
  });

  it("archivos: tipo por contenido, ruta propia y acceso solo del dueño", async () => {
    const pdf = new TextEncoder().encode("%PDF-1.4 prueba");
    await expect(saveFile(mine, patientId, "OTHER", "x.pdf", new TextEncoder().encode("<script>"))).rejects.toThrow(UserError);
    await expect(saveFile(other, patientId, "OTHER", "x.pdf", pdf)).rejects.toThrow(NotFound);
    const file = await saveFile(mine, patientId, "BLOOD_TEST", "../../analitica.pdf", pdf);
    expect(file.name).not.toContain("/");
    expect(file.path).not.toContain("analitica");
    await expect(openFile(other, file.id)).rejects.toThrow(NotFound);
    expect((await openFile(mine, file.id)).bytes.length).toBe(pdf.length);
    await expect(deleteFile(other, file.id)).rejects.toThrow(NotFound);
    await deleteFile(mine, file.id);
    expect(await listFiles(mine, patientId)).toHaveLength(0);
  });
});
