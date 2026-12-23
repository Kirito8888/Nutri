import type { AppointmentStatus, Prisma } from "@/generated/prisma/client";
import { addDays, formatWhen, zonedParts, zonedToUtc } from "@/lib/dates";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { mail } from "./notify";
import { getPatient } from "./patients";

export const STEP = 5; // minutos que ocupa cada tramo reservado
export const ACTIVE: AppointmentStatus[] = ["REQUESTED", "UNCONFIRMED", "CONFIRMED"];
export const STATUS_LABEL: Record<AppointmentStatus, string> = {
  REQUESTED: "Solicitada", UNCONFIRMED: "Sin confirmar", CONFIRMED: "Confirmada",
  REJECTED: "Rechazada", EXPIRED: "Caducada", CANCELLED: "Cancelada", COMPLETED: "Realizada",
};

type Tx = Prisma.TransactionClient;
export type Range = { startAt: Date; endAt: Date };

export const slotsOf = ({ startAt, endAt }: Range) =>
  Array.from({ length: Math.ceil((endAt.getTime() - startAt.getTime()) / (STEP * 6e4)) }, (_, i) => new Date(startAt.getTime() + i * STEP * 6e4));

export function range(startAt: Date, durationMin: number): Range {
  if (Number.isNaN(startAt.getTime()) || startAt.getTime() % (STEP * 6e4)) throw new UserError("La hora debe ir de 5 en 5 minutos.");
  if (!Number.isInteger(durationMin) || durationMin < STEP || durationMin > 480 || durationMin % STEP) throw new UserError("La duración va de 5 a 480 minutos, de 5 en 5.");
  return { startAt, endAt: new Date(startAt.getTime() + durationMin * 6e4) };
}

// La clave única (profesional, tramo) es la que impide solapes, también con peticiones a la vez.
export async function takeSlots(tx: Tx, professionalId: string, when: Range, owner: { appointmentId: string } | { eventId: string }) {
  try {
    for (const slotAt of slotsOf(when)) await tx.appointmentSlot.create({ data: { professionalId, slotAt, ...owner } });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new UserError("Ese hueco está ocupado. Elige otra hora.");
    throw e;
  }
}

// ───── Caducidad ─────

export async function expireRequests(now = new Date()) {
  const due = await db.appointment.findMany({
    where: { status: "REQUESTED", expiresAt: { lte: now } },
    include: { patient: true, professional: true },
  });
  for (const a of due) {
    const [changed] = await db.$transaction([
      db.appointment.updateMany({ where: { id: a.id, status: "REQUESTED" }, data: { status: "EXPIRED" } }),
      db.appointmentSlot.deleteMany({ where: { appointmentId: a.id } }),
    ]);
    if (changed.count) await mail(`expired:${a.id}`, a.patient.email, "Tu solicitud de cita ha caducado",
      `No hemos podido confirmar a tiempo la cita del ${formatWhen(a.startAt, a.professional.timezone)} con ${a.professional.name}. Puedes pedir otra hora.`);
  }
  return due.length;
}

// ───── Citas ─────

export type AppointmentInput = { day: string; min: number; durationMin: number; serviceId?: string | null; notes?: string; videoUrl?: string };

async function details(professionalId: string, input: AppointmentInput) {
  const pro = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  if (input.serviceId && !(await db.service.findFirst({ where: { id: input.serviceId, professionalId } }))) throw new NotFound();
  const startAt = zonedToUtc(input.day, input.min, pro.timezone);
  if (!startAt) throw new UserError("Esa hora no existe ese día por el cambio de hora.");
  const videoUrl = input.videoUrl?.trim() || null;
  if (videoUrl && !/^https:\/\/\S+$/.test(videoUrl)) throw new UserError("El enlace de videollamada debe empezar por https://");
  if ((input.notes?.length ?? 0) > 2000) throw new UserError("Las notas admiten 2000 caracteres.");
  return { pro, when: range(startAt, input.durationMin), data: { serviceId: input.serviceId || null, notes: input.notes?.trim() || null, videoUrl } };
}

