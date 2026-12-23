import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FoodFields } from "@/components/food-fields";
import { FoodImport } from "@/components/food-import";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Badge, Card, CollapsibleCard } from "@/components/ui/surface";
import { INFO, NUTRIENTS } from "@/lib/nutrition/nutrients";
import { kcal, num } from "@/lib/text";
import { listFoodSources } from "@/server/food-import";
import { listFoods, type FoodSort } from "@/server/foods";
import { requireProfessional } from "@/server/session";
import { dropFoodSource, newFood, removeFood } from "../plan-actions";

export const metadata = { title: "Alimentos · Racio" };

const show = (v: number | null, unit = "g") => (v === null ? "sin dato" : `${unit === "g" ? num.format(v) : kcal.format(v)} ${unit}`);

export default async function FoodsPage({ searchParams }: { searchParams: Promise<{ q?: string; orden?: string; base?: string }> }) {
  const pro = await requireProfessional();
  const { q = "", orden = "name", base = "" } = await searchParams;
  const sort = (orden === "name" || (NUTRIENTS as string[]).includes(orden) ? orden : "name") as FoodSort;
  const [foods, sources] = await Promise.all([listFoods(pro.id, q, sort, { sourceId: base || undefined }), listFoodSources(pro.id)]);
  return (
    <>
      <h1 className="text-xl">Alimentos</h1>
      <p className="text-text-muted">Valores por 100 g. Incluye alimentos de USDA y productos envasados de Open Food Facts; los del catálogo de ejemplo son aproximados.</p>
      <CollapsibleCard title="Crear un alimento o suplemento">
        <ActionForm action={newFood} submit="Crear">
          <FoodFields />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Medida casera" name="measureName" placeholder="rebanada" />
            <Input label="Gramos de la medida" name="measureGrams" unit="g" inputMode="decimal" />
          </div>
        </ActionForm>
      </CollapsibleCard>
      <CollapsibleCard title="Bases de composición">
        <ul className="mb-4 divide-y divide-border">
          {sources.filter((s) => s._count.foods > 0).map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{s.name} {s.version}</p>
                <p className="break-words text-text-muted">{s._count.foods} alimentos · {s.license} · {s.attribution}</p>
              </div>
              {!s.code.startsWith("comun:") && <ConfirmDelete label={`Retirar la base ${s.name}`} action={dropFoodSource.bind(null, s.id)} />}
            </li>
          ))}
        </ul>
        <FoodImport />
      </CollapsibleCard>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><Input label="Buscar" name="q" type="search" defaultValue={q} /></div>
        <div className="w-48">
          <Select label="Base" name="base" defaultValue={base}>
            <option value="">Todas</option>
            <option value="propios">Mis alimentos</option>
            <option value="ejemplo">Catálogo de ejemplo</option>
            {sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <div className="w-48">
          <Select label="Ordenar por" name="orden" defaultValue={sort}>
            <option value="name">Nombre</option>
            {NUTRIENTS.map((c) => <option key={c} value={c}>{INFO[c].name}</option>)}
          </Select>
        </div>
        <Button type="submit" variant="secondary">Aplicar</Button>
      </form>
      <Card>
        {!foods.length && <p className="text-text-muted">Ningún alimento coincide.</p>}
        <ul className="divide-y divide-border">
          {foods.map((f) => (
            <li key={f.id} className="flex items-start gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">
                  <Link href={`/alimentos/${f.id}`} className="hover:text-accent">{f.name}</Link> {f.own && <Badge tone="info">Propio</Badge>} {f.kind === "SUPPLEMENT" && <Badge>Suplemento</Badge>} {f.source && <Badge>{f.source}</Badge>}
                </p>
                <p className="text-text-muted">{show(f.per100g.energy_kcal, "kcal")} · P {show(f.per100g.protein)} · H {show(f.per100g.carbohydrate)} · G {show(f.per100g.fat)} · Fibra {show(f.per100g.fiber)}
                  {sort !== "name" && !["energy_kcal", "protein", "carbohydrate", "fat", "fiber"].includes(sort) && ` · ${INFO[sort].name} ${f.per100g[sort] === null ? "sin dato" : `${num.format(f.per100g[sort]!)} ${INFO[sort].unit}`}`}</p>
                {f.measures.length > 0 && <p className="text-text-muted">{f.measures.map((m) => `${m.name}: ${num.format(m.grams)} g`).join(" · ")}</p>}
              </div>
              {f.own && <ConfirmDelete label={`Retirar ${f.name}`} action={removeFood.bind(null, f.id)} />}
            </li>
          ))}
        </ul>
        {foods.length === 100 && <p className="mt-3 text-text-muted">Se muestran 100: afina la búsqueda para ver otros.</p>}
      </Card>
    </>
  );
}
