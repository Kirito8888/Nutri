import { Utensils } from "lucide-react";
import Link from "next/link";
import { ConfirmDelete } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/surface";
import { MealLines } from "@/components/plan-sheet";
import { formatDay, formatTime, formatWhen, today, weekdayBit } from "@/lib/dates";
import { patientAppointments } from "@/server/booking";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Select, Textarea } from "@/components/ui/field";
import { kcal } from "@/lib/text";
import { units, water } from "@/lib/units";
import { habitsOn, visitToReview } from "@/server/habits";
import { review } from "../habit-actions";
import { mealsOn } from "@/server/diary";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";
import { answerVisit, markMeal, unmarkMeal } from "../actions";

export const metadata = { title: "Hoy · Racio" };

export default async function TodayPage() {
  const patient = await requirePatient();
  const day = today();
  const [pub, logged, visits, habits, toReview] = await Promise.all([currentPublication(patient.id), mealsOn(patient.id, day), patientAppointments(patient.id), habitsOn(patient.id, day), visitToReview(patient.id)]);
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
      <Card title="Agua y actividad" action={<Link href="/mi/habitos" className="font-semibold text-accent">Apuntar</Link>}>
        <p>{water(habits.waterTotal, units(patient.units))} de agua{habits.waterGoal ? ` de ${water(habits.waterGoal, units(patient.units))}` : ""} · {habits.activity.reduce((t, a) => t + a.minutes, 0)} min de actividad</p>
        <p className="mt-2"><Link href="/mi/compra" className="font-semibold text-accent">Lista de la compra</Link> · <Link href="/mi/recetas" className="font-semibold text-accent">Recetas</Link></p>
      </Card>
      {toReview && (
        <Card title="¿Qué tal la consulta?">
          <p className="mb-2 text-text-muted">{formatWhen(toReview.startAt, toReview.professional.timezone)}</p>
          <ActionForm action={review.bind(null, toReview.id)} submit="Enviar valoración" variant="secondary">
            <Select label="Puntuación" name="score" defaultValue="10">{Array.from({ length: 10 }, (_, i) => <option key={i} value={10 - i}>{10 - i}</option>)}</Select>
            <Textarea label="Comentario (opcional)" name="comment" rows={2} maxLength={1000} />
            <Checkbox label="Enviarla sin mi nombre" name="anonymous" />
          </ActionForm>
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
