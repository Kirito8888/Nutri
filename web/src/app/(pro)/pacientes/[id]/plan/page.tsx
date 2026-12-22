import { Trash2 } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { IconButton } from "@/components/ui/button";
import { NutrientMeter } from "@/components/ui/nutrition";
import { Card } from "@/components/ui/surface";
import { formatTime } from "@/lib/dates";
import { macroGrams } from "@/lib/nutrition/energy";
import { kcal, num } from "@/lib/text";
import { currentEnergyPlan } from "@/server/energy";
import { getDraft, toSnapshot } from "@/server/plans";
import { publish, removePlanItem } from "../../../actions";
import { loadPatient } from "../load";
import { FoodPicker } from "./food-picker";

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const energy = await currentEnergyPlan(pro.id, patient.id);
  const plan = toSnapshot(await getDraft(pro.id, patient.id), null);
  const target = energy && { kcal: energy.targetKcal, ...macroGrams(energy.targetKcal, energy) };
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1fr_var(--spacing-aside)]">
      <div className="flex min-w-0 flex-col gap-4">
        {plan.meals.map((meal) => (
          <Card key={meal.id} title={meal.name} action={<span className="text-text-muted">{formatTime(meal.timeMin)} · {meal.totals.energy_kcal === null ? "sin dato" : `${kcal.format(meal.totals.energy_kcal)} kcal`}</span>}>
            {meal.items.length > 0 && (
              <ul className="mb-3 divide-y divide-border">
                {meal.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-1">
                    <span className="w-16 shrink-0 text-text-muted tabular-nums">{num.format(i.grams)} g</span>
                    <span className="min-w-0 flex-1 break-words">{i.name}</span>
                    <form action={removePlanItem.bind(null, i.id)}>
                      <IconButton label={`Quitar ${i.name} de ${meal.name}`} type="submit"><Trash2 aria-hidden className="size-4" /></IconButton>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            <FoodPicker mealId={meal.id} mealName={meal.name} />
          </Card>
        ))}
      </div>
      <Card title="Análisis del día" className="flex flex-col lg:sticky lg:top-4">
        <div className="flex flex-col gap-4">
          <NutrientMeter label="Energía" value={plan.totals.energy_kcal} target={target?.kcal && Math.round(target.kcal)} unit="kcal" series="energy" />
          <NutrientMeter label="Proteína" value={plan.totals.protein} target={target?.protein && Math.round(target.protein)} unit="g" series="protein" />
          <NutrientMeter label="Hidratos" value={plan.totals.carbohydrate} target={target?.carbohydrate && Math.round(target.carbohydrate)} unit="g" series="carbs" />
          <NutrientMeter label="Grasas" value={plan.totals.fat} target={target?.fat && Math.round(target.fat)} unit="g" series="fat" />
          <NutrientMeter label="Fibra" value={plan.totals.fiber} unit="g" series="fiber" />
          {!energy && <p className="text-text-muted">Sin objetivo: calcúlalo en Planificación.</p>}
          <ActionForm action={publish.bind(null, patient.id)} submit="Publicar plan" />
        </div>
      </Card>
    </div>
  );
}
