import { TipList } from "@/components/plan-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";
import { formatDay } from "@/lib/dates";
import { measure, units } from "@/lib/units";
import { currentPublication } from "@/server/plans";
import { myProgress } from "@/server/progress";
import { requirePatient } from "@/server/session";
import { toggleGoal } from "../../actions";

export const metadata = { title: "Objetivos · Racio" };

export default async function GoalsPage() {
  const patient = await requirePatient();
  const [{ goals }, pub] = await Promise.all([myProgress(patient.id), currentPublication(patient.id)]);
  return (
    <>
      <h1 className="text-xl">Objetivos y pautas</h1>
      <Card title="Objetivos">
        {!goals.length && <p className="text-text-muted">Tu nutricionista todavía no te ha puesto objetivos.</p>}
        <ul className="divide-y divide-border">
          {goals.map((g) => (
            <li key={g.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className={g.completedAt ? "break-words text-text-muted line-through" : "font-semibold break-words"}>{g.title}</p>
                <p className="text-text-muted">{[g.targetValue !== null && g.type && `${g.type.name}: ${measure(g.targetValue, g.type.unit, units(patient.units))}`, g.dueOn && `antes del ${formatDay(g.dueOn)}`].filter(Boolean).join(" · ")}</p>
              </div>
              <form action={toggleGoal.bind(null, g.id)}>
                <Button type="submit" size="sm" variant={g.completedAt ? "ghost" : "secondary"} aria-label={`${g.completedAt ? "Reabrir" : "Marcar como logrado"}: ${g.title}`}>{g.completedAt ? "Reabrir" : "Logrado"}</Button>
              </form>
            </li>
          ))}
        </ul>
      </Card>
      {pub && pub.snapshot.tips.length > 0 && <Card title="Pautas"><TipList tips={pub.snapshot.tips} /></Card>}
    </>
  );
}
