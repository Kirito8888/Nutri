import Link from "next/link";
import { notFound } from "next/navigation";
import { recipePhoto } from "@/server/branding";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FoodPicker } from "@/components/food-picker";
import { Input, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { kcal, num } from "@/lib/text";
import { NotFound } from "@/server/errors";
import { getRecipe, recipeServing } from "@/server/recipes";
import { requireProfessional } from "@/server/session";
import { changeRecipePhoto, dropIngredient, dropRecipe, dropRecipePhoto, newIngredient, writeRecipe } from "../../plan-actions";

export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  const pro = await requireProfessional();
  const recipe = await getRecipe(pro.id, (await params).id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  const photo = await recipePhoto(pro.id, recipe.id);
  const serving = recipeServing(recipe);
  const n = serving.nutrients;
  const g = (v: number | null) => (v === null ? "sin dato" : `${num.format(v)} g`);
  return (
    <>
      <h1 className="text-xl break-words">{recipe.name}</h1>
      <p><Link href={`/imprimir/receta/${recipe.id}?nutricion=1`} className="font-semibold text-accent">Imprimir con valores nutricionales</Link> · <Link href={`/imprimir/receta/${recipe.id}`} className="font-semibold text-accent">sin valores</Link></p>
      <Card title="Foto">
        {photo && (
          <div className="mb-3 flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- incrustada */}
            <img src={photo} alt={`Foto de ${recipe.name}`} className="max-h-48 rounded-md" />
            <ConfirmDelete label="Quitar la foto" action={dropRecipePhoto.bind(null, recipe.id)} />
          </div>
        )}
        <ActionForm action={changeRecipePhoto.bind(null, recipe.id)} submit="Guardar foto" variant="secondary">
          <Input label="Imagen (JPG, PNG o WEBP)" name="photo" type="file" accept=".jpg,.jpeg,.png,.webp" />
        </ActionForm>
      </Card>
      <Card title="Ingredientes">
        <ul className="mb-3 divide-y divide-border">
          {recipe.ingredients.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-1">
              <span className="w-16 shrink-0 text-text-muted tabular-nums">{num.format(i.grams)} g</span>
              <span className="min-w-0 flex-1 break-words">{i.food.name}</span>
              <ConfirmDelete label={`Quitar ${i.food.name}`} action={dropIngredient.bind(null, i.id)} />
            </li>
          ))}
        </ul>
        <FoodPicker action={newIngredient.bind(null, recipe.id)} label="Añadir ingrediente" quantity />
      </Card>
      {recipe.ingredients.length > 0 && (
        <Card title="Por ración">
          <p>{num.format(serving.grams)} g · {n.energy_kcal === null ? "energía sin dato" : `${kcal.format(n.energy_kcal)} kcal`}</p>
          <p className="text-text-muted">Proteína {g(n.protein)} · Hidratos {g(n.carbohydrate)} · Grasas {g(n.fat)} · Fibra {g(n.fiber)}</p>
        </Card>
      )}
      <Card title="Datos y preparación">
        <ActionForm action={writeRecipe.bind(null, recipe.id)} submit="Guardar receta">
          <div className="grid gap-4 sm:grid-cols-[1fr_auto_auto]">
            <Input label="Nombre" name="name" defaultValue={recipe.name} maxLength={120} required />
            <Input label="Raciones" name="servings" inputMode="decimal" defaultValue={String(recipe.servings).replace(".", ",")} required />
            <Input label="Minutos" name="prepMinutes" inputMode="numeric" defaultValue={recipe.prepMinutes ?? ""} />
          </div>
          <Textarea label="Pasos" name="steps" rows={6} maxLength={5000} defaultValue={recipe.steps ?? ""} />
        </ActionForm>
      </Card>
      <div className="flex items-center gap-2">
        <span className="text-danger">Retirar la receta del recetario</span>
        <ConfirmDelete label={`Retirar la receta ${recipe.name}`} action={dropRecipe.bind(null, recipe.id)} />
      </div>
    </>
  );
}