export async function getAppointment(professionalId: string, id: string) {
  const row = await db.appointment.findFirst({
    where: { id, professionalId },
    include: { patient: true, service: true, professional: true, consultation: true },
  });
  if (!row) throw new NotFound();
  return row;
}

export async function createAppointment(professionalId: string, patientId: string, input: AppointmentInput) {
  const patient = await getPatient(professionalId, patientId);
  await expireRequests();
  const { pro, when, data } = await details(professionalId, input);
  const row = await db.$transaction(async (tx) => {
    const a = await tx.appointment.create({ data: { professionalId, patientId, status: "UNCONFIRMED", ...when, ...data } });
    await takeSlots(tx, professionalId, when, { appointmentId: a.id });
    return a;
  });
  if (when.startAt > new Date()) await mail(`created:${row.id}`, patient.email, "Nueva cita",
    `${pro.name} te ha dado cita el ${formatWhen(row.startAt, pro.timezone)}. Puedes confirmarla desde la app.`);
  return row;
}

export async function updateAppointment(professionalId: string, id: string, input: AppointmentInput) {
  const current = await getAppointment(professionalId, id);
  if (!ACTIVE.includes(current.status)) throw new UserError("Esta cita ya no se puede cambiar.");
  await expireRequests();
  const { pro, when, data } = await details(professionalId, input);
  const moved = when.startAt.getTime() !== current.startAt.getTime() || when.endAt.getTime() !== current.endAt.getTime();
  await db.$transaction(async (tx) => {
    // Cambiar la hora de una solicitud la convierte en propuesta: el paciente debe confirmarla.
    await tx.appointment.update({ where: { id }, data: { ...data, ...when, ...(moved && { status: "UNCONFIRMED", expiresAt: null, reminderSentAt: null }) } });
    if (!moved) return;
    await tx.appointmentSlot.deleteMany({ where: { appointmentId: id } });
    await takeSlots(tx, professionalId, when, { appointmentId: id });
  });
  if (moved) await mail(`moved:${id}:${when.startAt.toISOString()}:${Date.now()}`, current.patient.email, "Tu cita ha cambiado de hora",
    `${pro.name} ha pasado tu cita del ${formatWhen(current.startAt, pro.timezone)} al ${formatWhen(when.startAt, pro.timezone)}. Confírmala desde la app.`);
}

async function close(professionalId: string, id: string, status: "CANCELLED" | "REJECTED", from: AppointmentStatus[]) {
  const a = await getAppointment(professionalId, id);
  const [changed] = await db.$transaction([
    db.appointment.updateMany({ where: { id, status: { in: from } }, data: { status, expiresAt: null } }),
    db.appointmentSlot.deleteMany({ where: { appointmentId: id, appointment: { status } } }),
  ]);
  if (!changed.count) throw new UserError("Esta cita ya no está pendiente.");
  return a;
}

export async function cancelAppointment(professionalId: string, id: string) {
  const a = await close(professionalId, id, "CANCELLED", ACTIVE);
  await mail(`cancelled:${id}`, a.patient.email, "Cita cancelada", `${a.professional.name} ha cancelado la cita del ${formatWhen(a.startAt, a.professional.timezone)}.`);
}

export async function resolveRequest(professionalId: string, id: string, accept: boolean) {
  await expireRequests();
  if (!accept) {
    const a = await close(professionalId, id, "REJECTED", ["REQUESTED"]);
    await mail(`rejected:${id}`, a.patient.email, "No podemos darte esa hora",
      `${a.professional.name} no puede atenderte el ${formatWhen(a.startAt, a.professional.timezone)}. Puedes pedir otra hora.`);
    return;
  }
  const a = await getAppointment(professionalId, id);
  const changed = await db.appointment.updateMany({ where: { id, status: "REQUESTED" }, data: { status: "CONFIRMED", expiresAt: null } });
  if (!changed.count) throw new UserError("Esta solicitud ya no está pendiente.");
  await mail(`accepted:${id}`, a.patient.email, "Cita confirmada", `Tu cita con ${a.professional.name} del ${formatWhen(a.startAt, a.professional.timezone)} queda confirmada.`);
}

