// Lo que se puede hacer sin sesión de nutricionista: la reserva pública y la respuesta del paciente.
import { addDays, formatWhen, today, zonedToUtc } from "@/lib/dates";
import { normalize } from "@/lib/text";
import { expireRequests, range, slotsOf, takeSlots } from "./agenda";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { allow } from "./limit";
import { mail } from "./notify";

export const HORIZON_DAYS = 60;
const NOTICE_MS = 60 * 6e4; // no se ofrecen huecos a menos de una hora

export async function bookingPage(slug: string) {
  const pro = await db.professional.findUnique({
    where: { slug },
    include: {
      workingHours: { orderBy: { startMin: "asc" } },
      services: { where: { isPublic: true, archivedAt: null }, orderBy: { name: "asc" } },
    },
  });
  if (!pro?.bookingEnabled) throw new NotFound();
  return pro;
}

// Huecos libres por día, desde mañana o desde hoy con una hora de margen.
export async function freeSlots(slug: string, serviceId: string, now = new Date()) {
  await expireRequests(now);
  const pro = await bookingPage(slug);
  const service = pro.services.find((s) => s.id === serviceId);
  if (!service) throw new NotFound();
  const first = today(pro.timezone, now);
  const taken = new Set(
    (await db.appointmentSlot.findMany({ where: { professionalId: pro.id, slotAt: { gte: new Date(now.getTime() - 864e5), lt: new Date(now.getTime() + (HORIZON_DAYS + 2) * 864e5) } } }))
      .map((s) => s.slotAt.getTime()),
  );
  const days: { day: string; slots: { min: number; startAt: Date }[] }[] = [];
  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(first, i);
    const weekday = ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
    const slots = pro.workingHours.filter((h) => h.weekday === weekday).flatMap((h) => {
      const found: { min: number; startAt: Date }[] = [];
      for (let min = h.startMin; min + service.durationMin <= h.endMin; min += service.durationMin) {
        const startAt = zonedToUtc(day, min, pro.timezone);
        if (!startAt || startAt.getTime() < now.getTime() + NOTICE_MS) continue;
        if (slotsOf(range(startAt, service.durationMin)).some((s) => taken.has(s.getTime()))) continue;
        found.push({ min, startAt });
      }
      return found;
    });
    if (slots.length) days.push({ day, slots });
  }
  return { pro, service, days };
}

export type BookingInput = { serviceId: string; startAt: string; name: string; email: string; phone?: string; sex: "FEMALE" | "MALE"; birthDate: string; reason?: string };

export async function requestBooking(slug: string, input: BookingInput, now = new Date()) {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  // Frena el acaparamiento de huecos sin decir si el correo ya es de un paciente.
  if (!allow(`book:${slug}`, 30, 36e5) || !allow(`book:${slug}:${email}`, 5, 36e5)) throw new UserError("Demasiados intentos. Prueba dentro de un rato.");
  const { pro, service, days } = await freeSlots(slug, input.serviceId, now);
  const slot = days.flatMap((d) => d.slots).find((s) => s.startAt.toISOString() === input.startAt);
  if (!slot) throw new UserError("Esa hora ya no está libre. Elige otra.");
  const pending = await db.appointment.count({ where: { professionalId: pro.id, status: "REQUESTED", patient: { email } } });
  if (pending >= 2) throw new UserError("No podemos registrar más solicitudes con este correo por ahora.");

  const when = range(slot.startAt, service.durationMin);
  const expiresAt = new Date(Math.min(now.getTime() + pro.requestTtlHours * 36e5, when.startAt.getTime()));
  const notes = [`Solicitud web de ${name}`, input.phone?.trim() && `Teléfono: ${input.phone.trim()}`, input.reason?.trim()].filter(Boolean).join("\n");
  const row = await db.$transaction(async (tx) => {
    // Si el correo ya es de un paciente, la cita va a su ficha sin cambiar sus datos.
    const patient = (await tx.patient.findFirst({ where: { professionalId: pro.id, email, archivedAt: null } }))
      ?? (await tx.patient.create({ data: { professionalId: pro.id, name, searchName: normalize(name), sex: input.sex, birthDate: input.birthDate, email, phone: input.phone?.trim() || null } }));
    const a = await tx.appointment.create({ data: { professionalId: pro.id, patientId: patient.id, serviceId: service.id, status: "REQUESTED", requestedAt: now, expiresAt, notes, ...when } });
    await takeSlots(tx, pro.id, when, { appointmentId: a.id });
    return a;
  });
  const whenText = formatWhen(row.startAt, pro.timezone);
  await mail(`requested:${row.id}`, email, "Hemos recibido tu solicitud",
    `Has pedido cita con ${pro.name} el ${whenText} (${service.name}). Recibirás otro correo cuando la confirme.`);
  const owner = await db.user.findUnique({ where: { id: pro.userId } });
  await mail(`requested-pro:${row.id}`, owner?.email, "Nueva solicitud de cita", `${name} pide cita el ${whenText} (${service.name}). Respóndela en tu agenda.`);
  return row;
}

// ───── Paciente con sesión ─────

export async function patientAppointments(patientId: string, now = new Date()) {
  await expireRequests(now);
  return db.appointment.findMany({
    where: { patientId, status: { in: ["REQUESTED", "UNCONFIRMED", "CONFIRMED"] }, endAt: { gt: now } },
    include: { service: true, professional: true }, orderBy: { startAt: "asc" }, take: 5,
  });
}

export async function answerAppointment(patientId: string, id: string, coming: boolean, now = new Date()) {
  const a = await db.appointment.findFirst({ where: { id, patientId }, include: { patient: true, professional: { include: { user: true } } } });
  if (!a) throw new NotFound();
  if (!a.patient.canConfirmVisits) throw new UserError("Habla con tu nutricionista para cambiar la cita.");
  if (a.startAt <= now) throw new UserError("La cita ya ha empezado.");
  const [changed] = await db.$transaction([
    db.appointment.updateMany({ where: { id, status: { in: coming ? ["UNCONFIRMED"] : ["UNCONFIRMED", "CONFIRMED"] } }, data: { status: coming ? "CONFIRMED" : "CANCELLED" } }),
    db.appointmentSlot.deleteMany({ where: { appointmentId: id, appointment: { status: "CANCELLED" } } }),
  ]);
  if (!changed.count) throw new UserError("La cita ya no admite esa respuesta.");
  await mail(`answer:${id}:${coming}:${a.startAt.toISOString()}`, a.professional.user.email, coming ? "Cita confirmada por el paciente" : "El paciente no puede asistir",
    `${a.patient.name} ${coming ? "ha confirmado" : "ha anulado"} la cita del ${formatWhen(a.startAt, a.professional.timezone)}.`);
}
