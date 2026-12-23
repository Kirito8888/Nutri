import { ArrowDown, ArrowUp, Printer, Trash2, X } from "lucide-react";
import Link from "next/link";
import * as actions from "@/app/(pro)/plan-actions";
import { formatTime, today } from "@/lib/dates";
import { ageOn } from "@/lib/nutrition/equations";
import { getPatient } from "@/server/patients";
import { referencesFor } from "@/server/references";
import { NutrientAnalysis } from "./nutrient-analysis";
import { macroGrams } from "@/lib/nutrition/energy";
import { BASIS } from "@/lib/nutrition/equivalents";
import type { Values } from "@/lib/nutrition/nutrients";
import { kcal, num } from "@/lib/text";
import { bitsOf, maskLabel, WEEKDAYS } from "@/lib/week";
import { energyPlans } from "@/server/energy";
import { listEquivalentLists } from "@/server/lists";
import { db } from "@/server/db";
import { getPlan, listOtherPlans, listTemplates, mealSources, toView } from "@/server/plans";
import { SortableList } from "./sortable-list";
import { ActionForm } from "./action-form";
import { ConfirmDelete } from "./confirm-button";
import { FoodPicker } from "./food-picker";
import { Button, IconButton } from "./ui/button";
import { cn } from "./ui/cn";
import { Checkbox, Input, Select, Textarea } from "./ui/field";
import { NutrientMeter } from "./ui/nutrition";
import { Card, CollapsibleCard } from "./ui/surface";

type Target = { kcal: number; carbPct: number; proteinPct: number; fatPct: number } | null;

const macroLine = (v: Values) =>
  [["P", v.protein], ["H", v.carbohydrate], ["G", v.fat]].map(([k, n]) => `${k} ${n === null ? "?" : num.format(n as number)} g`).join(" · ");
const energy = (v: Values) => (v.energy_kcal === null ? "sin dato" : `${kcal.format(v.energy_kcal)} kcal`);

function BasisSelect() {
  return (
    <div className="w-40">
      <Select label="Igualar" name="basis" defaultValue="ENERGY">
        {Object.entries(BASIS).map(([k, b]) => <option key={k} value={k}>{b.label}</option>)}
      </Select>
    </div>
  );
}

// Cuánto se desvía la alternativa del original en lo que no se ha igualado.
function drift(a: Values, b: Values) {
  const parts = ([["energy_kcal", "kcal"], ["protein", "P"], ["carbohydrate", "H"], ["fat", "G"]] as const).flatMap(([c, label]) => {
    if (a[c] == null || b[c] == null) return [];
    const d = Math.round(b[c]! - a[c]!);
    return d === 0 ? [] : [`${d > 0 ? "+" : "−"}${Math.abs(d)} ${label}`];
  });
  return parts.join(" ") || "igual en todo";
}

function MealFields({ name, time, notes }: { name?: string; time?: string; notes?: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
      <Input label="Nombre" name="name" defaultValue={name} maxLength={60} required />
      <Input label="Hora" name="time" type="time" defaultValue={time} required />
      <div className="sm:col-span-2"><Textarea label="Indicaciones" name="notes" rows={2} defaultValue={notes} /></div>
    </div>
  );
}