// El profesional anota la confirmación dada por teléfono o en persona, o la asistencia.
export async function markAppointment(professionalId: string, id: string, status: "CONFIRMED" | "COMPLETED") {
  const a = await getAppointment(professionalId, id);
  if (status === "COMPLETED" && a.startAt > new Date()) throw new UserError("La cita todavía no ha empezado.");
  const from: AppointmentStatus[] = status === "CONFIRMED" ? ["UNCONFIRMED"] : ["UNCONFIRMED", "CONFIRMED"];
  const changed = await db.appointment.updateMany({ where: { id, status: { in: from } }, data: { status } });
  if (!changed.count) throw new UserError("La cita no admite ese cambio.");
}

export async function consultationFor(professionalId: string, id: string) {
  const a = await getAppointment(professionalId, id);
  if (a.consultation) return a.patientId;
  if (!ACTIVE.includes(a.status) && a.status !== "COMPLETED") throw new UserError("La cita está anulada.");
  const open = await db.consultation.findFirst({ where: { patientId: a.patientId, finishedAt: null } });
  if (!open) await db.consultation.create({ data: { patientId: a.patientId, appointmentId: id } });
  else if (!open.appointmentId) await db.consultation.update({ where: { id: open.id }, data: { appointmentId: id } });
  return a.patientId;
}

// ───── Calendario ─────

export async function calendar(professionalId: string, fromDay: string, days: number) {
  await expireRequests();
  const pro = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const startOf = (day: string) => zonedToUtc(day, 0, pro.timezone) ?? zonedToUtc(day, 60, pro.timezone)!;
  const between = { gte: startOf(fromDay), lt: startOf(addDays(fromDay, days)) };
  const [appointments, events, hours] = await Promise.all([
    db.appointment.findMany({ where: { professionalId, startAt: between, status: { in: [...ACTIVE, "COMPLETED"] } }, include: { patient: true, service: true, workplace: true }, orderBy: { startAt: "asc" } }),
    db.calendarEvent.findMany({ where: { professionalId, startAt: between }, orderBy: { startAt: "asc" } }),
    db.workingHours.findMany({ where: { professionalId }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] }),
  ]);
  return { pro, appointments, events, hours };
}

export async function pendingRequests(professionalId: string) {
  await expireRequests();
  return db.appointment.findMany({ where: { professionalId, status: "REQUESTED" }, include: { patient: true, service: true }, orderBy: { startAt: "asc" } });
}

export function upcoming(professionalId: string, take = 5, now = new Date()) {
  return db.appointment.findMany({
    where: { professionalId, status: { in: ["UNCONFIRMED", "CONFIRMED"] }, endAt: { gt: now } },
    include: { patient: true }, orderBy: { startAt: "asc" }, take,
  });
}

// ───── Eventos personales ─────

export async function createEvent(professionalId: string, input: { title: string; day: string; min: number; durationMin: number }) {
  const title = input.title.trim();
  if (!title || title.length > 80) throw new UserError("Ponle un título de hasta 80 caracteres.");
  const { when } = await details(professionalId, input);
  await db.$transaction(async (tx) => {
    const event = await tx.calendarEvent.create({ data: { professionalId, title, ...when } });
    await takeSlots(tx, professionalId, when, { eventId: event.id });
  });
}

export async function deleteEvent(professionalId: string, id: string) {
  await db.calendarEvent.deleteMany({ where: { id, professionalId } });
}

// ───── Horario, servicios y reserva ─────

export const listHours = (professionalId: string) => db.workingHours.findMany({ where: { professionalId }, orderBy: [{ weekday: "asc" }, { startMin: "asc" }] });

