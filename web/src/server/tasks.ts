import { formatWhen } from "@/lib/dates";
import { expireRequests } from "./agenda";
import { db } from "./db";
import { mail } from "./notify";
import { flushOutbox } from "./smtp";

// Avisa de las citas de las próximas 24 horas, una sola vez por hora de cita.
export async function sendReminders(now = new Date()) {
  const due = await db.appointment.findMany({
    where: { status: { in: ["UNCONFIRMED", "CONFIRMED"] }, reminderSentAt: null, startAt: { gt: now, lte: new Date(now.getTime() + 864e5) } },
    include: { patient: true, professional: true },
  });
  let sent = 0;
  for (const a of due) {
    if (a.patient.archivedAt) continue;
    if (await mail(`reminder:${a.id}:${a.startAt.toISOString()}`, a.patient.email, "Recordatorio de cita",
      `Te esperamos el ${formatWhen(a.startAt, a.professional.timezone)} con ${a.professional.name}.`)) sent++;
    await db.appointment.update({ where: { id: a.id }, data: { reminderSentAt: now } });
  }
  return sent;
}

export async function cleanUp(now = new Date()) {
  const [sessions, tokens] = await db.$transaction([
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    db.accessToken.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  return sessions.count + tokens.count;
}

export async function runTasks(now = new Date()) {
  const done = { expired: await expireRequests(now), reminders: await sendReminders(now), cleaned: await cleanUp(now) };
  await flushOutbox();
  return done;
}