// Editor de un plan o de una plantilla. `grupo` es el grupo de días que se está viendo.
export async function PlanEditor({ professionalId, planId, base, group, target, children }: {
  professionalId: string;
  planId: string;
  base: string;
  group?: string;
  target: Target;
  children?: React.ReactNode;
}) {
  const plan = toView(await getPlan(professionalId, planId));
  const [lists, templates, others] = await Promise.all([
    listEquivalentLists(professionalId),
    listTemplates(professionalId),
    plan.patientId ? listOtherPlans(professionalId, plan.patientId) : Promise.resolve([]),
  ]);
  const day = plan.days.find((d) => d.id === group) ?? plan.days[0]!;
  const targets = plan.patientId ? await energyPlans(professionalId, plan.patientId) : [];
  const own = targets.find((t) => t.id === day.energyPlanId);
  const chosen = own ? { kcal: own.targetKcal, carbPct: own.carbPct, proteinPct: own.proteinPct, fatPct: own.fatPct } : target;
  const goal = chosen && { kcal: chosen.kcal, ...macroGrams(chosen.kcal, chosen) };
  const patient = plan.patientId ? await getPatient(professionalId, plan.patientId) : null;
  const source = (own ?? targets[0])?.referenceSource ?? "UE 1169/2011";
  const references = await referencesFor(professionalId, patient?.sex ?? "FEMALE", patient ? ageOn(patient.birthDate, today()) : 30, source);
  const covered = plan.days.reduce((m, d) => m | d.mask, 0);
  const sources = [
    ...templates.filter((t) => t.id !== plan.id).map((t) => ({ id: t.id, label: `Plantilla: ${t.name}` })),
    ...others.map((p) => ({ id: p.id, label: `Plan de ${p.patient!.name}` })),
  ];
  const sections = (await db.professional.findUniqueOrThrow({ where: { id: professionalId } })).mealSections as string[];
  const otherMeals = await mealSources(professionalId, plan.id);
  const lines = day.meals.flatMap((m) => m.items.map((i) => i.options[0]!));
  const top = (code: keyof Values) => lines.filter((l) => (l.nutrients[code] ?? 0) > 0).sort((a, b) => b.nutrients[code]! - a.nutrients[code]!).slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Días del plan" className="flex flex-wrap gap-2">
        {plan.days.map((d) => (
          <Link key={d.id} href={`${base}?grupo=${d.id}`} aria-current={d.id === day.id ? "page" : undefined}
            className={cn("flex h-10 items-center rounded-pill border px-4 font-semibold", d.id === day.id ? "border-accent bg-accent-soft text-accent" : "border-border-input bg-surface")}>
            {maskLabel(d.mask)}
          </Link>
        ))}
      </nav>
      {covered !== 127 && <p className="text-warning">Sin plan: {bitsOf(127 & ~covered).map((i) => WEEKDAYS[i]).join(", ")}.</p>}

      <CollapsibleCard key={`days-${day.id}`} title="Repartir la semana">
        <ActionForm action={actions.changeDays.bind(null, day.id)} submit="Aplicar">
<div key={`${day.id}-${day.mask}`} className="contents">
          <fieldset className="flex flex-wrap gap-x-4">
            <legend className="mb-1 font-semibold">Días</legend>
            {WEEKDAYS.map((name, i) => <Checkbox key={name} label={name} name="weekday" value={i} defaultChecked={!!(day.mask & (1 << i))} />)}
          </fieldset>
          <Select label="Qué hacer" name="mode" defaultValue="split">
            <option value="split">Crear una versión aparte para los días marcados, copiando esta</option>
            <option value="set">Usar esta versión en los días marcados</option>
          </Select>
        </div>
</ActionForm>
      </CollapsibleCard>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_var(--spacing-aside)]">
        <div className="flex min-w-0 flex-col gap-4">
          {day.meals.map((meal) => (
            <Card key={meal.id} title={meal.name} action={<span className="text-right text-text-muted">{formatTime(meal.timeMin)} · {energy(meal.totals)}<span className="block text-xs">{macroLine(meal.totals)}</span></span>}>
              {meal.notes && <p className="mb-2 break-words whitespace-pre-wrap text-text-muted">{meal.notes}</p>}
              {meal.items.length > 0 && (
                <SortableList ids={meal.items.map((i) => i.id)} action={actions.reorderItem} className="mb-3 divide-y divide-border">
                  {meal.items.map((item, index) => {
                    const [first, ...alternatives] = item.options;
                    return (
                      <li key={item.id} data-item={item.id} draggable className="py-2">
                        {item.section && <p className="text-xs font-semibold text-text-muted">{item.section}</p>}
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold break-words">{first!.name}</p>
                            <p className="text-text-muted">{first!.label} · {energy(first!.nutrients)}</p>
                          </div>
                          <IconButton label={`Subir ${first!.name}`} type="submit" form={`up-${item.id}`} disabled={index === 0}><ArrowUp aria-hidden className="size-4" /></IconButton>
                          <IconButton label={`Bajar ${first!.name}`} type="submit" form={`down-${item.id}`} disabled={index === meal.items.length - 1}><ArrowDown aria-hidden className="size-4" /></IconButton>
                          <IconButton label={`Quitar ${first!.name} de ${meal.name}`} type="submit" form={`del-${item.id}`}><Trash2 aria-hidden className="size-4" /></IconButton>
                        </div>
                        {alternatives.map((o) => (
                          <p key={o.optionId} className="flex items-center gap-1 break-words">
                            <span className="min-w-0"><strong>o</strong> {o.label} de {o.name}{o.basis && <span className="text-text-muted"> (igual {BASIS[o.basis].label} · {drift(first!.nutrients, o.nutrients)})</span>}</span>
                            <IconButton label={`Quitar la alternativa ${o.name}`} type="submit" form={`rm-${o.optionId}`}><X aria-hidden className="size-4" /></IconButton>
                          </p>
                        ))}
                        {alternatives.map((o) => <form key={o.optionId} id={`rm-${o.optionId}`} action={actions.removeOption.bind(null, o.optionId)} />)}
                        <form id={`up-${item.id}`} action={actions.moveItem.bind(null, item.id, -1)} />
                        <form id={`down-${item.id}`} action={actions.moveItem.bind(null, item.id, 1)} />
                        <form id={`del-${item.id}`} action={actions.removeItem.bind(null, item.id)} />
                        <details>
                          <summary className="py-1 text-accent">Cambiar cantidad o alternativas<span className="sr-only"> de {first!.name}</span></summary>
                          <div className="flex flex-col gap-3 rounded-md bg-surface-muted p-3">
                            <ActionForm action={actions.setQuantity.bind(null, item.id)} submit="Guardar cambios" variant="secondary" size="sm">
<div key={`${first!.quantity}-${first!.name}`} className="contents">
                              <div className="grid gap-3 sm:grid-cols-[auto_1fr]">
                                <Input label={first!.recipeId ? "Raciones" : first!.measureId ? "Número de medidas" : "Gramos"} name="quantity" inputMode="decimal" defaultValue={String(first!.quantity).replace(".", ",")} />
                                <Input label="Nombre que verá el paciente" name="displayName" defaultValue={first!.name} maxLength={120} />
                              </div>
                            </div>
</ActionForm>
                            {sections.length > 0 && (
                              <ActionForm action={actions.changeSection.bind(null, item.id)} submit="Guardar sección" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
<div key={item.section ?? ""} className="contents">
                                <div className="min-w-40 flex-1">
                                  <Select label="Sección" name="section" defaultValue={item.section ?? ""}>
                                    <option value="">Sin sección</option>
                                    {sections.map((s) => <option key={s} value={s}>{s}</option>)}
                                  </Select>
                                </div>
                              </div>
</ActionForm>
                            )}
                            {alternatives.length > 0 && (
                              <ActionForm action={actions.recalc.bind(null, item.id)} submit="Recalcular alternativas" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
                                <BasisSelect />
                              </ActionForm>
                            )}
                            <FoodPicker action={actions.addAlternative.bind(null, item.id)} label="Alternativa equivalente" submit="Añadir alternativa"><BasisSelect /></FoodPicker>
                            {lists.length > 0 && (
                              <ActionForm action={actions.addFromList.bind(null, item.id)} submit="Añadir la lista entera" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
                                <div className="min-w-40 flex-1">
                                  <Select label="Desde una lista" name="listId">{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select>
                                </div>
                                <BasisSelect />
                              </ActionForm>
                            )}
                          </div>
                        </details>
                      </li>
                    );
                  })}
                </SortableList>
              )}
              <FoodPicker action={actions.addLine.bind(null, meal.id)} label={`Añadir a ${meal.name}`} quantity recipes />
              {(lists.length > 0 || otherMeals.length > 0) && (
                <details className="mt-2">
                  <summary className="py-1 text-accent">Añadir un grupo o copiar una comida<span className="sr-only"> en {meal.name}</span></summary>
                  <div className="flex flex-col gap-3 rounded-md bg-surface-muted p-3">
                    {lists.length > 0 && (
                      <ActionForm action={actions.addGroup.bind(null, meal.id)} submit="Añadir grupo" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
                        <div className="min-w-40 flex-1"><Select label="Grupo o lista" name="listId">{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></div>
                        <div className="w-28"><Input label="Gramos" name="grams" inputMode="decimal" defaultValue="100" /></div>
                        <BasisSelect />
                      </ActionForm>
                    )}
                    {otherMeals.length > 0 && (
                      <ActionForm action={actions.copyMealFrom.bind(null, meal.id)} submit="Copiar aquí" variant="secondary" size="sm" className="flex flex-wrap items-end gap-2">
                        <div className="min-w-48 flex-1"><Select label="Comida de origen" name="sourceMealId">{otherMeals.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}</Select></div>
                      </ActionForm>
                    )}
                  </div>
                </details>
              )}
              <details className="mt-2">
                <summary className="py-1 text-accent">Editar la comida<span className="sr-only"> {meal.name}</span></summary>
                <div className="flex flex-col gap-3 rounded-md bg-surface-muted p-3">
                  <ActionForm action={actions.saveMeal.bind(null, day.id, meal.id)} submit="Guardar comida" variant="secondary" size="sm">
                    <MealFields name={meal.name} time={formatTime(meal.timeMin)} notes={meal.notes ?? ""} />
                  </ActionForm>
                  <div className="flex items-center gap-2">
                    <span className="text-danger">Borrar la comida y sus alimentos</span>
                    <ConfirmDelete label={`Borrar ${meal.name}`} action={actions.removeMeal.bind(null, meal.id)} />
                  </div>
                </div>
              </details>
            </Card>
          ))}
          <CollapsibleCard title="Añadir una comida">
            <ActionForm action={actions.saveMeal.bind(null, day.id, null)} submit="Añadir comida" variant="secondary">
              <MealFields />
            </ActionForm>
          </CollapsibleCard>
        </div>

        <div className="flex flex-col gap-4">
          <Card title={`Análisis: ${maskLabel(day.mask)}`}>
            <div className="flex flex-col gap-4">
              <NutrientMeter label="Energía" value={day.totals.energy_kcal} target={goal ? Math.round(goal.kcal) : undefined} unit="kcal" series="energy" />
              <NutrientMeter label="Proteína" value={day.totals.protein} target={goal ? Math.round(goal.protein) : undefined} unit="g" series="protein" />
              <NutrientMeter label="Hidratos" value={day.totals.carbohydrate} target={goal ? Math.round(goal.carbohydrate) : undefined} unit="g" series="carbs" />
              <NutrientMeter label="Grasas" value={day.totals.fat} target={goal ? Math.round(goal.fat) : undefined} unit="g" series="fat" />
              <NutrientMeter label="Fibra" value={day.totals.fiber} target={(own ?? targets[0])?.fiberG ?? undefined} unit="g" series="fiber" />
              {targets.length > 1 && (
                <ActionForm action={actions.changeDayTarget.bind(null, day.id)} submit="Usar este objetivo" variant="secondary" size="sm">
<div key={`${day.id}-${day.energyPlanId}`} className="contents">
                  <Select label="Objetivo de estos días" name="energyPlanId" defaultValue={day.energyPlanId ?? ""}>
                    <option value="">El general</option>
                    {targets.map((t) => <option key={t.id} value={t.id}>{t.name}: {kcal.format(t.targetKcal)} kcal</option>)}
                  </Select>
                </div>
</ActionForm>
              )}
              {plan.patientId && !target && <p className="text-text-muted">Sin objetivo: calcúlalo en Planificación.</p>}
              <NutrientAnalysis lines={lines.map((l) => l.nutrients)} meals={day.meals.filter((m) => m.items.length).map((m) => ({ name: m.name, lines: m.items.map((i) => i.options[0]!.nutrients) }))} references={references} source={source} />
              <details>
                <summary className="text-accent">Qué alimentos aportan más</summary>
                {([["energy_kcal", "Energía", "kcal"], ["protein", "Proteína", "g"], ["carbohydrate", "Hidratos", "g"], ["fat", "Grasas", "g"]] as const).map(([code, label, unit]) => (
                  <div key={code} className="mt-2">
                    <p className="font-semibold">{label}</p>
                    <ul className="text-text-muted">{top(code).map((l) => <li key={l.optionId}>{l.name}: {num.format(l.nutrients[code]!)} {unit}</li>)}</ul>
                  </div>
                ))}
              </details>
              <Link href={`/imprimir/plan/${plan.id}`} className="flex items-center gap-2 font-semibold text-accent"><Printer aria-hidden className="size-4" />Imprimir o guardar PDF</Link>
            </div>
          </Card>
          {children}
          {sources.length > 0 && (
            <CollapsibleCard title="Importar un plan">
              <ActionForm action={actions.importPlan.bind(null, plan.id)} submit="Importar" variant="secondary">
                <Select label="Origen" name="sourceId">{sources.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</Select>
                <Select label="Dónde" name="dayId" defaultValue="">
                  <option value="">En todo el plan</option>
                  <option value={day.id}>Solo en {maskLabel(day.mask)}</option>
                </Select>
                <Select label="Cómo" name="mode" defaultValue="append">
                  <option value="append">Sumar a lo que ya hay</option>
                  <option value="replace">Sustituir todo el plan actual</option>
                </Select>
              </ActionForm>
            </CollapsibleCard>
          )}
          <CollapsibleCard title="Guardar como plantilla">
            <ActionForm action={actions.saveTemplate.bind(null, plan.id)} submit="Guardar plantilla" variant="secondary">
              <Input label="Nombre de la plantilla" name="name" maxLength={80} required />
            </ActionForm>
          </CollapsibleCard>
        </div>
      </div>
    </div>
  );
}
