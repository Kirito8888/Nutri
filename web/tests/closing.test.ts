import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { isDay } from "@/lib/dates";
import { checkCredentials, registerProfessional, requestReset, resetPassword } from "@/server/accounts";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { exportCsv } from "@/server/export";
import { saveFile } from "@/server/files";
import { hashPassword } from "@/server/password";
import { archivePatient, createPatient, deletePatient, listArchived, listPatients, restorePatient, setPermissions, updatePatient } from "@/server/patients";
import { saveFormQuestions, saveProfile } from "@/server/settings";

const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0]);
const data = { name: "Cierre Ejemplo", sex: "FEMALE" as const, birthDate: "1990-01-01", country: "España" };
let me = "", other = "";

beforeAll(async () => {
  const pro = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await pro("cierre@nutri.test");
  other = await pro("cierre2@nutri.test");
});
afterAll(() => db.$disconnect());

async function withAccount(email: string) {
  const patient = await createPatient(me, { ...data, email });
  const user = await db.user.create({ data: { email, passwordHash: "x:00", role: "PATIENT" } });
  await db.patient.update({ where: { id: patient.id }, data: { userId: user.id } });
  await db.session.create({ data: { userId: user.id, tokenHash: randomUUID(), expiresAt: new Date(Date.now() + 1e6) } });
  return { patient, user };
}
const resetLink = async (email: string) => {
  const sent = await db.emailOutbox.findFirst({ where: { toEmail: email, dedupeKey: { startsWith: "reset:" } }, orderBy: { createdAt: "desc" } });
  return sent?.body.match(/recuperar\/([\w-]+)/)?.[1] ?? null;
};

describe("recuperar contraseña", () => {
  it("el enlace sirve una vez, cierra sesiones y no delata cuentas", async () => {
    const { user } = await withAccount("olvido@nutri.test");
    await requestReset("nadie@nutri.test", "http://x");
    expect(await resetLink("nadie@nutri.test")).toBeNull();
    await requestReset(" Olvido@nutri.test ", "http://x");
    const token = (await resetLink("olvido@nutri.test"))!;
    const next = randomUUID();
    await expect(resetPassword(token, "corta")).rejects.toThrow(UserError);
    await resetPassword(token, next);
    expect((await checkCredentials("olvido@nutri.test", next)).id).toBe(user.id);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    await expect(resetPassword(token, randomUUID())).rejects.toThrow(UserError);
  });

  it("caduca y limita las peticiones por correo", async () => {
    await withAccount("limite@nutri.test");
    for (let i = 0; i < 5; i++) await requestReset("limite@nutri.test", "http://x");
    expect(await db.emailOutbox.count({ where: { toEmail: "limite@nutri.test" } })).toBe(3);
    const token = (await resetLink("limite@nutri.test"))!;
    await db.accessToken.updateMany({ where: { kind: "PASSWORD_RESET" }, data: { expiresAt: new Date(0) } });
    await expect(resetPassword(token, randomUUID())).rejects.toThrow(UserError);
  });
});

