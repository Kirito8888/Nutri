import { Ruler } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { TrendChart } from "@/components/trend-chart";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Card, CollapsibleCard, EmptyState } from "@/components/ui/surface";
import { formatDay, today } from "@/lib/dates";
import { GrowthCard } from "@/components/growth-card";
import { ADULT_AGE, ageOn, bmi, bmiCategory } from "@/lib/nutrition/equations";
import { measure, show, unitOf, units } from "@/lib/units";
import { GROUP_LABELS } from "@/lib/measurement-types";
import { num } from "@/lib/text";
import { listGoals } from "@/server/goals";
import { fatEstimates, listMeasurements, measureRanges, outOfRange, visibleTypes } from "@/server/measurements";
import { addMeasurements, completeGoal, createGoal, keepBodyFat, removeMeasurement, uploadMeasurements } from "../../../actions";
import { loadPatient } from "../load";

export default async function MeasurementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [list, types, goals] = await Promise.all([listMeasurements(pro.id, patient.id), visibleTypes(pro.id), listGoals(pro.id, patient.id)]);
  const system = units(pro.units);
  const adult = ageOn(patient.birthDate, today()) >= ADULT_AGE;
  const [ranges, estimates] = await Promise.all([measureRanges(pro.id), fatEstimates(pro.id, patient.id)]);
  const last = (code: string) => list.find((m) => m.typeCode === code)?.value;
  const waist = last("waist"), hip = last("hip");
  const weight = list.find((m) => m.typeCode === "weight")?.value;
  const height = list.find((m) => m.typeCode === "height")?.value;
  const value = weight && height ? bmi(weight, height) : null;
  const measured = types.filter((t) => list.some((m) => m.typeCode === t.code));

  return (
    <>
      <p><Link href={`/imprimir/mediciones/${patient.id}`} className="font-semibold text-accent">Imprimir las mediciones o guardarlas en PDF</Link></p>
      <Card title="Registrar">
        <ActionForm action={addMeasurements.bind(null, patient.id)} submit="Registrar medidas">
          <Input label="Fecha" name="measuredOn" type="date" defaultValue={today()} max={today()} required />
          {Object.entries(GROUP_LABELS).map(([group, title]) => (
            <CollapsibleCard key={group} title={title} defaultOpen={group === "BASIC"}>
              <div className="grid gap-4 sm:grid-cols-3">
                {types.filter((t) => t.group === group).map((t) => <Input key={t.code} label={t.name} name={t.code} unit={unitOf(t.unit, system)} inputMode="decimal" />)}
              </div>
            </CollapsibleCard>
          ))}
        </ActionForm>
      </Card>

      <Card title="Objetivos">
        {goals.length > 0 && (
          <ul className="mb-4 divide-y divide-border">
            {goals.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <span className={g.completedAt ? "break-words text-text-muted line-through" : "font-semibold break-words"}>{g.title}</span>
                  <p className="text-text-muted">
                    {[g.type && g.targetValue !== null && `${g.type.name}: ${measure(g.targetValue, g.type.unit, system)}`, g.dueOn && `antes del ${formatDay(g.dueOn)}`, g.completedAt && "cumplido"].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <form action={completeGoal.bind(null, g.id)}>
                  <Button type="submit" size="sm" variant="secondary" aria-label={`${g.completedAt ? "Reabrir" : "Marcar cumplido"}: ${g.title}`}>{g.completedAt ? "Reabrir" : "Marcar cumplido"}</Button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={createGoal.bind(null, patient.id)} submit="Añadir objetivo" variant="secondary">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Objetivo" name="title" maxLength={200} required />
            <Input label="Fecha límite" name="dueOn" type="date" />
            <Select label="Medida (opcional)" name="typeCode" defaultValue="">
              <option value="">Sin medida</option>
              {types.map((t) => <option key={t.code} value={t.code}>{t.name} ({unitOf(t.unit, system)})</option>)}
            </Select>
            <Input label="Valor a alcanzar" name="targetValue" inputMode="decimal" />
          </div>
        </ActionForm>
      </Card>

      {!adult && <GrowthCard professionalId={pro.id} patientId={patient.id} system={system} />}

      {value !== null && adult && (
        <Card title="Índices">
          <p>IMC <strong>{num.format(value)}</strong> · {bmiCategory(value)}</p>
          {waist && hip && <p>Cintura/cadera <strong>{(waist / hip).toFixed(2).replace(".", ",")}</strong></p>}
          {waist && height && <p>Cintura/altura <strong>{(waist / height).toFixed(2).replace(".", ",")}</strong></p>}
        </Card>
      )}

      {estimates.length > 0 && (
        <Card title="Grasa corporal por pliegues">
          <ul className="divide-y divide-border">
            {estimates.map((e) => (
              <li key={e.key} className="flex items-center justify-between gap-3 py-2">
                <span>{e.label}: <strong>{num.format(e.fatPct)} %</strong>{weight && <span className="text-text-muted"> · {measure((weight * e.fatPct) / 100, "kg", system)} de grasa</span>}</span>
                <form action={keepBodyFat.bind(null, patient.id, e.key)}><Button type="submit" size="sm" variant="secondary" aria-label={`Registrar el resultado de ${e.label}`}>Registrar</Button></form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <CollapsibleCard title="Importar medidas (CSV)">
        <ActionForm action={uploadMeasurements.bind(null, patient.id)} submit="Importar" variant="secondary">
          <Input label="Archivo CSV" name="file" type="file" accept=".csv" required hint="Una columna «fecha» y una por medida, con el mismo nombre que aquí." />
        </ActionForm>
      </CollapsibleCard>

      {!measured.length && <EmptyState icon={<Ruler className="size-8" />} title="Sin medidas todavía" hint="Con el peso y la altura se puede calcular la energía." />}

      {measured.map((t) => {
        const rows = list.filter((m) => m.typeCode === t.code); // más reciente primero
        const target = goals.find((g) => g.typeCode === t.code && !g.completedAt && g.targetValue !== null)?.targetValue ?? undefined;
        const change = rows.length > 1 ? rows[0]!.value - rows[rows.length - 1]!.value : null;
        return (
          <CollapsibleCard key={t.code} defaultOpen={t.code === "weight"}
            title={`${t.name}: ${measure(rows[0]!.value, t.unit, system)}${change === null ? "" : ` (${change > 0 ? "+" : ""}${num.format(show(change, t.unit, system))} desde el inicio)`}`}>
            {rows.length > 1 && <TrendChart title={t.name} unit={unitOf(t.unit, system)} target={target === undefined ? undefined : show(target, t.unit, system)} points={[...rows].reverse().map((m) => ({ day: m.measuredOn, label: formatDay(m.measuredOn), value: show(m.value, t.unit, system) }))} />}
            <ul className="divide-y divide-border">
              {rows.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-1">
                  <span className="flex-1">{formatDay(m.measuredOn)}{m.equation && <span className="block text-xs text-text-muted">{m.equation}</span>}</span>
                  <span className="font-semibold tabular-nums">{measure(m.value, m.type.unit, system)}{outOfRange(ranges, t.code, m.value) && <span className="ml-2 text-warning">{outOfRange(ranges, t.code, m.value)}</span>}</span>
                  <ConfirmDelete label={`Borrar ${t.name.toLowerCase()} del ${formatDay(m.measuredOn)}`} action={removeMeasurement.bind(null, m.id)} />
                </li>
              ))}
            </ul>
          </CollapsibleCard>
        );
      })}
    </>
  );
}
