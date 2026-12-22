import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { cn } from "@/components/ui/cn";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Alert, Card } from "@/components/ui/surface";
import { formatTime, formatWhen } from "@/lib/dates";
import { bookingPage, freeSlots } from "@/server/booking";
import { NotFound } from "@/server/errors";
import { book } from "../actions";

export const metadata = { title: "Pedir cita", robots: { index: false } };

const shortDay = (day: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${day}T12:00:00Z`));
const chip = (on: boolean) => cn("flex min-h-10 items-center justify-center rounded-md border px-3 py-1 font-semibold", on ? "border-accent bg-accent-soft text-accent" : "border-border-input bg-surface");
const gone = (e: unknown): never => {
  if (e instanceof NotFound) notFound();
  throw e;
};

export default async function BookingPage({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ servicio?: string; dia?: string; hora?: string; enviado?: string }>;
}) {
  const { slug } = await params;
  const { servicio, dia, hora, enviado } = await searchParams;
  const pro = await bookingPage(slug).catch(gone);
  const base = `/reservar/${slug}`;
  const chosen = pro.services.find((s) => s.id === servicio);
  const free = chosen ? await freeSlots(slug, chosen.id).catch(gone) : null;
  const day = free?.days.find((d) => d.day === dia) ?? free?.days[0];
  const slot = day?.slots.find((s) => s.startAt.toISOString() === hora);

  return (
    <main className="mx-auto flex max-w-mobile flex-col gap-4 p-4">
      <h1 className="text-xl break-words">Pedir cita con {pro.name}</h1>
      {pro.address && <p className="text-text-muted">{pro.address}</p>}
      {enviado ? (
        <Alert tone="success">Solicitud enviada. Te avisaremos por correo cuando esté confirmada. <Link href={base} className="underline">Volver al principio</Link></Alert>
      ) : (
        <>
          <Card title="1. Servicio">
            {!pro.services.length && <p className="text-text-muted">Ahora mismo no hay servicios que reservar.</p>}
            <ul className="flex flex-col gap-2">
              {pro.services.map((s) => (
                <li key={s.id}>
                  <Link href={`${base}?servicio=${s.id}`} aria-current={s.id === chosen?.id ? "true" : undefined} className={cn(chip(s.id === chosen?.id), "flex-col items-start text-left")}>
                    <span className="break-words">{s.name}</span>
                    <span className="font-medium text-text-muted">{s.durationMin} min{s.priceCents > 0 && ` · ${(s.priceCents / 100).toLocaleString("es-ES", { style: "currency", currency: s.currency })}`}</span>
                    {s.description && <span className="font-medium break-words text-text-muted">{s.description}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          {free && (
            <Card title="2. Día y hora">
              {!day ? <p className="text-text-muted">No quedan huecos en los próximos dos meses.</p> : (
                <>
                  <nav aria-label="Días con huecos" className="mb-4 flex gap-2 overflow-x-auto pb-2">
                    {free.days.map((d) => (
                      <Link key={d.day} href={`${base}?servicio=${chosen!.id}&dia=${d.day}`} aria-current={d.day === day.day ? "date" : undefined} className={cn(chip(d.day === day.day), "shrink-0")}>{shortDay(d.day)}</Link>
                    ))}
                  </nav>
                  <ul className="grid grid-cols-3 gap-2" aria-label="Horas libres">
                    {day.slots.map((s) => (
                      <li key={s.min}>
                        <Link href={`${base}?servicio=${chosen!.id}&dia=${day.day}&hora=${s.startAt.toISOString()}`} aria-current={s === slot ? "true" : undefined} className={chip(s === slot)}>{formatTime(s.min)}</Link>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-text-muted">Horas en la zona {pro.timezone}.</p>
                </>
              )}
            </Card>
          )}
          {hora && !slot && <Alert tone="warning">Esa hora ya no está libre. Elige otra.</Alert>}
          {slot && (
            <Card title="3. Tus datos">
              <p className="mb-3 first-letter:uppercase">{formatWhen(slot.startAt, pro.timezone)}</p>
              <ActionForm action={book.bind(null, slug)} submit="Enviar solicitud">
                <input type="hidden" name="serviceId" value={chosen!.id} />
                <input type="hidden" name="startAt" value={slot.startAt.toISOString()} />
                <Input label="Nombre y apellidos" name="name" autoComplete="name" required maxLength={120} />
                <Input label="Correo" name="email" type="email" autoComplete="email" required />
                <Input label="Teléfono (opcional)" name="phone" type="tel" autoComplete="tel" maxLength={30} />
                <Input label="Fecha de nacimiento" name="birthDate" type="date" required />
                <Select label="Sexo (para los cálculos)" name="sex" defaultValue="">
                  <option value="" disabled>Elige una opción</option>
                  <option value="FEMALE">Mujer</option>
                  <option value="MALE">Hombre</option>
                </Select>
                <Textarea label="Motivo de la consulta (opcional)" name="reason" rows={3} maxLength={500} />
                <p className="text-text-muted">Estos datos llegan solo a {pro.name}, para gestionar tu cita.</p>
              </ActionForm>
            </Card>
          )}
        </>
      )}
    </main>
  );
}
