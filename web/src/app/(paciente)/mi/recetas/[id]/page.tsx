import Link from "next/link";
import { notFound } from "next/navigation";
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
  return (
    <>
      <p><Link href="/mi/plan" className="text-accent underline">Mi plan</Link></p>
      <Card title={recipe.name}><RecipeText recipe={recipe} /></Card>
    </>
  );
}
