import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { formatDay, today } from "@/lib/dates";
import { kcal } from "@/lib/text";
import { measure, unitOf, units, water } from "@/lib/units";
import { habitsOn } from "@/server/habits";
import { requirePatient } from "@/server/session";
import { addActivity, addWater, dropActivity, dropWater, quickWater } from "../../habit-actions";

export const metadata = { title: "Agua y actividad · Racio" };

export default async function HabitsPage() {
  const patient = await requirePatient();
  const day = today();
  const h = await habitsOn(patient.id, day);
  const system = units(patient.units);
  return (
    <>
      <h1 className="text-xl">Agua y actividad</h1>
      <p className="text-text-muted">{formatDay(day)}</p>
      <Card title="Agua">
        <p className="mb-3 text-display tabular-nums">{water(h.waterTotal, system)} <span className="text-base text-text-muted">{h.waterGoal ? ` de ${water(h.waterGoal, system)}` : ""}</span></p>
        {patient.canLogDiary && (
          <>
            <div className="mb-3 grid grid-cols-2 gap-2">
              {[200, 500].map((ml) => <form key={ml} action={quickWater.bind(null, day, ml)} className="flex flex-col"><Button type="submit" variant="secondary">+ {measure(ml, "ml", system)}</Button></form>)}
            </div>
            <ActionForm action={addWater.bind(null, day)} submit="Apuntar" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
              <div className="w-40"><Input label="Otra cantidad" name="ml" unit={unitOf("ml", system)} inputMode="decimal" required /></div>
            </ActionForm>
          </>
        )}
        <ul className="mt-3 divide-y divide-border">
          {h.water.map((w) => <li key={w.id} className="flex items-center justify-between py-1"><span>{measure(w.ml, "ml", system)}</span><ConfirmDelete label={`Borrar ${measure(w.ml, "ml", system)}`} action={dropWater.bind(null, w.id)} /></li>)}
        </ul>
      </Card>
      <Card title="Actividad física">
        <ul className="mb-3 divide-y divide-border">
          {h.activity.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-1">
              <span className="min-w-0 break-words">{a.name} · {a.minutes} min{a.kcal !== null && ` · ${kcal.format(a.kcal)} kcal`}</span>
              <ConfirmDelete label={`Borrar ${a.name}`} action={dropActivity.bind(null, a.id)} />
            </li>
          ))}
        </ul>
        {patient.canLogDiary && (
          <ActionForm action={addActivity.bind(null, day)} submit="Apuntar actividad">
            <Input label="Qué has hecho" name="name" maxLength={60} required />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Minutos" name="minutes" inputMode="numeric" required />
              <Input label="MET (opcional)" name="met" inputMode="decimal" />
            </div>
          </ActionForm>
        )}
      </Card>
    </>
  );
}
