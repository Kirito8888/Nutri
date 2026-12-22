import { listFoods } from "@/server/foods";
import { listRecipes, recipeServing } from "@/server/recipes";
import { currentUser } from "@/server/session";

export async function GET(request: Request) {
  const user = await currentUser();
  // El paciente busca en el catálogo de su nutricionista, sin recetas.
  const professionalId = user?.professional?.id ?? (user?.patient && !user.patient.archivedAt ? user.patient.professionalId : null);
  if (!professionalId) return new Response(null, { status: 401 });
  const params = new URL(request.url).searchParams;
  const q = params.get("q")?.slice(0, 80) ?? "";
  const hideEnergy = !user!.professional && !user!.patient!.canSeeNutrition;
  const foods = (await listFoods(professionalId, q)).slice(0, 20).map((f) => ({
    type: "food", id: f.id, name: f.name, kcal: hideEnergy ? undefined : f.per100g.energy_kcal, per: "100 g",
    measures: f.measures.map((m) => ({ id: m.id, name: m.name, grams: m.grams })),
  }));
  const recipes = params.get("recetas") !== "1" || !user!.professional ? [] : (await listRecipes(professionalId, q))
    .filter((r) => r.ingredients.length)
    .slice(0, 10)
    .map((r) => ({ type: "recipe", id: r.id, name: r.name, kcal: recipeServing(r).nutrients.energy_kcal, per: "ración", measures: [] }));
  return Response.json([...recipes, ...foods]);
}
