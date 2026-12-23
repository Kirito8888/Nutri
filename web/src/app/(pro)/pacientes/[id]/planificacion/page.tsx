import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Input, Select } from "@/components/ui/field";
import { Alert, Card, CollapsibleCard } from "@/components/ui/surface";
import { today } from "@/lib/dates";
import { macroGrams, type Activity } from "@/lib/nutrition/energy";
import { ADULT_AGE, ageOn, bmrEquations, EER_LEVELS, LIFE_STAGES, lifeStage, pregnancy, referenceWeights, type LifeStage } from "@/lib/nutrition/equations";
import { kcal, num } from "@/lib/text";
import { measure, show as convert, unitOf, units } from "@/lib/units";
import { energyPlans, MAX_PLANS } from "@/server/energy";
import { latest } from "@/server/measurements";
import { referenceSources } from "@/server/references";
import { removeEnergyPlan, saveEnergy } from "../../../actions";
import { loadPatient } from "../load";

const show = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(Math.round(v * 10) / 10).replace(".", ","));

export default async function EnergyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ plan?: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const system = units(pro.units);
  const age = ageOn(patient.birthDate, today());
  if (age < ADULT_AGE) return <Alert tone="warning">Es menor de edad. El cálculo automático solo está disponible para personas adultas; en <Link className="underline" href={`/pacientes/${patient.id}/mediciones`}>Mediciones</Link> tienes sus percentiles de la OMS.</Alert>;
  const { weight, height, fatFreeMass } = await latest(pro.id, patient.id);
  if (!weight || !height) {
    return <Alert tone="warning">Faltan datos. <Link className="underline" href={`/pacientes/${patient.id}/mediciones`}>Registra el peso y la altura</Link> para calcular.</Alert>;
  }
  const [plans, sources] = await Promise.all([energyPlans(pro.id, patient.id), referenceSources(pro.id)]);
  const { plan: wanted } = await searchParams;
  const plan = wanted === "nueva" ? undefined : (plans.find((p) => p.id === wanted) ?? plans.find((p) => p.name === "General") ?? plans[0]);
  const ref = referenceWeights(patient.sex, height);
  const preg = patient.lastPeriodOn ? pregnancy(patient.lastPeriodOn, today()) : null;
  const stage = lifeStage(patient.lastPeriodOn, patient.lactationSince, today());
  const activities = (plan?.activities ?? []) as Activity[];
  const method = plan?.method.startsWith("EER") ? "EER" : (plan?.method ?? "PAL");
  const base = `/pacientes/${patient.id}/planificacion`;
  return (
    <>
      {(preg || stage) && <Alert tone="warning">{preg ? `Embarazo: semana ${preg.week}. ` : ""}{stage ? `${LIFE_STAGES[stage].label}: se suman ${LIFE_STAGES[stage].kcal} kcal (Institute of Medicine). ` : ""}Revisa que el ajuste diario no imponga un déficit.</Alert>}
      {plans.length > 0 && (
        <nav aria-label="Planificaciones" className="flex flex-wrap gap-2">
          {plans.map((p) => (
            <Link key={p.id} href={`${base}?plan=${p.id}`} aria-current={p.id === plan?.id ? "page" : undefined}
              className="flex h-10 items-center rounded-pill border border-border-input bg-surface px-4 font-semibold aria-[current=page]:border-accent aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent">{p.name}</Link>
          ))}
          {plans.length < MAX_PLANS && <Link href={`${base}?plan=nueva`} className="flex h-10 items-center px-2 font-semibold text-accent">Añadir otra</Link>}
        </nav>
      )}

      {plan && (
        <Card title={`Objetivo: ${plan.name}`} action={plans.length > 1 ? <ConfirmDelete label={`Borrar la planificación ${plan.name}`} action={removeEnergyPlan.bind(null, plan.id)} /> : undefined}>
          <p className="text-display tabular-nums">{kcal.format(plan.targetKcal)} <span className="text-base text-text-muted">kcal al día</span></p>
          <p className="text-text-muted">Metabolismo basal estimado: {kcal.format(plan.bmrKcal)} kcal · método {plan.method.startsWith("EER") ? "EER" : plan.method === "MET" ? "TMB × factor + ejercicio" : "TMB × factor"}</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-3">
            {(() => {
              const g = macroGrams(plan.targetKcal, plan);
              return ([["Hidratos", g.carbohydrate, plan.carbPct], ["Proteína", g.protein, plan.proteinPct], ["Grasas", g.fat, plan.fatPct]] as const).map(([name, grams, pct]) => (
                <div key={name}><dt className="text-text-muted">{name}</dt><dd className="font-semibold">{kcal.format(grams)} g · {num.format(pct)} % · {num.format(grams / plan.weightKg)} g/kg</dd></div>
              ));
            })()}
          </dl>
          {plan.lifeStage && <p className="mt-2">{LIFE_STAGES[plan.lifeStage as LifeStage].label}: incluye {LIFE_STAGES[plan.lifeStage as LifeStage].kcal} kcal, calculado con {num.format(plan.weightKg)} kg.</p>}
          {plan.fiberG !== null && <p className="mt-2">Fibra: {num.format(plan.fiberG)} g al día</p>}
          {plan.targetWeightKg !== null && <p>Peso objetivo: {measure(plan.targetWeightKg, "kg", system)} ({measure(Math.abs(plan.targetWeightKg - weight), "kg", system)} de diferencia)</p>}
        </Card>
      )}

      <Card title={plan ? "Recalcular" : "Calcular"}>
        <p className="mb-4 text-text-muted">Con {measure(weight, "kg", system)}, {measure(height, "cm", system)} y {age} años. Son estimaciones: ajústalas según tu criterio.</p>
        <ActionForm action={saveEnergy.bind(null, patient.id)} submit="Calcular y guardar">
<div key={plan?.id ?? "nueva"} className="contents">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Nombre de la planificación" name="name" maxLength={40} defaultValue={plan?.name ?? (plans.length ? "" : "General")} required hint="Por ejemplo: Entreno o Descanso." />
            <Select label="Ecuación basal" name="equation" defaultValue={plan?.bmrEquation ?? "mifflin"}>
              {Object.entries(bmrEquations).map(([k, e]) => <option key={k} value={k}>{e.label}</option>)}
            </Select>
            <Input label="Masa libre de grasa" name="fatFreeMassKg" unit={unitOf("kg", system)} inputMode="decimal" defaultValue={show(plan?.fatFreeMassKg == null ? null : convert(plan.fatFreeMassKg, "kg", system))} hint={fatFreeMass ? `En blanco: ${measure(fatFreeMass, "kg", system)}, según su % de grasa.` : "Solo para Katch-McArdle y Cunningham."} />
            <Select label="Gasto total" name="method" defaultValue={method}>
              <option value="PAL">Basal × factor de actividad</option>
              <option value="MET">Basal × factor + ejercicio (MET)</option>
              <option value="EER">EER (Institute of Medicine)</option>
            </Select>
            <Input label="Factor de actividad" name="activityFactor" inputMode="decimal" defaultValue={show(plan?.activityFactor ?? 1.4)} hint="1,40–1,69 sedentario · 1,70–1,99 activo · 2,00–2,40 muy activo (FAO)." />
            <Select label="Nivel para EER" name="eerLevel" defaultValue={plan?.method.split(":")[1] ?? "low"}>
              {Object.entries(EER_LEVELS).map(([k, l]) => <option key={k} value={k}>{l.label}</option>)}
            </Select>
          </div>
          {patient.sex === "FEMALE" && (
            <Select label="Embarazo y lactancia" name="lifeStage" defaultValue="auto">
              <option value="auto">Automático, según las fechas de la ficha</option>
              <option value="none">Sin suplemento</option>
              {Object.entries(LIFE_STAGES).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </Select>
          )}
          <CollapsibleCard title="Ejercicio por MET" defaultOpen={method === "MET"}>
            <div className="flex flex-col gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="grid gap-3 sm:grid-cols-4">
                  <Input label={`Actividad ${i + 1}`} name={`activity${i}`} maxLength={60} defaultValue={activities[i]?.name} />
                  <Input label="MET" name={`met${i}`} inputMode="decimal" defaultValue={show(activities[i]?.met)} />
                  <Input label="Minutos" name={`minutes${i}`} inputMode="numeric" defaultValue={show(activities[i]?.minutes)} />
                  <Input label="Veces por semana" name={`times${i}`} inputMode="numeric" defaultValue={show(activities[i]?.perWeek)} />
                </div>
              ))}
              <p className="text-text-muted">Gasto = MET × kg × horas, repartido entre los 7 días.</p>
            </div>
          </CollapsibleCard>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Ajuste diario" name="adjustmentKcal" unit="kcal" defaultValue={String(plan?.adjustmentKcal ?? 0)} hint="Negativo para perder peso." />
            <Input label="Peso objetivo" name="targetWeightKg" unit={unitOf("kg", system)} inputMode="decimal" defaultValue={show(plan?.targetWeightKg == null ? null : convert(plan.targetWeightKg, "kg", system))}
              hint={`IMC normal: ${num.format(convert(ref.bmiRange[0], "kg", system))}–${measure(ref.bmiRange[1], "kg", system)} · Robinson ${measure(ref.robinson, "kg", system)} · Devine ${measure(ref.devine, "kg", system)} · Hamwi ${measure(ref.hamwi, "kg", system)}`} />
            <Input label="Fibra" name="fiberG" unit="g" inputMode="decimal" defaultValue={show(plan?.fiberG)} />
            <Select label="Referencias de micronutrientes" name="referenceSource" defaultValue={plan?.referenceSource ?? sources[0]}>
              {sources.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
          <Select label="Reparto de macronutrientes" name="macroMode" defaultValue="pct">
            <option value="pct">En porcentaje de la energía</option>
            <option value="perKg">Proteína y grasa en g por kg (los hidratos completan)</option>
          </Select>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Hidratos" name="carbPct" unit="%" inputMode="decimal" defaultValue={show(plan?.carbPct ?? 45)} />
            <Input label="Proteína" name="proteinPct" unit="%" inputMode="decimal" defaultValue={show(plan?.proteinPct ?? 25)} />
            <Input label="Grasas" name="fatPct" unit="%" inputMode="decimal" defaultValue={show(plan?.fatPct ?? 30)} />
            <Input label="Proteína por kg" name="proteinPerKg" unit="g/kg" inputMode="decimal" />
            <Input label="Grasa por kg" name="fatPerKg" unit="g/kg" inputMode="decimal" />
          </div>
        </div>
</ActionForm>
      </Card>
    </>
  );
}
