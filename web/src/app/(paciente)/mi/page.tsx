import { Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/surface";
import { formatDay, formatTime, today } from "@/lib/dates";
import { kcal, num } from "@/lib/text";
import { mealsOn } from "@/server/diary";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";
import { markMeal, unmarkMeal } from "../actions";

export const metadata = { title: "Hoy · Nutri" };

export default async function TodayPage() {
  const patient = await requirePatient();
  const day = today();
  const [pub, logged] = await Promise.all([currentPublication(patient.id), mealsOn(patient.id, day)]);
  return (
    <>
      <h1 className="text-xl">Hoy, {formatDay(day)}</h1>
      {!pub && <EmptyState icon={<Utensils className="size-8" />} title="Todavía no tienes plan" hint="Aparecerá aquí cuando tu nutricionista lo publique." />}
      {pub?.snapshot.meals.map((meal) => {
        const entry = logged.find((m) => m.plannedMealId === meal.id);
        return (
          <Card key={meal.id} title={meal.name} action={entry ? <Badge tone={entry.status === "SKIPPED" ? "danger" : "success"}>{entry.status === "SKIPPED" ? "Omitida" : "Hecha"}</Badge> : <Badge>Pendiente</Badge>}>
            <p className="mb-2 text-text-muted">
              {formatTime(meal.timeMin)}{meal.totals.energy_kcal !== null && ` · ${kcal.format(meal.totals.energy_kcal)} kcal`}
            </p>
            <ul className="mb-3">
              {meal.items.map((i) => <li key={i.id} className="break-words">{num.format(i.grams)} g de {i.name}</li>)}
            </ul>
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
