import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Badge, Card } from "@/components/ui/surface";
import { formatTime, formatWhen, zonedParts } from "@/lib/dates";
import { ACTIVE, expireRequests, getAppointment, listServices, STATUS_LABEL } from "@/server/agenda";
import { NotFound } from "@/server/errors";
import { requireProfessional } from "@/server/session";
import { cancelVisit, changeStatus, openConsultation, saveAppointment } from "../../agenda-actions";
import { VisitFields } from "../fields";

export const metadata = { title: "Cita · Racio" };

export default async function VisitPage({ params }: { params: Promise<{ id: string }> }) {
  const pro = await requireProfessional();
  await expireRequests();
  const a = await getAppointment(pro.id, (await params).id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  const services = await listServices(pro.id);
  const start = zonedParts(a.startAt, pro.timezone);
  const active = ACTIVE.includes(a.status);
  const started = a.startAt <= new Date();
  const status = (what: "accept" | "reject" | "confirm" | "done", label: string, variant?: "secondary") => (
    <ActionForm action={changeStatus.bind(null, a.id, what)} submit={label} variant={variant} />
  );
  return (
    <>
      <p><Link href={`/agenda?dia=${start.day}`} className="text-accent underline">Agenda</Link></p>
      <h1 className="text-xl break-words">{a.patient.name}</h1>
      <Card title="Cita" action={<Badge tone={a.status === "CONFIRMED" ? "success" : active ? "warning" : undefined}>{STATUS_LABEL[a.status]}</Badge>}>
        <p className="first-letter:uppercase">{formatWhen(a.startAt, pro.timezone)}</p>
        <p className="text-text-muted">{Math.round((a.endAt.getTime() - a.startAt.getTime()) / 6e4)} min{a.service && ` · ${a.service.name}`}</p>
        {a.status === "REQUESTED" && a.expiresAt && <p className="text-warning">Caduca el {formatWhen(a.expiresAt, pro.timezone)}.</p>}
        {a.notes && <p className="mt-2 break-words whitespace-pre-wrap">{a.notes}</p>}
        {a.videoUrl && <p><a href={a.videoUrl} target="_blank" rel="noreferrer" className="break-all text-accent underline">{a.videoUrl}</a></p>}
        <p className="mt-2"><Link href={`/pacientes/${a.patientId}/informacion`} className="font-semibold text-accent">Abrir su ficha</Link></p>
        <div className="mt-4 flex flex-wrap items-start gap-3">
          {a.status === "REQUESTED" && <>{status("accept", "Aceptar")}{status("reject", "Rechazar", "secondary")}</>}
          {a.status === "UNCONFIRMED" && status("confirm", "Marcar como confirmada", "secondary")}
          {active && a.status !== "REQUESTED" && <ActionForm action={openConsultation.bind(null, a.id)} submit="Empezar consulta" />}
          {started && (a.status === "CONFIRMED" || a.status === "UNCONFIRMED") && status("done", "Marcar como realizada", "secondary")}
          {active && a.status !== "REQUESTED" && <ConfirmDelete label="Cancelar la cita" text="Cancelar la cita" confirm="Sí, cancelarla" action={cancelVisit.bind(null, a.id)} />}
        </div>
      </Card>
      {active && (
        <Card title="Cambiar la cita">
          <ActionForm action={saveAppointment.bind(null, a.id)} submit="Guardar cambios">
            <div key={a.startAt.toISOString()} className="flex flex-col gap-4">
            <VisitFields services={services} values={{
              day: start.day, time: formatTime(start.min), duration: (a.endAt.getTime() - a.startAt.getTime()) / 6e4,
              serviceId: a.serviceId, notes: a.notes, videoUrl: a.videoUrl,
            }} />
            </div>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
