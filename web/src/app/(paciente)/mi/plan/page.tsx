import { Printer, Utensils } from "lucide-react";
import Link from "next/link";
import { MealLines, TipList } from "@/components/plan-sheet";
import { cn } from "@/components/ui/cn";
import { Card, EmptyState } from "@/components/ui/surface";
import { formatTime, today, weekdayBit } from "@/lib/dates";
import { kcal } from "@/lib/text";
import { WEEKDAYS } from "@/lib/week";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";

export const metadata = { title: "Mi plan · Nutri" };

export default async function MyPlanPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const patient = await requirePatient();
  const pub = await currentPublication(patient.id);
  if (!pub) return <EmptyState icon={<Utensils className="size-8" />} title="Todavía no tienes plan" hint="Aparecerá aquí cuando tu nutricionista lo publique." />;
  const asked = Number((await searchParams).dia);
  const index = Number.isInteger(asked) && asked >= 0 && asked < 7 ? asked : Math.log2(weekdayBit(today()));
  const day = pub.snapshot.days.find((d) => d.mask & (1 << index));
  return (
    <>
      <h1 className="text-xl">Mi plan</h1>
      <nav aria-label="Día de la semana" className="grid grid-cols-7 gap-1">
        {WEEKDAYS.map((name, i) => (
          <Link key={name} href={`/mi/plan?dia=${i}`} aria-label={name} aria-current={i === index ? "page" : undefined}
            className={cn("flex h-10 items-center justify-center rounded-md text-xs font-semibold", i === index ? "bg-accent text-on-accent" : "bg-surface-muted")}>
            {name.slice(0, 3)}
          </Link>
        ))}
      </nav>
      {!day?.meals.length && <p className="text-text-muted">No hay comidas previstas este día.</p>}
      {day?.meals.map((meal) => (
        <Card key={meal.id} title={meal.name}>
          <p className="mb-1 text-text-muted">{formatTime(meal.timeMin)}{patient.canSeeNutrition && meal.totals.energy_kcal !== null && ` · ${kcal.format(meal.totals.energy_kcal)} kcal`}</p>
          {meal.notes && <p className="mb-1 whitespace-pre-wrap">{meal.notes}</p>}
          <MealLines meal={meal} recipeHref={(id) => `/mi/recetas/${id}`} />
        </Card>
      ))}
      {pub.snapshot.tips.length > 0 && <Card title="Pautas"><TipList tips={pub.snapshot.tips} /></Card>}
      <Link href="/imprimir/mi-plan" className="flex items-center gap-2 font-semibold text-accent"><Printer aria-hidden className="size-4" />Imprimir o guardar PDF</Link>
    </>
  );
}