describe("fichas", () => {
  it("solo el dueño cambia permisos, datos, archiva o borra", async () => {
    const patient = await createPatient(me, data);
    await expect(setPermissions(other, patient.id, [])).rejects.toThrow(NotFound);
    await expect(updatePatient(other, patient.id, data)).rejects.toThrow(NotFound);
    await expect(archivePatient(other, patient.id)).rejects.toThrow(NotFound);
    await expect(deletePatient(other, patient.id, data.name)).rejects.toThrow(NotFound);
    await setPermissions(me, patient.id, ["canMessage", "role"]);
    expect(await db.patient.findUniqueOrThrow({ where: { id: patient.id } })).toMatchObject({ canMessage: true, canLogDiary: false, canSeeNutrition: false });
  });

  it("cambiar el correo cambia también el de entrada", async () => {
    const { patient, user } = await withAccount("antes@nutri.test");
    await expect(updatePatient(me, patient.id, { ...data, email: "cierre2@nutri.test" })).rejects.toThrow(UserError);
    await updatePatient(me, patient.id, { ...data, email: "Despues@nutri.test" });
    expect((await db.user.findUniqueOrThrow({ where: { id: user.id } })).email).toBe("despues@nutri.test");
  });

  it("archivar quita el acceso y la saca de la lista; restaurar la devuelve", async () => {
    const { patient, user } = await withAccount("archivo@nutri.test");
    await archivePatient(me, patient.id);
    expect((await listPatients(me)).map((p) => p.id)).not.toContain(patient.id);
    expect((await listArchived(me)).map((p) => p.id)).toContain(patient.id);
    expect(await db.session.count({ where: { userId: user.id } })).toBe(0);
    await requestReset("archivo@nutri.test", "http://x");
    expect(await resetLink("archivo@nutri.test")).toBeNull();
    await restorePatient(me, patient.id);
    expect((await listPatients(me)).map((p) => p.id)).toContain(patient.id);
  });

  it("borrar exige el nombre y no deja cuenta, filas ni archivos", async () => {
    const { patient, user } = await withAccount("borrar@nutri.test");
    const file = await saveFile(me, patient.id, "REPORT", "a.pdf", pdf);
    const path = join(process.env.STORAGE_DIR!, file.path);
    await db.message.create({ data: { patientId: patient.id, senderUserId: user.id, body: "hola" } });
    await db.goal.create({ data: { patientId: patient.id, title: "x" } });
    await requestReset("borrar@nutri.test", "http://x");
    await expect(deletePatient(me, patient.id, "otro nombre")).rejects.toThrow(UserError);
    await deletePatient(me, patient.id, "cierre ejemplo");
    expect(existsSync(path)).toBe(false);
    expect(await db.user.findUnique({ where: { id: user.id } })).toBeNull();
    for (const count of [db.patient.count({ where: { id: patient.id } }), db.message.count({ where: { patientId: patient.id } }), db.storedFile.count({ where: { patientId: patient.id } }), db.emailOutbox.count({ where: { toEmail: "borrar@nutri.test" } })]) {
      expect(await count).toBe(0);
    }
    expect(await db.auditLog.count({ where: { entityId: patient.id, action: "delete" } })).toBe(1);
  });
});

describe("exportar y ajustes", () => {
  it("el CSV es solo de los propios y neutraliza fórmulas", async () => {
    await createPatient(me, { ...data, name: "=2+2; \"raro\"" });
    await createPatient(other, { ...data, name: "Ajena Ejemplo" });
    const file = await exportCsv(me, "pacientes");
    expect(file).toContain(`"'=2+2; ""raro"""`);
    expect(file).not.toContain("Ajena");
  });

  it("valida la zona horaria y las preguntas", async () => {
    await expect(saveProfile(me, { name: "P", timezone: "Marte/Norte" })).rejects.toThrow(UserError);
    await saveProfile(me, { name: " P ", timezone: "Europe/Madrid", phone: " " });
    expect(await db.professional.findUniqueOrThrow({ where: { id: me } })).toMatchObject({ name: "P", phone: null });
    await expect(saveFormQuestions(me, [])).rejects.toThrow(UserError);
  });
});

describe("auditoría", () => {
  it("frena los intentos de entrada repetidos y se olvida al acertar", async () => {
    const password = randomUUID();
    await registerProfessional({ name: "f", email: "fuerza@nutri.test", password });
    for (let i = 0; i < 9; i++) await expect(checkCredentials("fuerza@nutri.test", "no")).rejects.toThrow("incorrectos");
    await checkCredentials("fuerza@nutri.test", password);
    for (let i = 0; i < 10; i++) await expect(checkCredentials("fuerza@nutri.test", "no")).rejects.toThrow("incorrectos");
    await expect(checkCredentials("fuerza@nutri.test", password)).rejects.toThrow("Demasiados");
  });

  it("dice a un paciente archivado que su acceso está desactivado", async () => {
    const password = randomUUID();
    const patient = await createPatient(me, { ...data, email: "baja@nutri.test" });
    const user = await db.user.create({ data: { email: "baja@nutri.test", passwordHash: await hashPassword(password), role: "PATIENT" } });
    await db.patient.update({ where: { id: patient.id }, data: { userId: user.id } });
    await archivePatient(me, patient.id);
    await expect(checkCredentials("baja@nutri.test", password)).rejects.toThrow("desactivado");
  });

  it("no acepta fechas que no existen", () => {
    expect(["2026-02-28", "2028-02-29"].every(isDay)).toBe(true);
    expect(["2026-02-29", "2026-02-31", "2026-13-01", "abc", "", undefined].some(isDay)).toBe(false);
  });
});
