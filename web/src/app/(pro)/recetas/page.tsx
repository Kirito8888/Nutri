import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Card, CollapsibleCard } from "@/components/ui/surface";
import { kcal } from "@/lib/text";
import { listRecipes, recipeServing } from "@/server/recipes";
import { requireProfessional } from "@/server/session";
import { writeRecipe } from "../plan-actions";

export const metadata = { title: "Recetas · Nutri" };

export default async function RecipesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const pro = await requireProfessional();
  const { q = "" } = await searchParams;
  const recipes = await listRecipes(pro.id, q);
  return (
    <>
      <h1 className="text-xl">Recetas</h1>
      <CollapsibleCard title="Nueva receta" defaultOpen={!recipes.length && !q}>
        <ActionForm action={writeRecipe.bind(null, null)} submit="Crear y añadir ingredientes">
          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <Input label="Nombre" name="name" maxLength={120} required />
            <Input label="Raciones" name="servings" inputMode="decimal" defaultValue="2" required />
          </div>
        </ActionForm>
      </CollapsibleCard>
      <form role="search" className="flex items-end gap-2">
        <div className="flex-1"><Input label="Buscar receta" name="q" type="search" defaultValue={q} /></div>
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      <Card>
        {!recipes.length && <p className="text-text-muted">{q ? "Ninguna receta coincide." : "Aún no tienes recetas."}</p>}
        <ul className="divide-y divide-border">
          {recipes.map((r) => {
            const energy = r.ingredients.length ? recipeServing(r).nutrients.energy_kcal : null;
            return (
              <li key={r.id}>
                <Link href={`/recetas/${r.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-accent">
                  <span className="min-w-0 font-semibold break-words">{r.name}</span>
                  <span className="shrink-0 text-text-muted">{r.ingredients.length ? `${energy === null ? "sin dato" : `${kcal.format(energy)} kcal`} por ración` : "Sin ingredientes"}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
