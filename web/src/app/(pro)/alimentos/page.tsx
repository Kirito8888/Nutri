import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { Badge, Card, CollapsibleCard } from "@/components/ui/surface";
import { kcal, num } from "@/lib/text";
import { listFoods, type FoodSort } from "@/server/foods";
import { requireProfessional } from "@/server/session";
import { newFood, newMeasure, removeFood } from "../plan-actions";

export const metadata = { title: "Alimentos · Racio" };

const SORTS: Record<FoodSort, string> = { name: "Nombre", energy_kcal: "Energía", protein: "Proteína", carbohydrate: "Hidratos", fat: "Grasas", fiber: "Fibra" };
const show = (v: number | null, unit = "g") => (v === null ? "sin dato" : `${unit === "g" ? num.format(v) : kcal.format(v)} ${unit}`);

export default async function FoodsPage({ searchParams }: { searchParams: Promise<{ q?: string; orden?: string }> }) {
  const pro = await requireProfessional();
  const { q = "", orden = "name" } = await searchParams;
  const sort = (orden in SORTS ? orden : "name") as FoodSort;
  const foods = await listFoods(pro.id, q, sort);
  return (
    <>
      <h1 className="text-xl">Alimentos</h1>
      <p className="text-text-muted">Valores por 100 g. Los del catálogo común son de ejemplo: no los uses en consulta.</p>
      <CollapsibleCard title="Crear un alimento o suplemento">
        <ActionForm action={newFood} submit="Crear">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3"><Input label="Nombre" name="name" maxLength={120} required /></div>
            <Input label="Energía" name="energy_kcal" unit="kcal" inputMode="decimal" />
            <Input label="Proteína" name="protein" unit="g" inputMode="decimal" />
            <Input label="Hidratos" name="carbohydrate" unit="g" inputMode="decimal" />
            <Input label="Grasas" name="fat" unit="g" inputMode="decimal" />
            <Input label="Fibra" name="fiber" unit="g" inputMode="decimal" />
            <Input label="Medida casera" name="measureName" placeholder="rebanada" />
            <Input label="Gramos de la medida" name="measureGrams" unit="g" inputMode="decimal" />
          </div>
          <Checkbox label="Es un suplemento" name="supplement" />
        </ActionForm>
      </CollapsibleCard>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><Input label="Buscar" name="q" type="search" defaultValue={q} /></div>
        <div className="w-40"><Select label="Ordenar por" name="orden" defaultValue={sort}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
        <Button type="submit" variant="secondary">Aplicar</Button>
      </form>
      <Card>
        {!foods.length && <p className="text-text-muted">Ningún alimento coincide.</p>}
        <ul className="divide-y divide-border">
          {foods.map((f) => (
            <li key={f.id} className="py-2">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold break-words">{f.name} {f.own && <Badge tone="info">Propio</Badge>} {f.kind === "SUPPLEMENT" && <Badge>Suplemento</Badge>}</p>
                  <p className="text-text-muted">{show(f.per100g.energy_kcal, "kcal")} · P {show(f.per100g.protein)} · H {show(f.per100g.carbohydrate)} · G {show(f.per100g.fat)} · Fibra {show(f.per100g.fiber)}</p>
                  {f.measures.length > 0 && <p className="text-text-muted">{f.measures.map((m) => `${m.name}: ${num.format(m.grams)} g`).join(" · ")}</p>}
                  {f.own && (
                    <details>
                      <summary className="text-accent">Añadir medida casera<span className="sr-only"> a {f.name}</span></summary>
                      <ActionForm action={newMeasure.bind(null, f.id)} submit="Añadir medida" variant="secondary" size="sm" className="mt-2 flex flex-wrap items-end gap-2">
                        <Input label="Nombre de la medida" name="name" required />
                        <Input label="Gramos" name="grams" unit="g" inputMode="decimal" required />
                      </ActionForm>
                    </details>
                  )}
                </div>
                {f.own && <ConfirmDelete label={`Retirar ${f.name}`} action={removeFood.bind(null, f.id)} />}
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
