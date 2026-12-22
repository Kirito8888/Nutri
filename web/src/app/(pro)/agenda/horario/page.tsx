import Link from "next/link";
import { headers } from "next/headers";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Checkbox, Input, Textarea } from "@/components/ui/field";
import { Alert, Badge, Card } from "@/components/ui/surface";
import { formatTime } from "@/lib/dates";
import { listHours, listServices } from "@/server/agenda";
import { requireProfessional } from "@/server/session";
import { dropHours, dropService, newHours, newService, saveBookingSettings } from "../../agenda-actions";

export const metadata = { title: "Horario y reservas · Nutri" };

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export default async function HoursPage() {
  const pro = await requireProfessional();
  const [hours, services, head] = await Promise.all([listHours(pro.id), listServices(pro.id), headers()]);
  const url = `${head.get("x-forwarded-proto") ?? "http"}://${head.get("host")}/reservar/${pro.slug}`;
  const ready = hours.length > 0 && services.some((s) => s.isPublic);
  return (
    <>
      <p><Link href="/agenda" className="text-accent underline">Agenda</Link></p>
      <h1 className="text-xl">Horario y reservas</h1>
      <Card title="Reserva en línea">
        {pro.bookingEnabled && !ready && <Alert tone="warning">Para ofrecer huecos hace falta al menos una franja y un servicio visible.</Alert>}
        {pro.bookingEnabled && <p className="my-2">Tu enlace: <a href={url} className="break-all text-accent underline">{url}</a></p>}
        <ActionForm action={saveBookingSettings} submit="Guardar">
          <div key={`${pro.bookingEnabled}-${pro.requestTtlHours}`} className="flex flex-col gap-4">
          <Checkbox label="Aceptar solicitudes de cita desde el enlace" name="enabled" defaultChecked={pro.bookingEnabled} />
          <Input label="Una solicitud sin responder caduca en" name="ttl" type="number" min={1} max={336} unit="horas" defaultValue={pro.requestTtlHours} required />
          </div>
        </ActionForm>
      </Card>
      <Card title="Horario de trabajo">
        <p className="mb-2 text-text-muted">Zona horaria: {pro.timezone}</p>
        <ul className="mb-4 divide-y divide-border">
          {DAYS.map((name, i) => {
            const mine = hours.filter((h) => h.weekday === i + 1);
            return (
              <li key={name} className="flex flex-wrap items-center gap-3 py-1">
                <span className="w-24 font-semibold">{name}</span>
                {!mine.length && <span className="text-text-muted">Cerrado</span>}
                {mine.map((h) => (
                  <span key={h.id} className="flex items-center gap-1 tabular-nums">
                    {formatTime(h.startMin)}–{formatTime(h.endMin)}
                    <ConfirmDelete label={`Quitar la franja del ${name.toLowerCase()} de ${formatTime(h.startMin)}`} action={dropHours.bind(null, h.id)} />
                  </span>
                ))}
              </li>
            );
          })}
        </ul>
        <ActionForm action={newHours} submit="Añadir franja" variant="secondary">
          <fieldset className="flex flex-wrap gap-x-4">
            <legend className="mb-1 font-semibold">Días</legend>
            {DAYS.map((name, i) => <Checkbox key={name} label={name} name="weekday" value={i + 1} />)}
          </fieldset>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Desde" name="from" type="time" step={300} required />
            <Input label="Hasta" name="to" type="time" step={300} required />
          </div>
        </ActionForm>
      </Card>
      <Card title="Servicios">
        {!services.length && <p className="text-text-muted">Aún no hay servicios.</p>}
        <ul className="mb-4 divide-y divide-border">
          {services.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{s.name} {!s.isPublic && <Badge>Solo interno</Badge>}</p>
                <p className="text-text-muted">{s.durationMin} min · {s.priceCents ? euros.format(s.priceCents / 100) : "sin precio"}{s.description && ` · ${s.description}`}</p>
              </div>
              <ConfirmDelete label={`Retirar el servicio ${s.name}`} action={dropService.bind(null, s.id)} />
            </li>
          ))}
        </ul>
        <ActionForm action={newService} submit="Añadir servicio" variant="secondary">
          <Input label="Nombre del servicio" name="name" maxLength={80} required />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Duración" name="duration" type="number" min={5} max={480} step={5} unit="min" defaultValue={45} required />
            <Input label="Precio (opcional)" name="price" inputMode="decimal" unit="€" />
          </div>
          <Textarea label="Descripción (opcional)" name="description" rows={2} maxLength={300} />
          <Checkbox label="Se puede reservar en línea" name="isPublic" defaultChecked />
        </ActionForm>
      </Card>
    </>
  );
}
