import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { ConfirmDelete } from "@/components/confirm-button";
import { cn } from "@/components/ui/cn";
import { Badge, Card } from "@/components/ui/surface";
import { addDays, formatDay, formatTime, today, zonedParts, isDay } from "@/lib/dates";
import { assignWorkplaces, calendar, pendingRequests, STATUS_LABEL } from "@/server/agenda";
import { requireProfessional } from "@/server/session";
import { dropEvent } from "../agenda-actions";

export const metadata = { title: "Agenda · Racio" };

const VIEWS = { dia: "Día", semana: "Semana", mes: "Mes" } as const;
const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const noon = (day: string) => new Date(`${day}T12:00:00Z`);
const weekdayOf = (day: string) => ((noon(day).getUTCDay() + 6) % 7) + 1;
const shortDay = (day: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(noon(day));
const monthName = (day: string) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", month: "long", year: "numeric" }).format(noon(day));

// Rejilla de 7:00 a 22:00: cada bloque se coloca en proporción.
const FIRST = 7 * 60, LAST = 22 * 60;
const box = (from: number, to: number) => {
  const a = Math.min(Math.max(from, FIRST), LAST), b = Math.min(Math.max(to, a + 30), LAST);
  return { top: `${6 + ((a - FIRST) / (LAST - FIRST)) * 94}%`, height: `${((b - a) / (LAST - FIRST)) * 94}%` };
};

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ vista?: string; dia?: string }> }) {
  const pro = await requireProfessional();
  const query = await searchParams;
  const view = (query.vista && query.vista in VIEWS ? query.vista : "semana") as keyof typeof VIEWS;
  const now = today(pro.timezone);
  const day = isDay(query.dia) ? query.dia : now;

  const month = day.slice(0, 7);
  const first = view === "dia" ? day : view === "semana" ? addDays(day, 1 - weekdayOf(day)) : addDays(`${month}-01`, 1 - weekdayOf(`${month}-01`));
  const count = view === "dia" ? 1 : view === "semana" ? 7 : 42;
  await assignWorkplaces(pro.id);
  const [{ appointments, events, hours }, requests] = await Promise.all([calendar(pro.id, first, count), pendingRequests(pro.id)]);
  const days = Array.from({ length: count }, (_, i) => addDays(first, i));

  const entries = (on: string) =>
    [
      ...appointments.filter((a) => zonedParts(a.startAt, pro.timezone).day === on).map((a) => ({ kind: "visit" as const, at: a.startAt, end: a.endAt, a })),
      ...events.filter((e) => zonedParts(e.startAt, pro.timezone).day === on).map((e) => ({ kind: "event" as const, at: e.startAt, end: e.endAt, e })),
    ].sort((x, y) => x.at.getTime() - y.at.getTime());
  const clock = (d: Date) => formatTime(zonedParts(d, pro.timezone).min);

  const move = (by: -1 | 1) =>
    view === "mes" ? addDays(by === 1 ? addDays(`${month}-28`, 4) : `${month}-01`, by === 1 ? 0 : -1).slice(0, 7) + "-01" : addDays(day, by * count);
  const link = (vista: string, dia: string) => `/agenda?vista=${vista}&dia=${dia}`;
  const title = view === "dia" ? formatDay(day) : view === "mes" ? monthName(day) : `${formatDay(first)} – ${formatDay(addDays(first, 6))}`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl">Agenda</h1>
        <div className="flex flex-wrap gap-4 font-semibold text-accent">
          <Link href={`/agenda/nueva${view === "dia" ? `?dia=${day}` : ""}`}>Nueva cita o evento</Link>
          <Link href="/agenda/horario">Horario y reservas</Link>
        </div>
      </div>

      {requests.length > 0 && (
        <Card title={`Solicitudes pendientes (${requests.length})`}>
          <ul className="divide-y divide-border">
            {requests.map((a) => (
              <li key={a.id}>
                <Link href={`/agenda/${a.id}`} className="block py-2 hover:text-accent">
                  <span className="font-semibold break-words">{a.patient.name}</span>
                  <span className="block text-text-muted">{shortDay(zonedParts(a.startAt, pro.timezone).day)}, {clock(a.startAt)}{a.service && ` · ${a.service.name}`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Vista" className="flex gap-2">
          {Object.entries(VIEWS).map(([key, label]) => (
            <Link key={key} href={link(key, day)} aria-current={key === view ? "page" : undefined}
              className={cn("flex h-10 items-center rounded-pill border px-4 font-semibold", key === view ? "border-accent bg-accent-soft text-accent" : "border-border-input bg-surface")}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href={link(view, move(-1))} aria-label="Anterior" className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronLeft aria-hidden className="size-5" /></Link>
          <Link href={link(view, now)} className="font-semibold text-accent">Hoy</Link>
          <Link href={link(view, move(1))} aria-label="Siguiente" className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronRight aria-hidden className="size-5" /></Link>
        </div>
      </div>
      <h2 className="text-lg first-letter:uppercase">{title}</h2>

      {view === "semana" && (
        <div className="hidden overflow-x-auto md:block" aria-hidden>
          <div className="grid min-w-full grid-cols-7 gap-1">
            {days.map((d) => (
              <div key={d} className="relative h-96 rounded-md border border-border bg-surface-muted">
                <span className="block text-center text-xs font-semibold">{Number(d.slice(8))}</span>
                {hours.filter((h) => h.weekday === weekdayOf(d)).map((h) => <span key={h.id} className="absolute inset-x-0 bg-surface" style={box(h.startMin, h.endMin)} />)}
                {entries(d).map((x) => (
                  <span key={x.at.toISOString()} className="absolute inset-x-1 overflow-hidden rounded-sm bg-accent-soft px-1 text-xs text-accent" style={box(zonedParts(x.at, pro.timezone).min, zonedParts(x.end, pro.timezone).min)}>
                    {clock(x.at)} {x.kind === "visit" ? x.a.patient.name : x.e.title}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {view === "mes" ? (
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAYS.map((w) => <span key={w} aria-hidden className="text-center text-xs text-text-muted">{w}</span>)}
          {days.map((d) => {
            const list = entries(d);
            return (
              <Link key={d} href={link("dia", d)} aria-label={`${shortDay(d)}: ${list.length} en agenda`}
                className={cn("flex min-h-16 min-w-0 flex-col gap-1 rounded-md border p-1", d === now ? "border-accent" : "border-border", d.startsWith(month) ? "bg-surface" : "bg-surface-muted text-text-muted")}>
                <span className="text-xs font-semibold">{Number(d.slice(8))}</span>
                {list.slice(0, 2).map((x) => (
                  <span key={x.at.toISOString()} className="hidden truncate rounded-sm bg-accent-soft px-1 text-xs text-accent md:block">{clock(x.at)} {x.kind === "visit" ? x.a.patient.name : x.e.title}</span>
                ))}
                {list.length > 2 && <span className="hidden text-xs text-text-muted md:block">y {list.length - 2} más</span>}
                {list.length > 0 && <span className="text-xs font-semibold text-accent md:hidden">{list.length}</span>}
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {days.map((d) => {
            const list = entries(d);
            const open = hours.filter((h) => h.weekday === weekdayOf(d));
            return (
              <Card key={d} className={d === now ? "border-accent" : undefined}>
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold first-letter:uppercase">{shortDay(d)}</h3>
                  <span className={cn("rounded-sm px-2 text-xs", open.length ? "bg-surface-muted text-text-muted" : "text-text-muted")}>
                    {open.length ? `Horario ${open.map((h) => `${formatTime(h.startMin)}–${formatTime(h.endMin)}`).join(", ")}` : "Sin horario"}
                  </span>
                </div>
                {!list.length && <p className="text-text-muted">Nada en agenda.</p>}
                <ul className="divide-y divide-border">
                  {list.map((x) => (
                    <li key={x.at.toISOString()} className="flex items-center gap-3 py-2">
                      <span className="w-24 shrink-0 tabular-nums text-text-muted">{clock(x.at)}–{clock(x.end)}</span>
                      {x.kind === "visit" ? (
                        <Link href={`/agenda/${x.a.id}`} className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 hover:text-accent">
                          <span className="min-w-0 font-semibold break-words">{x.a.patient.name}{x.a.service && <span className="font-medium text-text-muted"> · {x.a.service.name}</span>}{x.a.workplace && <span className="font-medium text-text-muted"> · {x.a.workplace.name}</span>}</span>
                          <Badge tone={x.a.status === "CONFIRMED" ? "success" : x.a.status === "COMPLETED" ? undefined : "warning"}>{STATUS_LABEL[x.a.status]}</Badge>
                        </Link>
                      ) : (
                        <>
                          <span className="min-w-0 flex-1 break-words">{x.e.title}</span>
                          <ConfirmDelete label={`Borrar el evento ${x.e.title}`} action={dropEvent.bind(null, x.e.id)} />
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
