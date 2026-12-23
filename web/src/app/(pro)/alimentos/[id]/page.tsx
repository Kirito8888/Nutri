import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FoodFields } from "@/components/food-fields";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { INFO, NUTRIENTS } from "@/lib/nutrition/nutrients";
import { num } from "@/lib/text";
import { NotFound } from "@/server/errors";
import { getFood } from "@/server/foods";
import { requireProfessional } from "@/server/session";
import { dropMeasure, editFood, newMeasure } from "../../plan-actions";

export const metadata = { title: "Alimento · Racio" };

export default async function FoodPage({ params }: { params: Promise<{ id: string }> }) {
  const pro = await requireProfessional();
  const { id } = await params;
  const food = await getFood(pro.id, id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  return (
    <>
      <p><Link href="/alimentos" className="text-accent underline">Alimentos</Link></p>
      <h1 className="text-xl break-words">{food.name}</h1>
      <p className="text-text-muted">{[food.group, food.source].filter(Boolean).join(" · ") || "Valores por 100 g"}</p>
      {food.own ? (
        <Card title="Editar">
          <ActionForm action={editFood.bind(null, food.id)} submit="Guardar alimento">
            <FoodFields food={food} />
          </ActionForm>
          <p className="mt-2 text-text-muted">Los planes ya publicados conservan los valores anteriores.</p>
        </Card>
      ) : (
        <Card title="Composición por 100 g">
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {NUTRIENTS.map((c) => (
              <div key={c} className="flex justify-between gap-3 border-b border-border py-1">
                <dt>{INFO[c].name}</dt>
                <dd className="tabular-nums">{food.per100g[c] === null ? <span className="text-text-muted">sin dato</span> : `${num.format(food.per100g[c]!)} ${INFO[c].unit}`}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}
      <Card title="Medidas caseras">
        {!food.measures.length && <p className="text-text-muted">Sin medidas.</p>}
        <ul className="divide-y divide-border">
          {food.measures.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-3 py-1">
              <span>{m.name}: {num.format(m.grams)} g</span>
              {food.own && <ConfirmDelete label={`Quitar la medida ${m.name}`} action={dropMeasure.bind(null, m.id)} />}
            </li>
          ))}
        </ul>
        {food.own && (
          <ActionForm action={newMeasure.bind(null, food.id)} submit="Añadir medida" variant="secondary" size="sm" className="mt-3 flex flex-wrap items-end gap-2">
            <Input label="Nombre de la medida" name="name" required />
            <Input label="Gramos" name="grams" unit="g" inputMode="decimal" required />
          </ActionForm>
        )}
      </Card>
    </>
  );
}
