import Link from "next/link";
import { notFound } from "next/navigation";
import { Thread } from "@/components/chat";
import { MarkRead } from "@/components/mark-read";
import { Alert } from "@/components/ui/surface";
import { NotFound } from "@/server/errors";
import { thread } from "@/server/messages";
import { requireProfessional } from "@/server/session";
import { readFromPatient, sendToPatient } from "../../follow-actions";

export const metadata = { title: "Conversación · Racio" };

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const pro = await requireProfessional();
  const { id } = await params;
  const { patient, messages } = await thread({ role: "professional", professionalId: pro.id, userId: pro.userId, patientId: id }).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  return (
    <>
      <p><Link href="/mensajes" className="text-accent underline">Mensajes</Link></p>
      <h1 className="text-xl break-words">{patient.name}</h1>
      <p><Link href={`/pacientes/${patient.id}/seguimiento`} className="font-semibold text-accent">Ver su seguimiento</Link></p>
      {!patient.userId && <Alert tone="warning">Todavía no tiene acceso a la app: no podrá leerlo hasta que acepte la invitación.</Alert>}
      {!patient.canMessage && <Alert tone="warning">Los mensajes están desactivados para este paciente.</Alert>}
      <MarkRead action={readFromPatient.bind(null, patient.id)} />
      <Thread messages={messages} me={pro.userId} other={patient.name} action={sendToPatient.bind(null, patient.id)} />
    </>
  );
}
