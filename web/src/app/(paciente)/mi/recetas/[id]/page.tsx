import Link from "next/link";
import { notFound } from "next/navigation";
import { recipePhoto } from "@/server/branding";
import { RecipeText } from "@/components/plan-sheet";
import { Card } from "@/components/ui/surface";
import { currentPublication } from "@/server/plans";
import { requirePatient } from "@/server/session";

export default async function MyRecipePage({ params }: { params: Promise<{ id: string }> }) {
  const patient = await requirePatient();
  const { id } = await params;
  // Solo las recetas incluidas en su plan publicado.
  const recipes = (await currentPublication(patient.id))?.snapshot.recipes ?? {};
  const recipe = Object.hasOwn(recipes, id) ? recipes[id] : undefined;
  if (!recipe) notFound();
  const photo = await recipePhoto(patient.professionalId, id).catch(() => null);
  return (
    <>
      <p><Link href="/mi/plan" className="text-accent underline">Mi plan</Link></p>
      <Card title={recipe.name}>
        {/* eslint-disable-next-line @next/next/no-img-element -- incrustada */}
        {photo && <img src={photo} alt={`Foto de ${recipe.name}`} className="mb-3 max-h-64 rounded-md" />}
        <RecipeText recipe={recipe} />
      </Card>
    </>
  );
}
