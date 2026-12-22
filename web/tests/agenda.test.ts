import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today, zonedParts, zonedToUtc } from "@/lib/dates";
import { registerProfessional } from "@/server/accounts";
import {
  addHours, calendar, cancelAppointment, consultationFor, createAppointment, createEvent, deleteEvent, expireRequests,
  getAppointment, resolveRequest, saveBooking, saveService, updateAppointment,
} from "@/server/agenda";
import { answerAppointment, freeSlots, patientAppointments, requestBooking } from "@/server/booking";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { allow } from "@/server/limit";
import { createPatient } from "@/server/patients";
import { runTasks } from "@/server/tasks";

const TZ = "Europe/Madrid";
const day = addDays(today(TZ), 10);
let me = "", other = "", slug = "", patientId = "", serviceId = "";

const slots = async (now?: Date) => (await freeSlots(slug, serviceId, now)).days.find((d) => d.day === day)?.slots ?? [];
const at = (min: number) => ({ day, min, durationMin: 30 });
const booking = (startAt: Date, email: string) => ({ serviceId, startAt: startAt.toISOString(), name: "Berta Ejemplo", email, sex: "FEMALE" as const, birthDate: "1988-02-02" });
const mails = (prefix: string) => db.emailOutbox.count({ where: { dedupeKey: { startsWith: prefix } } });

beforeAll(async () => {
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return db.professional.findUniqueOrThrow({ where: { userId: user.id } });
  };
  const mine = await id("agenda@nutri.test");
  me = mine.id;
  slug = mine.slug;
  other = (await id("agenda2@nutri.test")).id;
  patientId = (await createPatient(me, { name: "Iris Ejemplo", sex: "FEMALE", birthDate: "1990-01-01", country: "ES", email: "iris@nutri.test" })).id;
  await addHours(me, [1, 2, 3, 4, 5, 6, 7], 9 * 60, 11 * 60);
  serviceId = (await saveService(me, { name: "Primera visita", durationMin: 30, priceCents: 4000, isPublic: true })).id;
  await saveBooking(me, true, 48);
});
afterAll(() => db.$disconnect());

describe("horas y cambios de hora", () => {
  it("convierte la hora local, salta la que no existe y repite bien la de octubre", () => {
    expect(zonedToUtc("2027-01-15", 9 * 60, TZ)!.toISOString()).toBe("2027-01-15T08:00:00.000Z");
    expect(zonedToUtc("2027-07-15", 9 * 60, TZ)!.toISOString()).toBe("2027-07-15T07:00:00.000Z");
    expect(zonedToUtc("2027-03-28", 150, TZ)).toBeNull();
    expect(zonedToUtc("2027-10-31", 150, TZ)!.toISOString()).toBe("2027-10-31T00:30:00.000Z");
    expect(zonedParts(new Date("2027-03-28T01:00:00Z"), TZ)).toEqual({ day: "2027-03-28", min: 180 });
  });
});

