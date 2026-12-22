import { ChevronLeft, ChevronRight, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { DayCell, DayLegend, NutrientMeter } from "@/components/ui/nutrition";
import { Badge, Card } from "@/components/ui/surface";
import { formatDay, formatTime, today } from "@/lib/dates";
import { deviations } from "@/lib/nutrition/compliance";
import { sum } from "@/lib/nutrition/nutrients";
import { eatenTotals, loggable, mealsOn, monthDays, plannedMeals, streak } from "@/server/diary";
import { requirePatient } from "@/server/session";

export const metadata = { title: "Diario · Nutri" };

const STATUS = { AS_PLANNED: "Según el plan", SKIPPED: "Omitida", EDITED: "Con cambios", PHOTO_ONLY: "Solo foto" };
const shift = (month: string, by: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + by, 1)).toISOString().slice(0, 7);
const slug = (mealId: string) => mealId.replace("extra:", "x-");

export default async function DiaryPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const patient = await requirePatient();
  const { dia } = await searchParams;
  const selected = dia && /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(dia)) ? dia : today();
  const month = selected.slice(0, 7);
  const [days, entries, planned, run] = await Promise.all([monthDays(patient.id, month), mealsOn(patient.id, selected), plannedMeals(patient.id, selected), streak(patient.id)]);
  const count = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
  const offset = (new Date(`${month}-01T12:00:00Z`).getUTCDay() + 6) % 7;
  const monthName = new Intl.DateTimeFormat("es-ES", { month: "long", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  const open = patient.canLogDiary && loggable(selected);

  const rows = [
    ...planned.map((meal) => ({ mealId: meal.id, name: meal.name, timeMin: meal.timeMin, meal, entry: entries.find((e) => e.plannedMealId === meal.id) })),
    ...entries.filter((e) => !planned.some((m) => m.id === e.plannedMealId)).map((e) => ({ mealId: e.plannedMealId!, name: e.name, timeMin: e.timeMin, meal: undefined, entry: e })),
  ].sort((a, b) => a.timeMin - b.timeMin);
  const eaten = eatenTotals(entries.flatMap((e) => e.items));
  const goal = sum(planned.map((m) => m.totals));

  return (
    <>
      <h1 className="text-xl">Diario</h1>
      <p className="text-text-muted">{run === 0 ? "Apunta una comida para empezar tu racha." : run === 1 ? "Llevas 1 día seguido apuntando." : `Llevas ${run} días seguidos apuntando.`}</p>
      <Card title={`${monthName} ${month.slice(0, 4)}`} action={
        <div className="flex gap-1">
          <Link aria-label="Mes anterior" href={`/mi/diario?dia=${shift(month, -1)}-01`} className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronLeft aria-hidden className="size-5" /></Link>
          <Link aria-label="Mes siguiente" href={`/mi/diario?dia=${shift(month, 1)}-01`} className="flex size-10 items-center justify-center rounded-md hover:bg-surface-muted"><ChevronRight aria-hidden className="size-5" /></Link>
        </div>
      }>
        <div className="mb-3 grid grid-cols-7 gap-1">
          {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d} aria-hidden className="text-center text-xs text-text-muted">{d}</span>)}
          {Array.from({ length: offset }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: count }, (_, i) => {
            const d = `${month}-${String(i + 1).padStart(2, "0")}`;
            return <DayCell key={d} day={i + 1} month={monthName} state={days.get(d) ?? "none"} href={`/mi/diario?dia=${d}`} current={d === selected} />;
          })}
        </div>
        <DayLegend />
      </Card>

      <h2 className="text-lg">{formatDay(selected)}</h2>
      {patient.canSeeNutrition && entries.some((e) => e.items.length) && planned.length > 0 && (
        <Card title="Lo apuntado frente al plan">
          <div className="flex flex-col gap-3">
            <NutrientMeter label="Energía" value={eaten.energy_kcal} target={goal.energy_kcal ?? undefined} unit="kcal" series="energy" />
            <NutrientMeter label="Proteína" value={eaten.protein} target={goal.protein ?? undefined} unit="g" series="protein" />
            <NutrientMeter label="Hidratos" value={eaten.carbohydrate} target={goal.carbohydrate ?? undefined} unit="g" series="carbs" />
            <NutrientMeter label="Grasas" value={eaten.fat} target={goal.fat ?? undefined} unit="g" series="fat" />
          </div>
        </Card>
      )}
      {!rows.length && <p className="text-text-muted">No hay comidas previstas ni apuntadas este día.</p>}
      {rows.map(({ mealId, name, timeMin, meal, entry }) => {
        const off = patient.canSeeNutrition && meal && entry?.status === "EDITED" ? deviations(eatenTotals(entry.items), meal.totals) : [];
        return (
          <Card key={mealId} title={name} action={entry ? <Badge tone={entry.status === "SKIPPED" ? "danger" : entry.status === "EDITED" ? "warning" : "success"}>{STATUS[entry.status]}</Badge> : <Badge>Pendiente</Badge>}>
            <p className="text-text-muted">{formatTime(timeMin)}{!meal && " · fuera del plan"}</p>
            {entry && entry.items.length > 0 && <p className="break-words">{entry.items.filter((i) => i.change !== "NOT_EATEN").map((i) => i.name).join(", ")}</p>}
            {off.length > 0 && <p className="text-warning">Frente al plan: {off.join(", ")}.</p>}
            {entry?.comment && <p className="break-words whitespace-pre-wrap">«{entry.comment}»</p>}
            {entry?.likedAt && <p className="flex items-center gap-2 text-success"><ThumbsUp aria-hidden className="size-4" />A tu nutricionista le gusta</p>}
            {entry?.photoFileId && (
              // eslint-disable-next-line @next/next/no-img-element -- archivo privado, sin optimizador
              <img src={`/api/archivos/${entry.photoFileId}`} alt={`Foto de ${name}`} className="mt-2 max-h-48 rounded-md" />
            )}
            {open && <p className="mt-2"><Link href={`/mi/diario/${slug(mealId)}?dia=${selected}`} className="font-semibold text-accent">{entry ? "Cambiar" : "Apuntar"}<span className="sr-only"> {name}</span></Link></p>}
          </Card>
        );
      })}
      {open && <p><Link href={`/mi/diario/nueva?dia=${selected}`} className="font-semibold text-accent">Añadir una comida fuera del plan</Link></p>}
    </>
  );
}
