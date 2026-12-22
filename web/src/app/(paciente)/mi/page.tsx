import { Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/surface";
import { MealLines } from "@/components/plan-sheet";
import { formatDay, formatTime, today, weekdayBit } from "@/lib/dates";
import { kcal } from "@/lib/text";
import { mealsOn } from "@/server/diary";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";
import { markMeal, unmarkMeal } from "../actions";

export const metadata = { title: "Hoy · Nutri" };

export default async function TodayPage() {
  const patient = await requirePatient();
  const day = today();
  const [pub, logged] = await Promise.all([currentPublication(patient.id), mealsOn(patient.id, day)]);
  const meals = pub?.snapshot.days.find((d) => d.mask & weekdayBit(day))?.meals ?? [];
  return (
    <>
      <h1 className="text-xl">Hoy, {formatDay(day)}</h1>
      {!pub && <EmptyState icon={<Utensils className="size-8" />} title="Todavía no tienes plan" hint="Aparecerá aquí cuando tu nutricionista lo publique." />}
      {pub && !meals.length && <p className="text-text-muted">Tu plan no tiene comidas para hoy.</p>}
      {meals.map((meal) => {
        const entry = logged.find((m) => m.plannedMealId === meal.id);
        return (
          <Card key={meal.id} title={meal.name} action={entry ? <Badge tone={entry.status === "SKIPPED" ? "danger" : "success"}>{entry.status === "SKIPPED" ? "Omitida" : "Hecha"}</Badge> : <Badge>Pendiente</Badge>}>
            <p className="mb-2 text-text-muted">
              {formatTime(meal.timeMin)}{patient.canSeeNutrition && meal.totals.energy_kcal !== null && ` · ${kcal.format(meal.totals.energy_kcal)} kcal`}
            </p>
            <div className="mb-3"><MealLines meal={meal} recipeHref={(id) => `/mi/recetas/${id}`} /></div>
            {patient.canLogDiary && (entry ? (
              <form action={unmarkMeal.bind(null, entry.id)}>
                <Button type="submit" variant="ghost" size="sm" aria-label={`Deshacer ${meal.name}`}>Deshacer</Button>
              </form>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <form action={markMeal.bind(null, meal.id, "SKIPPED")} className="flex flex-col">
                  <Button type="submit" variant="secondary" aria-label={`La he saltado: ${meal.name}`}>La he saltado</Button>
                </form>
                <form action={markMeal.bind(null, meal.id, "AS_PLANNED")} className="flex flex-col">
                  <Button type="submit" aria-label={`Según el plan: ${meal.name}`}>Según el plan</Button>
                </form>
              </div>
            ))}
          </Card>
        );
      })}
    </>
  );
}
