import { Alert } from "@/components/ui/surface";
import { findForm } from "@/server/clinical";
import { AssessmentFields } from "./form";

export const metadata = { title: "Antes de tu consulta · Racio", robots: { index: false } };

export default async function AssessmentPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const form = await findForm(token);
  return (
    <main className="mx-auto flex max-w-mobile flex-col gap-4 p-4">
      <h1 className="text-xl">Antes de tu consulta</h1>
      {form ? (
        <>
          <p className="text-text-muted">{form.patientName}, cuéntanos lo que quieras. Puedes dejar preguntas en blanco y solo se envía una vez. Tus respuestas las verá tu nutricionista.</p>
          <AssessmentFields token={token} fields={form.fields} />
        </>
      ) : (
        <Alert>Este formulario ya no admite respuestas. Si acabas de enviarlo, no tienes que hacer nada más.</Alert>
      )}
    </main>
  );
}
