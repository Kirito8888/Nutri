import { notFound } from "next/navigation";
import { PrintControls } from "@/components/print-controls";
import { PrintFooter, PrintHeader } from "@/components/print-header";
import { RecipeText } from "@/components/plan-sheet";
import { INFO, NUTRIENTS } from "@/lib/nutrition/nutrients";
import { num } from "@/lib/text";
import { recipePhoto } from "@/server/branding";
import { NotFound } from "@/server/errors";
import { getRecipe, recipeServing } from "@/server/recipes";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Receta" };

export default async function PrintRecipePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nutricion?: string }> }) {
  const pro = await requireProfessional();
  const recipe = await getRecipe(pro.id, (await params).id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  const nutrition = (await searchParams).nutricion === "1";
  const photo = await recipePhoto(pro.id, recipe.id);
  const serving = recipeServing(recipe);
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="print:hidden"><PrintControls /></div>
      <PrintHeader professionalId={pro.id} title={recipe.name} />
      {/* eslint-disable-next-line @next/next/no-img-element -- incrustada */}
      {photo && <img src={photo} alt={`Foto de ${recipe.name}`} className="max-h-72 self-start rounded-md" />}
      <RecipeText recipe={{ name: recipe.name, servings: recipe.servings, prepMinutes: recipe.prepMinutes, steps: recipe.steps, ingredients: recipe.ingredients.map((i) => ({ name: i.food.name, grams: i.grams })) }} />
      {nutrition && (
        <section>
          <h2 className="border-b border-border pb-1 text-lg">Por ración ({num.format(serving.grams)} g)</h2>
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {NUTRIENTS.filter((c) => serving.nutrients[c] !== null).map((c) => <div key={c} className="flex justify-between gap-3 border-b border-border py-1"><dt>{INFO[c].name}</dt><dd>{num.format(serving.nutrients[c]!)} {INFO[c].unit}</dd></div>)}
          </dl>
        </section>
      )}
      <PrintFooter professionalId={pro.id} />
    </main>
  );
}
