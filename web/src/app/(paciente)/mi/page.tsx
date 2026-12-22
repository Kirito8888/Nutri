import { Utensils } from "lucide-react";
import Link from "next/link";
import { ConfirmDelete } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/surface";
import { MealLines } from "@/components/plan-sheet";
import { formatDay, formatTime, formatWhen, today, weekdayBit } from "@/lib/dates";
import { patientAppointments } from "@/server/booking";
import { kcal } from "@/lib/text";
import { mealsOn } from "@/server/diary";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";
import { answerVisit, markMeal, unmarkMeal } from "../actions";

export const metadata = { title: "Hoy · Nutri" };

export default async function TodayPage() {
  const patient = await requirePatient();
  const day = today();
  const [pub, logged, visits] = await Promise.all([currentPublication(patient.id), mealsOn(patient.id, day), patientAppointments(patient.id)]);
  const visit = visits[0];
  const meals = pub?.snapshot.days.find((d) => d.mask & weekdayBit(day))?.meals ?? [];
  return (
    <>
      <h1 className="text-xl">Hoy, {formatDay(day)}</h1>
      {visit && (
        <Card title="Próxima cita" action={<Badge tone={visit.status === "CONFIRMED" ? "success" : "warning"}>{visit.status === "REQUESTED" ? "Pendiente de respuesta" : visit.status === "CONFIRMED" ? "Confirmada" : "Por confirmar"}</Badge>}>
          <p>{formatWhen(visit.startAt, visit.professional.timezone)}</p>
          <p className="text-text-muted">{[visit.professional.name, visit.service?.name].filter(Boolean).join(" · ")}</p>
          {visit.videoUrl && <p><a href={visit.videoUrl} className="text-accent underline" rel="noreferrer" target="_blank">Entrar a la videollamada</a></p>}
          {patient.canConfirmVisits && visit.status !== "REQUESTED" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {visit.status === "UNCONFIRMED" && (
                <form action={answerVisit.bind(null, visit.id, true)}><Button type="submit">Confirmar asistencia</Button></form>
              )}
              <ConfirmDelete label="No podré asistir" text="No podré asistir" confirm="Anular la cita" action={answerVisit.bind(null, visit.id, false)} />
            </div>
          )}
        </Card>
      )}
      {!pub && <EmptyState icon={<Utensils className="size-8" />} title="Todavía no tienes plan" hint="Aparecerá aquí cuando tu nutricionista lo publique." />}
      {pub && !meals.length && <p className="text-text-muted">Tu plan no tiene comidas para hoy.</p>}
      {meals.map((meal) => {
        const entry = logged.find((m) => m.plannedMealId === meal.id);
        return (
          <Card key={meal.id} title={meal.name} action={entry ? <Badge tone={entry.status === "SKIPPED" ? "danger" : entry.status === "EDITED" ? "warning" : "success"}>{entry.status === "SKIPPED" ? "Omitida" : entry.status === "EDITED" ? "Con cambios" : entry.status === "PHOTO_ONLY" ? "Con foto" : "Hecha"}</Badge> : <Badge>Pendiente</Badge>}>
            <p className="mb-2 text-text-muted">
              {formatTime(meal.timeMin)}{patient.canSeeNutrition && meal.totals.energy_kcal !== null && ` · ${kcal.format(meal.totals.energy_kcal)} kcal`}
            </p>
            <div className="mb-3"><MealLines meal={meal} recipeHref={(id) => `/mi/recetas/${id}`} /></div>
            {patient.canLogDiary && <p className="mb-2"><Link href={`/mi/diario/${meal.id}`} className="font-semibold text-accent">{entry ? "Ver o cambiar" : "He comido otra cosa o quiero añadir foto"}<span className="sr-only"> ({meal.name})</span></Link></p>}
            {patient.canLogDiary && (entry ? (
              !entry.photoFileId && !entry.comment && (entry.status === "AS_PLANNED" || entry.status === "SKIPPED") && <form action={unmarkMeal.bind(null, entry.id)}>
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
