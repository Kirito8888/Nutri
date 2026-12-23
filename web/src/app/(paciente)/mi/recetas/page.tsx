import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { normalize } from "@/lib/text";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";

export const metadata = { title: "Recetas · Racio" };

export default async function MyRecipesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const patient = await requirePatient();
  const { q = "" } = await searchParams;
  const all = Object.entries((await currentPublication(patient.id))?.snapshot.recipes ?? {});
  const list = all.filter(([, r]) => normalize([r.name, ...r.ingredients.map((i) => i.name)].join(" ")).includes(normalize(q)));
  return (
    <>
      <h1 className="text-xl">Recetas de mi plan</h1>
      <form role="search" className="flex items-end gap-2">
        <div className="flex-1"><Input label="Buscar por nombre o ingrediente" name="q" type="search" defaultValue={q} /></div>
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      <Card>
        {!list.length && <p className="text-text-muted">{all.length ? "Ninguna coincide." : "Tu plan no incluye recetas."}</p>}
        <ul className="divide-y divide-border">
          {list.map(([id, r]) => <li key={id}><Link href={`/mi/recetas/${id}`} className="flex min-h-12 items-center font-semibold break-words hover:text-accent">{r.name}</Link></li>)}
        </ul>
      </Card>
    </>
  );
}
