import { ActionForm } from "@/components/action-form";
import { Alert, Card } from "@/components/ui/surface";
import { currentPublication } from "@/server/plans";
import { invite } from "../../../actions";
import { loadPatient } from "../load";

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const { patient } = await loadPatient(params);
  const pub = await currentPublication(patient.id);
  return (
    <>
      <Card title="Plan publicado">
        {pub ? <p>Publicado el {pub.effectiveFrom.toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "long", timeStyle: "short" })}. Los cambios posteriores no se ven hasta que vuelvas a publicar.</p>
          : <p className="text-text-muted">Todavía no has publicado ningún plan.</p>}
      </Card>
      <Card title="Acceso del paciente">
        {patient.userId ? <Alert tone="success">Ya tiene su acceso creado.</Alert>
          : <ActionForm action={invite.bind(null, patient.id)} submit="Crear invitación" />}
      </Card>
    </>
  );
}
