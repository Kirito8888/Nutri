import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FoodPicker } from "@/components/food-picker";
import { Input, Select } from "@/components/ui/field";
import { Badge, Card } from "@/components/ui/surface";
import Link from "next/link";
import { listEquivalentLists } from "@/server/lists";
import { requireProfessional } from "@/server/session";
import { changeListGrams, dropList, dropListItem, newList, newListItem } from "../plan-actions";

export const metadata = { title: "Equivalentes · Racio" };

export default async function ListsPage() {
  const pro = await requireProfessional();
  const lists = await listEquivalentLists(pro.id);
  return (
    <>
      <h1 className="text-xl">Listas de equivalentes</h1>
      <p className="text-text-muted">Agrupa alimentos intercambiables. En el plan, las cantidades se calculan al igualar energía o un macronutriente.</p>
      <Card title="Nueva lista">
        <ActionForm action={newList} submit="Crear lista" className="flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1"><Input label="Nombre" name="name" maxLength={80} required /></div>
          <div className="w-56">
            <Select label="Tipo" name="kind" defaultValue="EQUIVALENTS">
              <option value="EQUIVALENTS">Equivalentes</option>
              <option value="FOOD_GROUP">Grupo de alimentos</option>
            </Select>
          </div>
        </ActionForm>
      </Card>
      {lists.map((l) => (
        <Card key={l.id} title={l.name} action={<span className="flex items-center gap-2">{l.kind === "FOOD_GROUP" && <Badge>Grupo</Badge>}<Link href={`/imprimir/lista/${l.id}`} className="font-semibold text-accent">Imprimir</Link><ConfirmDelete label={`Borrar la lista ${l.name}`} action={dropList.bind(null, l.id)} /></span>}>
          <ul className="mb-3 divide-y divide-border">
            {l.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 py-1">
                <span className="min-w-0 flex-1 break-words">{i.food.name}</span>
                <ActionForm action={changeListGrams.bind(null, i.id)} submit="Guardar" variant="ghost" size="sm" className="flex items-end gap-1">
<div key={i.grams} className="contents">
                  <div className="w-24"><Input label="Gramos" name="grams" inputMode="decimal" defaultValue={String(i.grams).replace(".", ",")} /></div>
                </div>
</ActionForm>
                <ConfirmDelete label={`Quitar ${i.food.name} de ${l.name}`} action={dropListItem.bind(null, i.id)} />
              </li>
            ))}
          </ul>
          <FoodPicker action={newListItem.bind(null, l.id)} label={`Añadir a ${l.name}`} />
        </Card>
      ))}
    </>
  );
}
