import { CATALOG, MAIN } from "@/lib/nutrition/nutrients";
import { Checkbox, Input } from "./ui/field";
import { CollapsibleCard } from "./ui/surface";

type Food = { name: string; group: string | null; kind: string; per100g: Record<string, number | null> };
const show = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));

// Campos de un alimento, por 100 g. Lo que se deja en blanco queda como «sin dato».
export function FoodFields({ food }: { food?: Food }) {
  const field = ([code, name, unit]: (typeof CATALOG)[number]) => <Input key={code} label={name} name={code} unit={unit} inputMode="decimal" defaultValue={show(food?.per100g[code])} />;
  const isMain = (code: string) => (MAIN as readonly string[]).includes(code);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2"><Input label="Nombre" name="name" maxLength={200} required defaultValue={food?.name} /></div>
        <Input label="Grupo" name="group" maxLength={80} defaultValue={food?.group ?? ""} />
        {CATALOG.filter((n) => isMain(n[0])).map(field)}
      </div>
      <CollapsibleCard title="Vitaminas, minerales y otros">
        <div className="grid gap-4 sm:grid-cols-3">{CATALOG.filter((n) => !isMain(n[0])).map(field)}</div>
      </CollapsibleCard>
      <Checkbox label="Es un suplemento" name="supplement" defaultChecked={food?.kind === "SUPPLEMENT"} />
    </>
  );
}
