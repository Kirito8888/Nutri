import { redirect } from "next/navigation";
import { PrintFooter, PrintHeader } from "@/components/print-header";
import { PlanSheet } from "@/components/plan-sheet";
import { PrintControls } from "@/components/print-controls";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";

export const metadata = { title: "Mi plan de alimentación" };

export default async function PrintMyPlanPage() {
  const patient = await requirePatient();
  const pub = await currentPublication(patient.id);
  if (!pub) redirect("/mi/plan");
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="print:hidden"><PrintControls /></div>
      <PrintHeader professionalId={patient.professionalId} title={`Plan de alimentación de ${patient.name}`} />
      <PlanSheet snapshot={pub.snapshot} nutrition={patient.canSeeNutrition} recipes tips />
      <PrintFooter professionalId={patient.professionalId} />
    </main>
  );
}
