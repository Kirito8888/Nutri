import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/surface";
import { today, formatDay } from "@/lib/dates";
import { ageOn } from "@/lib/nutrition/equations";
import { restore } from "../../manage-actions";
import { loadPatient } from "./load";
import { ProfileTabs } from "./tabs";

export default async function PatientLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { patient } = await loadPatient(params);
  return (
    <>
      <header>
        <h1 className="text-xl break-words">{patient.name}</h1>
        <p className="text-text-muted">{ageOn(patient.birthDate, today())} años · nacimiento: {formatDay(patient.birthDate)}</p>
      </header>
      {patient.archivedAt && (
        <Alert tone="warning">
          Ficha archivada: no tiene acceso a la app.
          <form action={restore.bind(null, patient.id)} className="mt-2"><Button type="submit" size="sm" variant="secondary">Recuperar ficha</Button></form>
        </Alert>
      )}
      <ProfileTabs id={patient.id} />
      {children}
    </>
  );
}
