import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FoodPicker } from "@/components/food-picker";
import { PhotoInput } from "@/components/photo-input";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { formatDay, formatTime, today, isDay } from "@/lib/dates";
import { num } from "@/lib/text";
import { loggable, mealsOn, plannedMeals } from "@/server/diary";
import { requirePatient } from "@/server/session";
import { addEatenFood, removeDiaryMeal, saveDiaryMeal } from "../../../actions";

export const metadata = { title: "Apuntar comida · Racio" };

export default async function DiaryMealPage({ params, searchParams }: { params: Promise<{ comida: string }>; searchParams: Promise<{ dia?: string }> }) {
  const patient = await requirePatient();
  const mealId = (await params).comida.replace(/^x-/, "extra:");
  const day = (await searchParams).dia ?? today();
  if (!patient.canLogDiary || !isDay(day) || !loggable(day)) notFound();
  const [planned, entries] = await Promise.all([plannedMeals(patient.id, day), mealsOn(patient.id, day)]);
  const meal = planned.find((m) => m.id === mealId);
  const entry = entries.find((e) => e.plannedMealId === mealId);
  if (!meal && !entry) notFound();
  const name = meal?.name ?? entry!.name;
  const kept = entry?.items.filter((i) => i.change !== "ADDED") ?? [];
  const extras = entry?.items.filter((i) => i.change === "ADDED") ?? [];
  const logged = kept.length > 0;
  const submit = (status: string, label: string) => <Button type="submit" name="status" value={status} variant="secondary" size="sm">{label}</Button>;

  return (
    <>
      <p><Link href={`/mi/diario?dia=${day}`} className="text-accent underline">Diario</Link></p>
      <h1 className="text-xl break-words">{name}</h1>
      <p className="text-text-muted">{formatDay(day)} · {formatTime(meal?.timeMin ?? entry!.timeMin)}</p>
      <Card title="Qué has comido">
        <ActionForm action={saveDiaryMeal.bind(null, day, mealId, meal?.items.length ?? 0)} submit="Guardar">
<div key={entry?.updatedAt.toISOString() ?? "new"} className="contents">
          {/* El primer botón es el que pulsa Intro: debe guardar lo escrito. */}
          <button type="submit" name="status" value="EATEN" tabIndex={-1} aria-hidden className="sr-only">Guardar</button>
          {meal?.items.map((item, i) => {
            const before = logged ? kept[i] : undefined;
            const picked = before ? (before.change === "NOT_EATEN" ? -1 : Math.max(0, item.options.findIndex((o) => o.name === before.name))) : 0;
            const value = (o: number) => `${o}:${item.options[o]?.grams ?? 0}`;
            const grams = before && picked >= 0 && before.grams !== item.options[picked]!.grams ? num.format(before.grams) : "";
            return (
              <div key={item.id} className="flex flex-col gap-2">
                <Select label={`Alimento ${i + 1}`} name={`choice-${i}`} defaultValue={picked === -1 ? "-1:0" : value(picked)}>
                  {item.options.map((o, n) => <option key={n} value={value(n)}>{o.label} de {o.name}</option>)}
                  <option value="-1:0">No lo he comido</option>
                </Select>
                <Input label={`Otra cantidad del alimento ${i + 1}`} name={`grams-${i}`} inputMode="decimal" unit="g" defaultValue={grams} hint="Déjalo vacío si has tomado lo previsto." />
              </div>
            );
          })}
          {extras.map((x) => (
            <div key={x.id} className="grid grid-cols-[1fr_auto] items-end gap-2">
              <p className="min-w-0 py-2 break-words">{x.name} <span className="text-text-muted">(añadido)</span></p>
              <input type="hidden" name="extraBefore" value={x.grams} />
              <div className="w-32"><Input label={`Gramos de ${x.name}`} name="extra" inputMode="decimal" unit="g" defaultValue={num.format(x.grams)} hint="0 lo quita" /></div>
            </div>
          ))}
          <Textarea label="Comentario" name="comment" maxLength={500} defaultValue={entry?.comment ?? ""} />
          <PhotoInput label={entry?.photoFileId ? "Cambiar la foto" : "Foto (opcional)"} name="photo" />
          <div className="flex flex-wrap gap-2">
            {meal && submit("AS_PLANNED", "Según el plan")}
            {meal && submit("SKIPPED", "La he saltado")}
            {submit("PHOTO_ONLY", "Apuntar solo la foto")}
          </div>
        </div>
</ActionForm>
      </Card>
      <Card title="Algo que no estaba">
        <FoodPicker action={addEatenFood.bind(null, day, mealId)} label="Alimento" quantity />
      </Card>
      {entry && (
        <div className="flex items-center gap-2">
          <span className="text-danger">Borrar lo apuntado</span>
          <ConfirmDelete label={`Borrar lo apuntado en ${name}`} action={removeDiaryMeal.bind(null, entry.id, day)} />
        </div>
      )}
    </>
  );
}
