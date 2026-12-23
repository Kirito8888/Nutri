import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { TrendChart } from "@/components/trend-chart";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { formatDay, today } from "@/lib/dates";
import { measure, show as convert, unitOf, units } from "@/lib/units";
import { myProgress } from "@/server/progress";
import { requirePatient } from "@/server/session";
import { removeWeight, saveWeight } from "../../actions";

export const metadata = { title: "Progreso · Racio" };

export default async function ProgressPage() {
  const patient = await requirePatient();
  const { series, goals } = await myProgress(patient.id);
  const system = units(patient.units);
  return (
    <>
      <h1 className="text-xl">Progreso</h1>
      <p><Link href="/mi/objetivos" className="font-semibold text-accent">Objetivos y pautas</Link></p>
      {patient.canLogWeight && (
        <Card title="Apuntar mi peso">
          <ActionForm action={saveWeight} submit="Guardar peso">
            <div className="grid grid-cols-2 gap-3">
              <Input label="Peso" name="weight" inputMode="decimal" unit={unitOf("kg", system)} required />
              <Input label="Día" name="day" type="date" defaultValue={today()} max={today()} required />
            </div>
          </ActionForm>
        </Card>
      )}
      {!series.length && <p className="text-text-muted">Todavía no hay mediciones.</p>}
      {series.map((list) => {
        const { type } = list[0]!;
        const last = list.at(-1)!;
        const change = last.value - list[0]!.value;
        const goal = goals.find((g) => g.typeCode === type.code && g.targetValue !== null && !g.completedAt);
        return (
          <Card key={type.code} title={type.name}>
            {list.length > 1 && <p className="text-text-muted">{change === 0 ? "Sin cambios" : `${change > 0 ? "+" : "−"}${measure(Math.abs(change), type.unit, system)}`} desde el {formatDay(list[0]!.measuredOn)}</p>}
            {goal && <p>Te separan {measure(Math.abs(last.value - goal.targetValue!), type.unit, system)} del objetivo.</p>}
            <TrendChart title={type.name} unit={unitOf(type.unit, system)} target={goal?.targetValue == null ? undefined : convert(goal.targetValue, type.unit, system)} points={list.map((m) => ({ day: m.measuredOn, label: formatDay(m.measuredOn), value: convert(m.value, type.unit, system) }))} />
            <details>
              <summary className="text-accent">Historial<span className="sr-only"> de {type.name}</span></summary>
              <ul className="divide-y divide-border">
                {[...list].reverse().map((m) => (
                  <li key={m.id} className="flex min-h-10 items-center gap-3">
                    <span className="flex-1">{formatDay(m.measuredOn)}{m.author === "PATIENT" && <span className="text-text-muted"> · apuntado por ti</span>}</span>
                    <span className="tabular-nums">{measure(m.value, type.unit, system)}</span>
                    {m.author === "PATIENT" && type.code === "weight" && patient.canLogWeight && <ConfirmDelete label={`Borrar el peso del ${formatDay(m.measuredOn)}`} action={removeWeight.bind(null, m.id)} />}
                  </li>
                ))}
              </ul>
            </details>
          </Card>
        );
      })}
    </>
  );
}
