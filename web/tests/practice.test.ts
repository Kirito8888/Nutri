import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { checkCredentials, registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { createPatient } from "@/server/patients";
import {
  activity, addPayment, createPatientAccess, createSecretary, createTag, deleteTag, filterPatients, followUpAll, importPatients,
  listPayments, listSecretaries, listTags, removeSecretary, setPatientTags, settlePayment, statistics, totals,
} from "@/server/practice";

let me = "", other = "", ana = "";
beforeAll(async () => {
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("gestion@racio.test");
  other = await id("gestion2@racio.test");
  ana = (await createPatient(me, { name: "Ana Gestión", sex: "FEMALE", birthDate: "1990-05-05", country: "España", email: "ana.gestion@racio.test" })).id;
});
afterAll(() => db.$disconnect());

describe("gestión de la consulta", () => {
  it("etiquetas y filtros", async () => {
    await createTag(me, "Deporte");
    await expect(createTag(me, "Deporte")).rejects.toThrow(UserError);
    const [tag] = await listTags(me);
    await setPatientTags(me, ana, [tag!.id, "ajena"]);
    expect((await filterPatients(me, { tagId: tag!.id })).map((p) => p.id)).toEqual([ana]);
    expect(await filterPatients(me, { access: "con" })).toEqual([]);
    expect(await filterPatients(me, { active: true })).toHaveLength(1);
    await expect(setPatientTags(other, ana, [])).rejects.toThrow(NotFound);
    await expect(deleteTag(other, tag!.id)).rejects.toThrow(NotFound);
  });
  it("importa pacientes sin duplicar y señala filas malas", async () => {
    const csv = "nombre;sexo;nacimiento;correo\nLuis Importado;hombre;03/02/1980;\nAna Gestión;mujer;1990-05-05;\nMala Fila;x;1990-01-01;\n";
    expect(await importPatients(me, csv)).toEqual({ added: 1, skipped: 1, errors: ["Fila 4"] });
    await expect(importPatients(me, "nombre\nx")).rejects.toThrow(UserError);
    const s = await statistics(me);
    expect(s.total).toBe(2);
    expect(s.byAge.reduce((t, b) => t + b.women + b.men, 0)).toBe(2);
  });
  it("acceso temporal, seguimiento y secretaría", async () => {
    const password = await createPatientAccess(me, ana);
    expect((await checkCredentials("ana.gestion@racio.test", password)).role).toBe("PATIENT");
    await expect(createPatientAccess(me, ana)).rejects.toThrow(UserError);
    expect((await followUpAll(me))[0]).toMatchObject({ id: ana, lastDay: null });
    const secret = await createSecretary(me, "Sara", "secretaria@racio.test");
    expect((await checkCredentials("secretaria@racio.test", secret)).role).toBe("SECRETARY");
    const [row] = await listSecretaries(me);
    await expect(removeSecretary(other, row!.id)).rejects.toThrow(NotFound);
    await removeSecretary(me, row!.id);
    expect(await db.user.count({ where: { email: "secretaria@racio.test" } })).toBe(0);
    expect((await activity(me)).map((a) => a.action)).toContain("access");
  });
  it("cobros", async () => {
    await expect(addPayment(me, ana, { concept: "x", amountCents: 0, paid: false })).rejects.toThrow(UserError);
    await addPayment(me, ana, { concept: "Consulta", amountCents: 4500, paid: false });
    const [p] = await listPayments(me);
    await settlePayment(me, p!.id, "paid");
    expect(totals(await listPayments(me))).toEqual({ paid: 4500, pending: 0 });
    await expect(settlePayment(other, p!.id, "cancelled")).rejects.toThrow(NotFound);
  });
});
