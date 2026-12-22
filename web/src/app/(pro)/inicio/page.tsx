import Link from "next/link";
import { Card } from "@/components/ui/surface";
import { formatDay, formatWhen } from "@/lib/dates";
import { pendingRequests, upcoming } from "@/server/agenda";
import { homeSummary } from "@/server/home";
import { inbox } from "@/server/messages";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Inicio · Racio" };

const MEAL = { AS_PLANNED: "según el plan", SKIPPED: "omitida", EDITED: "con cambios", PHOTO_ONLY: "solo foto" };
const link = "block py-2 hover:text-accent";

export default async function HomePage() {
  const pro = await requireProfessional();
  const [{ meals, forms, open }, requests, next, chats] = await Promise.all([homeSummary(pro.id), pendingRequests(pro.id), upcoming(pro.id), inbox(pro.id)]);
  const unread = chats.filter((c) => c.unread);
  return (
    <>
      <h1 className="text-xl">Inicio</h1>
      {unread.length > 0 && (
        <Card title="Mensajes sin leer">
          <ul className="divide-y divide-border">
            {unread.map((c) => <li key={c.id}><Link className={link} href={`/mensajes/${c.id}`}>{c.name}<span className="block text-text-muted">{c.unread} {c.unread === 1 ? "mensaje" : "mensajes"}</span></Link></li>)}
          </ul>
        </Card>
      )}
      {requests.length > 0 && (
        <Card title="Solicitudes de cita">
          <ul className="divide-y divide-border">
            {requests.map((a) => <li key={a.id}><Link className={link} href={`/agenda/${a.id}`}>{a.patient.name}<span className="block text-text-muted">{formatWhen(a.startAt, pro.timezone)}</span></Link></li>)}
          </ul>
        </Card>
      )}
      <Card title="Próximas citas">
        {next.length ? (
          <ul className="divide-y divide-border">
            {next.map((a) => <li key={a.id}><Link className={link} href={`/agenda/${a.id}`}>{a.patient.name}<span className="block text-text-muted">{formatWhen(a.startAt, pro.timezone)}</span></Link></li>)}
          </ul>
        ) : <p className="text-text-muted">No hay citas por delante. <Link href="/agenda/nueva" className="text-accent underline">Da una cita</Link>.</p>}
      </Card>
      {open.length > 0 && (
        <Card title="Consultas sin cerrar">
          <ul className="divide-y divide-border">
            {open.map((c) => <li key={c.id}><Link className={link} href={`/pacientes/${c.patientId}/informacion`}>{c.patient.name}</Link></li>)}
          </ul>
        </Card>
      )}
      <Card title="Formularios recibidos">
        {forms.length ? (
          <ul className="divide-y divide-border">
            {forms.map((f) => (
              <li key={f.id}>
                <Link className={link} href={`/pacientes/${f.patientId}/informacion`}>
                  {f.patient.name}<span className="block text-text-muted">{f.completedAt!.toLocaleDateString("es-ES", { timeZone: pro.timezone, dateStyle: "long" })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-text-muted">Cuando un paciente responda al formulario previo, aparecerá aquí.</p>}
      </Card>
      <Card title="Actividad de tus pacientes">
        {meals.length ? (
          <ul className="divide-y divide-border">
            {meals.map((m) => (
              <li key={m.id}>
                <Link className={link} href={`/pacientes/${m.patientId}/seguimiento?dia=${m.eatenOn}`}>
                  {m.patient.name}<span className="block text-text-muted">{m.name}, {MEAL[m.status]} · {formatDay(m.eatenOn)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-text-muted">Todavía no hay comidas registradas.</p>}
      </Card>
    </>
  );
}
