// Las citas como calendario .ics, para importarlo en Google Calendar, Outlook o el móvil.
import { db } from "./db";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const escape = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");

export async function calendarFile(professionalId: string, now = new Date()) {
  const visits = await db.appointment.findMany({
    where: { professionalId, status: { in: ["UNCONFIRMED", "CONFIRMED"] }, endAt: { gt: new Date(now.getTime() - 30 * 864e5) } },
    include: { patient: true, service: true, workplace: true },
    orderBy: { startAt: "asc" },
  });
  const events = visits.flatMap((v) => [
    "BEGIN:VEVENT", `UID:${v.id}@racio`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(v.startAt)}`, `DTEND:${stamp(v.endAt)}`,
    `SUMMARY:${escape(`${v.patient.name}${v.service ? ` · ${v.service.name}` : ""}`)}`,
    ...(v.workplace ? [`LOCATION:${escape([v.workplace.name, v.workplace.address].filter(Boolean).join(", "))}`] : []),
    "END:VEVENT",
  ]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Racio//Agenda//ES", ...events, "END:VCALENDAR", ""].join("\r\n");
}
