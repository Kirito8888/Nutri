import { notFound } from "next/navigation";
import { PlanSheet } from "@/components/plan-sheet";
import { PrintControls } from "@/components/print-controls";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { formatDay, today } from "@/lib/dates";
import { NotFound } from "@/server/errors";
import { getPatient } from "@/server/patients";
import { getPlan, planSnapshot } from "@/server/plans";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Plan de alimentación" };

const SECTIONS = [["analisis", "Energía y macros"], ["recetas", "Recetas"], ["pautas", "Pautas"]] as const;

export default async function PrintPlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const pro = await requireProfessional();
  const { id } = await params;
  const query = await searchParams;
  const plan = await getPlan(pro.id, id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  const [snapshot, patient] = await Promise.all([planSnapshot(pro.id, id), plan.patientId ? getPatient(pro.id, plan.patientId) : null]);
  // Sin elegir nada todavía, se incluye todo.
  const shown = (key: string) => !query.opciones || query[key] === "on";
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="flex flex-col gap-3 print:hidden">
        <PrintControls />
        <form className="flex flex-wrap items-center gap-4">
          <input type="hidden" name="opciones" value="1" />
          {SECTIONS.map(([key, label]) => <Checkbox key={key} label={label} name={key} defaultChecked={shown(key)} />)}
          <Button type="submit" variant="secondary" size="sm">Actualizar vista</Button>
        </form>
      </div>
      <header>
        <p className="font-semibold text-accent">{pro.name}</p>
        <h1 className="text-xl break-words">{patient ? `Plan de alimentación de ${patient.name}` : plan.name}</h1>
        <p className="text-text-muted">{formatDay(today(pro.timezone))}</p>
      </header>
      <PlanSheet snapshot={snapshot} nutrition={shown("analisis")} recipes={shown("recetas")} tips={shown("pautas")} />
    </main>
  );
}
