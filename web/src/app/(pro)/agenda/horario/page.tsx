import Link from "next/link";
import { headers } from "next/headers";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Badge, Card } from "@/components/ui/surface";
import { formatTime } from "@/lib/dates";
import { listHours, listServices, listWorkplaces } from "@/server/agenda";
import { dropWorkplace, editService, newWorkplace } from "../../extra-actions";
import { requireProfessional } from "@/server/session";
import { dropHours, dropService, newHours, newService, saveBookingSettings } from "../../agenda-actions";

export const metadata = { title: "Horario y reservas · Racio" };

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export default async function HoursPage() {
  const pro = await requireProfessional();
  const [hours, services, head, places] = await Promise.all([listHours(pro.id), listServices(pro.id), headers(), listWorkplaces(pro.id)]);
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
                    {formatTime(h.startMin)}–{formatTime(h.endMin)}{h.workplaceId && <Badge>{places.find((w) => w.id === h.workplaceId)?.name}</Badge>}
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
          {places.length > 0 && <Select label="Centro" name="workplaceId" defaultValue=""><option value="">Sin indicar</option>{places.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>}
          <div className="grid grid-cols-2 gap-4">
            <Input label="Desde" name="from" type="time" step={300} required />
            <Input label="Hasta" name="to" type="time" step={300} required />
          </div>
        </ActionForm>
      </Card>
      <Card title="Centros de trabajo">
        <ul className="mb-3 divide-y divide-border">
          {places.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 break-words">{w.name}{w.address && ` · ${w.address}`}</span>
              <ConfirmDelete label={`Retirar el centro ${w.name}`} action={dropWorkplace.bind(null, w.id)} />
            </li>
          ))}
        </ul>
        <ActionForm action={newWorkplace} submit="Añadir centro" variant="secondary">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nombre del centro" name="name" maxLength={80} required />
            <Input label="Dirección" name="address" maxLength={200} />
          </div>
        </ActionForm>
      </Card>
      <Card title="Llevar las citas a otro calendario">
        <p className="mb-2 text-text-muted">Descarga las citas y ábrelas en Google Calendar, Outlook o el móvil. No se sincroniza solo.</p>
        <a href="/api/agenda" download className="font-semibold text-accent">Descargar citas (.ics)</a>
      </Card>
      <Card title="Servicios">
        {!services.length && <p className="text-text-muted">Aún no hay servicios.</p>}
        <ul className="mb-4 divide-y divide-border">
          {services.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{s.name} {!s.isPublic && <Badge>Solo interno</Badge>}</p>
                <p className="text-text-muted">{s.durationMin} min · {s.priceCents ? euros.format(s.priceCents / 100) : "sin precio"}{s.description && ` · ${s.description}`}</p>
              </div>
              <ConfirmDelete label={`Retirar el servicio ${s.name}`} action={dropService.bind(null, s.id)} />
              <details className="w-full">
                <summary className="text-accent">Editar<span className="sr-only"> {s.name}</span></summary>
                <ActionForm action={editService.bind(null, s.id)} submit="Guardar servicio" variant="secondary" size="sm">
                  <Input label="Nombre del servicio" name="name" maxLength={80} required defaultValue={s.name} />
                  <div className="grid grid-cols-2 gap-4">
                    <Input label="Duración" name="duration" type="number" min={5} max={480} step={5} unit="min" defaultValue={s.durationMin} required />
                    <Input label="Precio (opcional)" name="price" inputMode="decimal" unit="€" defaultValue={s.priceCents ? String(s.priceCents / 100).replace(".", ",") : ""} />
                  </div>
                  <Textarea label="Descripción (opcional)" name="description" rows={2} maxLength={300} defaultValue={s.description ?? ""} />
                  <Checkbox label="Se puede reservar en línea" name="isPublic" defaultChecked={s.isPublic} />
                </ActionForm>
              </details>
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
