import { PrintControls } from "@/components/print-controls";
import { PrintFooter, PrintHeader } from "@/components/print-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { CLINICAL_SECTIONS } from "@/lib/clinical";
import { formatDay, today } from "@/lib/dates";
import { ageOn } from "@/lib/nutrition/equations";
import { getRecord, listObservations } from "@/server/clinical";
import { listConsultations } from "@/server/consultations";
import { listGoals } from "@/server/goals";
import { requireProfessional } from "@/server/session";
import { loadPatient } from "../../../(pro)/pacientes/[id]/load";

export const metadata = { title: "Ficha del paciente" };

const PARTS = [["historia", "Historia clínica"], ["observaciones", "Observaciones"], ["notas", "Notas de consulta"], ["objetivos", "Objetivos"]] as const;

export default async function PrintRecordPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  await requireProfessional();
  const { pro, patient } = await loadPatient(params);
  const query = await searchParams;
  // Las notas privadas de consulta no se incluyen si no se piden.
  const shown = (key: string) => (query.opciones ? query[key] === "on" : key !== "notas");
  const [record, observations, consultations, goals] = await Promise.all([getRecord(pro.id, patient.id), listObservations(pro.id, patient.id), listConsultations(pro.id, patient.id), listGoals(pro.id, patient.id)]);
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="flex flex-col gap-3 print:hidden">
        <PrintControls />
        <form className="flex flex-wrap items-center gap-4">
          <input type="hidden" name="opciones" value="1" />
          {PARTS.map(([key, label]) => <Checkbox key={key} label={label} name={key} defaultChecked={shown(key)} />)}
          <Button type="submit" variant="secondary" size="sm">Actualizar vista</Button>
        </form>
      </div>
      <PrintHeader professionalId={pro.id} title={patient.name} subtitle={`${ageOn(patient.birthDate, today())} años · ${patient.sex === "FEMALE" ? "mujer" : "hombre"} · ${formatDay(today(pro.timezone))}`} />
      {shown("historia") && CLINICAL_SECTIONS.map((s) => {
        const filled = s.fields.filter((f) => record?.[f.key]);
        return filled.length > 0 && (
          <section key={s.title}>
            <h2 className="border-b border-border pb-1 text-lg">{s.title}</h2>
            <dl>{filled.map((f) => <div key={f.key} className="mt-2 break-inside-avoid"><dt className="font-semibold">{f.label}</dt><dd className="break-words whitespace-pre-wrap">{record![f.key]}</dd></div>)}</dl>
          </section>
        );
      })}
      {shown("observaciones") && observations.length > 0 && (
        <section><h2 className="border-b border-border pb-1 text-lg">Observaciones</h2>
          {observations.map((o) => <p key={o.id} className="mt-2 break-words whitespace-pre-wrap"><strong>{formatDay(o.observedOn)}.</strong> {o.body}</p>)}</section>
      )}
      {shown("notas") && consultations.some((c) => c.notes) && (
        <section><h2 className="border-b border-border pb-1 text-lg">Notas de consulta</h2>
          {consultations.filter((c) => c.notes).map((c) => <p key={c.id} className="mt-2 break-words whitespace-pre-wrap"><strong>{c.startedAt.toLocaleDateString("es-ES", { timeZone: pro.timezone })}.</strong> {c.notes}</p>)}</section>
      )}
      {shown("objetivos") && goals.length > 0 && (
        <section><h2 className="border-b border-border pb-1 text-lg">Objetivos</h2>
          <ul className="list-disc pl-5">{goals.map((g) => <li key={g.id}>{g.title}{g.completedAt && " (cumplido)"}</li>)}</ul></section>
      )}
      <PrintFooter professionalId={pro.id} />
    </main>
  );
}
