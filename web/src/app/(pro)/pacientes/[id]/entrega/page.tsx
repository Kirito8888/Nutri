import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Checkbox } from "@/components/ui/field";
import { Alert, Card } from "@/components/ui/surface";
import { ConfirmDelete } from "@/components/confirm-button";
import { formatWhen } from "@/lib/dates";
import { patientAppointments } from "@/server/booking";
import { PERMISSIONS } from "@/server/patients";
import { currentPublication, listScheduled } from "@/server/plans";
import { cancelScheduled } from "../../../plan-actions";
import { invite } from "../../../actions";
import { savePermissions, sendPlan } from "../../../manage-actions";
import { loadPatient } from "../load";
import { temporaryAccess } from "../../../practice-actions";

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [pub, scheduled, visits] = await Promise.all([currentPublication(patient.id), listScheduled(pro.id, patient.id), patientAppointments(patient.id)]);
  return (
    <>
      <Card title="Plan publicado">
        {pub ? <p>Publicado el {pub.effectiveFrom.toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "long", timeStyle: "short" })}. Los cambios posteriores no se ven hasta que vuelvas a publicar.</p>
          : <p className="text-text-muted">Todavía no has publicado ningún plan.</p>}
      </Card>
      {scheduled.length > 0 && (
        <Card title="Publicaciones programadas">
          <ul className="divide-y divide-border">
            {scheduled.map((p) => {
              const date = p.effectiveFrom.toLocaleDateString("es-ES", { timeZone: pro.timezone, dateStyle: "long" });
              return (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span>Sustituirá al plan actual el {date}</span>
                  <ConfirmDelete label={`Cancelar la publicación del ${date}`} action={cancelScheduled.bind(null, p.id)} />
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      <Card title="Próximas citas">
        {!visits.length && <p className="text-text-muted">No tiene citas pendientes.</p>}
        <ul>{visits.map((a) => <li key={a.id}><Link href={`/agenda/${a.id}`} className="text-accent underline">{formatWhen(a.startAt, pro.timezone)}</Link></li>)}</ul>
        <p className="mt-2"><Link href={`/agenda/nueva?paciente=${patient.id}`} className="font-semibold text-accent">Dar una cita</Link></p>
      </Card>
      <Card title="Qué puede hacer en la app">
        <ActionForm action={savePermissions.bind(null, patient.id)} submit="Guardar permisos">
          <fieldset key={String(patient.updatedAt.getTime())}>
            <legend className="sr-only">Permisos</legend>
            {Object.entries(PERMISSIONS).map(([key, label]) => <Checkbox key={key} label={label} name="allow" value={key} defaultChecked={patient[key as keyof typeof PERMISSIONS]} />)}
          </fieldset>
        </ActionForm>
      </Card>
      <Card title="Avisarle del plan">
        <ActionForm action={sendPlan.bind(null, patient.id)} submit="Enviar el plan por correo" variant="secondary">
          <p className="text-text-muted">Recibe un enlace a su plan. En esta versión local queda en la bandeja de pruebas.</p>
        </ActionForm>
      </Card>
      <Card title="Acceso del paciente">
        {patient.userId ? <Alert tone="success">Ya tiene su acceso creado.</Alert>
          : (
            <div className="flex flex-col gap-3">
              <ActionForm action={invite.bind(null, patient.id)} submit="Crear invitación" />
              <ActionForm action={temporaryAccess.bind(null, patient.id)} submit="Crear acceso con contraseña temporal" variant="secondary" />
            </div>
          )}
      </Card>
    </>
  );
}