export async function addHours(professionalId: string, weekdays: number[], startMin: number, endMin: number, workplaceId?: string | null) {
  if (workplaceId && !(await db.workplace.findFirst({ where: { id: workplaceId, professionalId, archivedAt: null } }))) throw new NotFound();
  if (!weekdays.length || weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) throw new UserError("Marca al menos un día.");
  if (endMin <= startMin) throw new UserError("La hora de fin debe ser posterior a la de inicio.");
  if (startMin % STEP || endMin % STEP) throw new UserError("Las horas van de 5 en 5 minutos.");
  const current = await listHours(professionalId);
  if (current.some((h) => weekdays.includes(h.weekday) && startMin < h.endMin && endMin > h.startMin)) throw new UserError("Se solapa con una franja que ya existe.");
  await db.$transaction(weekdays.map((weekday) => db.workingHours.create({ data: { professionalId, weekday, startMin, endMin, workplaceId: workplaceId || null } })));
}

export async function removeHours(professionalId: string, id: string) {
  await db.workingHours.deleteMany({ where: { id, professionalId } });
}

export const listServices = (professionalId: string) => db.service.findMany({ where: { professionalId, archivedAt: null }, orderBy: { name: "asc" } });

export async function saveService(professionalId: string, input: { name: string; description?: string; durationMin: number; priceCents: number; isPublic: boolean }, id?: string) {
  const name = input.name.trim();
  if (!name || name.length > 80) throw new UserError("El nombre va de 1 a 80 caracteres.");
  if (!Number.isInteger(input.durationMin) || input.durationMin < STEP || input.durationMin > 480 || input.durationMin % STEP) throw new UserError("La duración va de 5 a 480 minutos, de 5 en 5.");
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0) throw new UserError("El precio no puede ser negativo.");
  const data = { ...input, name, description: input.description?.trim() || null };
  if (!id) return db.service.create({ data: { ...data, professionalId } });
  // Las citas ya dadas conservan su hora y duración.
  const done = await db.service.updateMany({ where: { id, professionalId, archivedAt: null }, data });
  if (!done.count) throw new NotFound();
}

export async function archiveService(professionalId: string, id: string) {
  await db.service.updateMany({ where: { id, professionalId }, data: { archivedAt: new Date() } });
}

export async function saveBooking(professionalId: string, enabled: boolean, requestTtlHours: number) {
  if (!Number.isInteger(requestTtlHours) || requestTtlHours < 1 || requestTtlHours > 336) throw new UserError("El plazo va de 1 a 336 horas.");
  await db.professional.update({ where: { id: professionalId }, data: { bookingEnabled: enabled, requestTtlHours } });
}

// ───── Centros de trabajo ─────

export const listWorkplaces = (professionalId: string) => db.workplace.findMany({ where: { professionalId, archivedAt: null }, orderBy: { name: "asc" } });

export async function saveWorkplace(professionalId: string, name: string, address?: string) {
  const clean = name.trim();
  if (!clean || clean.length > 80) throw new UserError("El nombre va de 1 a 80 caracteres.");
  return db.workplace.create({ data: { professionalId, name: clean, address: address?.trim().slice(0, 200) || null } });
}

export async function archiveWorkplace(professionalId: string, id: string) {
  const done = await db.workplace.updateMany({ where: { id, professionalId }, data: { archivedAt: new Date() } });
  if (!done.count) throw new NotFound();
  await db.workingHours.updateMany({ where: { workplaceId: id, professionalId }, data: { workplaceId: null } });
}

// El centro de una cita es el de la franja de trabajo en la que empieza.
export async function assignWorkplaces(professionalId: string) {
  const pro = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const hours = await db.workingHours.findMany({ where: { professionalId, workplaceId: { not: null } } });
  if (!hours.length) return;
  const pending = await db.appointment.findMany({ where: { professionalId, workplaceId: null, startAt: { gt: new Date() } } });
  for (const a of pending) {
    const { day, min } = zonedParts(a.startAt, pro.timezone);
    const weekday = ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
    const match = hours.find((h) => h.weekday === weekday && min >= h.startMin && min < h.endMin);
    if (match) await db.appointment.update({ where: { id: a.id }, data: { workplaceId: match.workplaceId } });
  }
}