describe("agenda", () => {
  it("no deja solapar citas ni eventos, ni siquiera a la vez", async () => {
    const both = await Promise.allSettled([createAppointment(me, patientId, at(9 * 60)), createAppointment(me, patientId, at(9 * 60 + 15))]);
    expect(both.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await expect(createEvent(me, { title: "Comida", ...at(9 * 60 + 15) })).rejects.toThrow(UserError);
    const { appointments, events } = await calendar(me, day, 1);
    expect(appointments).toHaveLength(1);
    expect(events).toHaveLength(0);
    await cancelAppointment(me, appointments[0]!.id);
    expect(await mails("cancelled:")).toBe(1);
    await createEvent(me, { title: "Comida", ...at(9 * 60) });
    await deleteEvent(me, (await calendar(me, day, 1)).events[0]!.id);
    expect(await db.appointmentSlot.count({ where: { professionalId: me } })).toBe(0);
  });

  it("reprograma, avisa y libera el hueco anterior; si el nuevo está ocupado no cambia nada", async () => {
    const a = await createAppointment(me, patientId, at(9 * 60));
    const b = await createAppointment(me, patientId, at(10 * 60));
    await expect(updateAppointment(me, a.id, at(10 * 60))).rejects.toThrow(UserError);
    expect((await getAppointment(me, a.id)).startAt).toEqual(a.startAt);
    expect(await db.appointmentSlot.count({ where: { appointmentId: a.id } })).toBe(6);
    await updateAppointment(me, a.id, at(9 * 60 + 30));
    expect(await mails("moved:")).toBe(1);
    await createEvent(me, { title: "Libre otra vez", ...at(9 * 60) });
    await deleteEvent(me, (await calendar(me, day, 1)).events[0]!.id);
    await cancelAppointment(me, a.id);
    await cancelAppointment(me, b.id);
    await expect(cancelAppointment(me, b.id)).rejects.toThrow(UserError);
  });

  it("lo ajeno no existe", async () => {
    const a = await createAppointment(me, patientId, at(9 * 60));
    await expect(getAppointment(other, a.id)).rejects.toThrow(NotFound);
    await expect(cancelAppointment(other, a.id)).rejects.toThrow(NotFound);
    await expect(createAppointment(other, patientId, at(9 * 60))).rejects.toThrow(NotFound);
    await expect(createAppointment(me, patientId, { ...at(10 * 60), serviceId: randomUUID() })).rejects.toThrow(NotFound);
    await expect(answerAppointment(randomUUID(), a.id, true)).rejects.toThrow(NotFound);
    expect(await consultationFor(me, a.id)).toBe(patientId);
    expect((await getAppointment(me, a.id)).consultation).not.toBeNull();
    await cancelAppointment(me, a.id);
  });

  it("el paciente confirma o anula, y solo si tiene permiso", async () => {
    const a = await createAppointment(me, patientId, at(9 * 60));
    await db.patient.update({ where: { id: patientId }, data: { canConfirmVisits: false } });
    await expect(answerAppointment(patientId, a.id, true)).rejects.toThrow(UserError);
    await db.patient.update({ where: { id: patientId }, data: { canConfirmVisits: true } });
    await answerAppointment(patientId, a.id, true);
    expect((await patientAppointments(patientId))[0]!.status).toBe("CONFIRMED");
    await answerAppointment(patientId, a.id, false);
    expect(await patientAppointments(patientId)).toHaveLength(0);
    expect(await db.appointmentSlot.count({ where: { appointmentId: a.id } })).toBe(0);
  });
});

describe("reserva pública", () => {
  it("ofrece huecos, retiene el pedido y se puede aceptar o rechazar", async () => {
    const free = await slots();
    expect(free.map((s) => s.min)).toEqual([540, 570, 600, 630]);
    const before = await db.patient.count({ where: { professionalId: me } });
    const first = await requestBooking(slug, booking(free[0]!.startAt, "Berta@nutri.test"));
    expect(await slots()).toHaveLength(3);
    await expect(requestBooking(slug, booking(free[0]!.startAt, "otra@nutri.test"))).rejects.toThrow(UserError);
    // Con un correo ya conocido no se crea otra ficha ni se cambia la que hay.
    const known = await requestBooking(slug, { ...booking(free[1]!.startAt, "iris@nutri.test"), name: "Otro nombre" });
    expect(known.patientId).toBe(patientId);
    expect((await db.patient.findUniqueOrThrow({ where: { id: patientId } })).name).toBe("Iris Ejemplo");
    expect(await db.patient.count({ where: { professionalId: me } })).toBe(before + 1);
    await resolveRequest(me, first.id, true);
    await resolveRequest(me, known.id, false);
    await expect(resolveRequest(me, known.id, true)).rejects.toThrow(UserError);
    expect((await slots()).map((s) => s.min)).toEqual([570, 600, 630]);
    expect(await mails("accepted:")).toBe(1);
    expect(await mails("rejected:")).toBe(1);
    await cancelAppointment(me, first.id);
  });

  it("las solicitudes caducan y liberan el hueco", async () => {
    const free = await slots();
    const row = await requestBooking(slug, booking(free[0]!.startAt, "caduca@nutri.test"));
    const later = new Date(Date.now() + 49 * 36e5);
    expect(await expireRequests(later)).toBe(1);
    expect((await getAppointment(me, row.id)).status).toBe("EXPIRED");
    expect(await slots()).toHaveLength(4);
    await expect(resolveRequest(me, row.id, true)).rejects.toThrow(UserError);
  });

  it("limita las solicitudes pendientes por correo y no existe si está desactivada", async () => {
    const free = await slots();
    const rows = [
      await requestBooking(slug, booking(free[0]!.startAt, "insiste@nutri.test")),
      await requestBooking(slug, booking(free[1]!.startAt, "insiste@nutri.test")),
    ];
    await expect(requestBooking(slug, booking(free[2]!.startAt, "insiste@nutri.test"))).rejects.toThrow(UserError);
    for (const r of rows) await resolveRequest(me, r.id, false);
    await saveBooking(me, false, 48);
    await expect(freeSlots(slug, serviceId)).rejects.toThrow(NotFound);
    await saveBooking(me, true, 48);
    expect(allow("x", 1, 1000, 0)).toBe(true);
    expect(allow("x", 1, 1000, 500)).toBe(false);
    expect(allow("x", 1, 1000, 1500)).toBe(true);
  });
});

describe("tareas", () => {
  it("manda cada recordatorio una sola vez", async () => {
    const a = await createAppointment(me, patientId, at(10 * 60));
    const now = new Date(a.startAt.getTime() - 2 * 36e5);
    await runTasks(now);
    await runTasks(now);
    expect(await mails(`reminder:${a.id}`)).toBe(1);
    await cancelAppointment(me, a.id);
  });
});
