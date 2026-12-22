import { today, formatDay } from "@/lib/dates";
import { ageOn } from "@/lib/nutrition/equations";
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
      <ProfileTabs id={patient.id} />
      {children}
    </>
  );
}
