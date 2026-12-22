import { ActionForm } from "@/components/action-form";
import { PlanEditor } from "@/components/plan-editor";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { today } from "@/lib/dates";
import { currentEnergyPlan } from "@/server/energy";
import { getDraft } from "@/server/plans";
import { publish } from "../../../plan-actions";
import { loadPatient } from "../load";

export default async function PlanPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ grupo?: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [energy, draft, { grupo }] = await Promise.all([currentEnergyPlan(pro.id, patient.id), getDraft(pro.id, patient.id), searchParams]);
  return (
    <PlanEditor professionalId={pro.id} planId={draft.id} base={`/pacientes/${patient.id}/plan`} group={grupo}
      target={energy && { kcal: energy.targetKcal, carbPct: energy.carbPct, proteinPct: energy.proteinPct, fatPct: energy.fatPct }}>
      <Card title="Publicar">
        <ActionForm action={publish.bind(null, patient.id)} submit="Publicar plan">
          <Input label="A partir del día (opcional)" name="from" type="date" min={today(pro.timezone)} hint="En blanco: se publica ahora." />
        </ActionForm>
      </Card>
    </PlanEditor>
  );
}
