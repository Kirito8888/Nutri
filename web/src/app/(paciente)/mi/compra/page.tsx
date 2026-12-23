import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { num } from "@/lib/text";
import { measure } from "@/lib/units";
import { shoppingLists } from "@/server/habits";
import { requirePatient } from "@/server/session";
import { addItem, dropShopping, newManualShopping, newShopping, toggleItem } from "../../habit-actions";

export const metadata = { title: "Compra · Racio" };

export default async function ShoppingPage() {
  const patient = await requirePatient();
  const lists = await shoppingLists(patient.id);
  return (
    <>
      <h1 className="text-xl">Lista de la compra</h1>
      <Card title="Crear desde mi plan">
        <ActionForm action={newShopping} submit="Crear lista" className="flex flex-wrap items-end gap-2">
          <div className="w-40"><Select label="Semanas" name="weeks">{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</Select></div>
        </ActionForm>
        <ActionForm action={newManualShopping} submit="Lista vacía" variant="secondary" className="mt-3 flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1"><Input label="O una lista propia" name="name" maxLength={60} required /></div>
        </ActionForm>
      </Card>
      {lists.map((l) => (
        <Card key={l.id} title={l.name} action={<ConfirmDelete label={`Borrar la lista ${l.name}`} action={dropShopping.bind(null, l.id)} />}>
          <ul className="mb-3 divide-y divide-border">
            {l.items.map((i) => (
              <li key={i.id}>
                <form action={toggleItem.bind(null, i.id)}>
                  <button type="submit" aria-pressed={!!i.doneAt} className="flex min-h-10 w-full items-center justify-between gap-3 text-left aria-pressed:text-text-muted aria-pressed:line-through">
                    <span className="min-w-0 break-words">{i.name}</span>
                    {i.gramsMin !== null && <span className="shrink-0 tabular-nums">{patient.units === "imperial" ? measure(i.gramsMin, "g", "imperial") : i.gramsMin >= 1000 ? `${num.format(i.gramsMin / 1000)} kg` : `${i.gramsMin} g`}</span>}
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <ActionForm action={addItem.bind(null, l.id)} submit="Añadir" variant="secondary" size="sm" className="flex items-end gap-2">
            <div className="flex-1"><Input label="Otro producto" name="name" maxLength={80} required /></div>
          </ActionForm>
        </Card>
      ))}
    </>
  );
}
