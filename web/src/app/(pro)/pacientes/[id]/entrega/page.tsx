import { ActionForm } from "@/components/action-form";
import { Alert, Card } from "@/components/ui/surface";
import { ConfirmDelete } from "@/components/confirm-button";
import { currentPublication, listScheduled } from "@/server/plans";
import { cancelScheduled } from "../../../plan-actions";
import { invite } from "../../../actions";
import { loadPatient } from "../load";

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [pub, scheduled] = await Promise.all([currentPublication(patient.id), listScheduled(pro.id, patient.id)]);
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
      <Card title="Acceso del paciente">
        {patient.userId ? <Alert tone="success">Ya tiene su acceso creado.</Alert>
          : <ActionForm action={invite.bind(null, patient.id)} submit="Crear invitación" />}
      </Card>
    </>
  );
}
