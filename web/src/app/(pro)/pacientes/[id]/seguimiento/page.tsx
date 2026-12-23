import { ChevronLeft, ChevronRight, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DayCell, DayLegend, NutrientMeter } from "@/components/ui/nutrition";
import { Badge, Card } from "@/components/ui/surface";
import { formatDay, formatTime, isDay, today } from "@/lib/dates";
import { habitsOn } from "@/server/habits";
import { deviations } from "@/lib/nutrition/compliance";
import { sum } from "@/lib/nutrition/nutrients";
import { eatenTotals, mealsOn, monthSummary, plannedMeals } from "@/server/diary";
import { like } from "../../../follow-actions";
import { num } from "@/lib/text";
import { loadPatient } from "../load";

const STATUS = { AS_PLANNED: "Según el plan", SKIPPED: "Omitida", EDITED: "Con cambios", PHOTO_ONLY: "Solo foto" };
const shift = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);

export default async function FollowUpPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dia?: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const { dia } = await searchParams;
  const selected = isDay(dia) ? dia : today();
  const month = selected.slice(0, 7);
  const [days, meals, planned, habits] = await Promise.all([monthSummary(pro.id, patient.id, month), mealsOn(patient.id, selected), plannedMeals(patient.id, selected), habitsOn(patient.id, selected)]);
  const eaten = eatenTotals(meals.flatMap((m) => m.items));
  const goal = sum(planned.map((m) => m.totals));
  const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const offset = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const monthName = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  const base = `/pacientes/${patient.id}/seguimiento`;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Card title={`${monthName} ${month.slice(0, 4)}`} action={
        <div className="flex gap-1">
          <Link aria-label="Mes anterior" href={`${base}?dia=${shift(month, -1)}-01`} className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronLeft aria-hidden className="size-5" /></Link>
          <Link aria-label="Mes siguiente" href={`${base}?dia=${shift(month, 1)}-01`} className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronRight aria-hidden className="size-5" /></Link>
        </div>
      }>
        <div aria-hidden className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-text-muted">
          {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="mb-4 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: count }, (_, i) => {
            const d = `${month}-${String(i + 1).padStart(2, "0")}`;
            return <DayCell key={d} day={i + 1} month={monthName} state={days.get(d) ?? "none"} href={`${base}?dia=${d}`} current={d === selected} />;
          })}
        </div>
        <DayLegend />
      </Card>
      <Card title={formatDay(selected)}>
        <p className="mb-3"><Link href={`/mensajes/${patient.id}`} className="font-semibold text-accent">Escribirle un mensaje</Link></p>
        {meals.some((m) => m.items.length) && planned.length > 0 && (
          <div className="mb-4 flex flex-col gap-3">
            <NutrientMeter label="Energía" value={eaten.energy_kcal} target={goal.energy_kcal ?? undefined} unit="kcal" series="energy" />
            <NutrientMeter label="Proteína" value={eaten.protein} target={goal.protein ?? undefined} unit="g" series="protein" />
            <NutrientMeter label="Hidratos" value={eaten.carbohydrate} target={goal.carbohydrate ?? undefined} unit="g" series="carbs" />
            <NutrientMeter label="Grasas" value={eaten.fat} target={goal.fat ?? undefined} unit="g" series="fat" />
            <p className="text-xs text-text-muted">Suma lo apuntado con alimentos; las fotos sueltas no cuentan.</p>
          </div>
        )}
        {(habits.water.length > 0 || habits.activity.length > 0) && (
          <div className="mb-3">
            {habits.waterTotal > 0 && <p>Agua: {num.format(habits.waterTotal / 1000)} l{habits.waterGoal && ` de ${num.format(habits.waterGoal / 1000)}`}</p>}
            {habits.activity.map((a) => <p key={a.id} className="break-words">Actividad: {a.name}, {a.minutes} min{a.kcal !== null && ` (${Math.round(a.kcal)} kcal)`}</p>)}
          </div>
        )}
        {meals.length ? (
          <ul className="divide-y divide-border">
            {meals.map((m) => (
              <li key={m.id} className="py-3">
                <div className="flex justify-between gap-3">
                  <span className="font-semibold">{formatTime(m.timeMin)} · {m.name}</span>
                  <Badge tone={m.status === "SKIPPED" ? "danger" : "success"}>{STATUS[m.status]}</Badge>
                </div>
                {m.items.length > 0 && (
                  <ul className="text-text-muted">
                    {m.items.map((i) => <li key={i.id} className="break-words">{i.change === "NOT_EATEN" ? `${i.name}: no comido` : `${num.format(i.grams)} g de ${i.name}`}{i.change === "ADDED" && " (añadido)"}{i.change === "SWAPPED" && " (alternativa)"}</li>)}
                  </ul>
                )}
                {(() => {
                  const meal = planned.find((p) => p.id === m.plannedMealId);
                  const off = meal && m.status === "EDITED" ? deviations(eatenTotals(m.items), meal.totals) : [];
                  return off.length > 0 && <p className="text-warning">Frente al plan: {off.join(", ")}.</p>;
                })()}
                {m.comment && <p className="break-words whitespace-pre-wrap">«{m.comment}»</p>}
                {m.photoFileId && (
                  // eslint-disable-next-line @next/next/no-img-element -- archivo privado, sin optimizador
                  <img src={`/api/archivos/${m.photoFileId}`} alt={`Foto de ${m.name}`} className="mt-2 max-h-64 rounded-md" />
                )}
                <form action={like.bind(null, m.id)} className="mt-2">
                  <Button type="submit" size="sm" variant={m.likedAt ? "primary" : "secondary"} aria-pressed={!!m.likedAt} aria-label={`Me gusta: ${m.name}`}><ThumbsUp aria-hidden className="size-4" />Me gusta</Button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="text-text-muted">Sin comidas registradas este día.</p>}
      </Card>
    </div>
  );
}
