import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input, Select } from "@/components/ui/field";
import { Alert, Card } from "@/components/ui/surface";
import { today } from "@/lib/dates";
import { ADULT_AGE, ageOn, bmrEquations } from "@/lib/nutrition/equations";
import { macroGrams } from "@/lib/nutrition/energy";
import { kcal, num } from "@/lib/text";
import { currentEnergyPlan } from "@/server/energy";
import { latest } from "@/server/measurements";
import { saveEnergy } from "../../../actions";
import { loadPatient } from "../load";

export default async function EnergyPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  if (ageOn(patient.birthDate, today()) < ADULT_AGE) {
    return <Alert tone="warning">Es menor de edad. El cálculo automático solo está disponible para personas adultas.</Alert>;
  }
  const { weight, height } = await latest(pro.id, patient.id);
  if (!weight || !height) {
    return <Alert tone="warning">Faltan datos. <Link className="underline" href={`/pacientes/${patient.id}/mediciones`}>Registra el peso y la altura</Link> para calcular.</Alert>;
  }
  const plan = await currentEnergyPlan(pro.id, patient.id);
  const grams = plan && macroGrams(plan.targetKcal, plan);
  return (
    <>
      <Card title="Calcular">
        <p className="mb-4 text-text-muted">Con {num.format(weight)} kg y {num.format(height)} cm. Son estimaciones: ajústalas según tu criterio.</p>
        <ActionForm action={saveEnergy.bind(null, patient.id)} submit="Calcular y guardar" key={plan?.id ?? "new"}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Ecuación" name="equation" defaultValue={plan?.bmrEquation ?? "mifflin"}>
              {Object.entries(bmrEquations).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}
            </Select>
            <Input label="Factor de actividad" name="activityFactor" inputMode="decimal" defaultValue={String(plan?.activityFactor ?? 1.4).replace(".", ",")} hint="1,2 sedentario · 1,9 muy activo" />
            <Input label="Ajuste diario" name="adjustmentKcal" unit="kcal" defaultValue={String(plan?.adjustmentKcal ?? 0)} hint="Negativo para perder peso." />
            <Input label="Hidratos" name="carbPct" unit="%" inputMode="decimal" defaultValue={String(plan?.carbPct ?? 45).replace(".", ",")} />
            <Input label="Proteína" name="proteinPct" unit="%" inputMode="decimal" defaultValue={String(plan?.proteinPct ?? 25).replace(".", ",")} />
            <Input label="Grasas" name="fatPct" unit="%" inputMode="decimal" defaultValue={String(plan?.fatPct ?? 30).replace(".", ",")} />
          </div>
        </ActionForm>
      </Card>
      {plan && grams && (
        <Card title="Objetivo actual">
          <p className="text-display tabular-nums">{kcal.format(plan.targetKcal)} <span className="text-base text-text-muted">kcal al día</span></p>
          <p className="text-text-muted">Metabolismo basal estimado: {kcal.format(plan.bmrKcal)} kcal</p>
          <p className="mt-2">Hidratos {kcal.format(grams.carbohydrate)} g · Proteína {kcal.format(grams.protein)} g · Grasas {kcal.format(grams.fat)} g</p>
        </Card>
      )}
    </>
  );
}
