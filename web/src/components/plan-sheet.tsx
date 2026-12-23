import Link from "next/link";
import { formatTime } from "@/lib/dates";
import { TIP_KINDS, type Snapshot, type SnapshotDay, type SnapshotRecipe } from "@/lib/snapshot";
import { kcal, num } from "@/lib/text";
import { maskLabel } from "@/lib/week";

export function MealLines({ meal, recipeHref }: { meal: SnapshotDay["meals"][number]; recipeHref?: (id: string) => string }) {
  return (
    <ul>
      {[...meal.items].sort((a, b) => Number(!!a.section) - Number(!!b.section)).map((item, index, all) => (
        <li key={item.id} className="break-words">
          {item.section && item.section !== all[index - 1]?.section && <span className="mt-1 block font-semibold">{item.section}</span>}
          {item.options.map((o, i) => (
            <span key={i} className={i ? "block pl-4" : "block"}>
              {i > 0 && <strong>o </strong>}
              {o.label} de {recipeHref && o.recipeId ? <Link href={recipeHref(o.recipeId)} className="text-accent underline">{o.name}</Link> : o.name}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

export function RecipeText({ recipe }: { recipe: SnapshotRecipe }) {
  return (
    <>
      <p className="text-text-muted">
        {num.format(recipe.servings)} {recipe.servings === 1 ? "ración" : "raciones"}{recipe.prepMinutes !== null && ` · ${recipe.prepMinutes} min`}
      </p>
      <ul className="my-2 list-disc pl-5">{recipe.ingredients.map((i, n) => <li key={n}>{num.format(i.grams)} g de {i.name}</li>)}</ul>
      {recipe.steps && <p className="break-words whitespace-pre-wrap">{recipe.steps}</p>}
    </>
  );
}

export function TipList({ tips }: { tips: Snapshot["tips"] }) {
  return Object.entries(TIP_KINDS).map(([kind, title]) => {
    const list = tips.filter((t) => t.kind === kind);
    return list.length > 0 && (
      <div key={kind} className="mb-3">
        <h3 className="font-semibold">{title}</h3>
        <ul className="list-disc pl-5">{list.map((t, i) => <li key={i} className="break-words">{t.title}{t.body && <span className="block whitespace-pre-wrap text-text-muted">{t.body}</span>}</li>)}</ul>
      </div>
    );
  });
}

// Documento completo del plan, para imprimir.
export function PlanSheet({ snapshot, nutrition, recipes, tips }: { snapshot: Snapshot; nutrition: boolean; recipes: boolean; tips: boolean }) {
  const energy = (v: number | null) => (nutrition && v !== null ? ` · ${kcal.format(v)} kcal` : "");
  const used = Object.entries(snapshot.recipes);
  return (
    <div className="flex flex-col gap-6">
      {snapshot.days.map((day) => (
        <section key={day.mask}>
          <h2 className="border-b border-border pb-1 text-lg">{maskLabel(day.mask)}</h2>
          {nutrition && day.totals.energy_kcal !== null && (
            <p className="text-text-muted">
              {kcal.format(day.totals.energy_kcal)} kcal
              {day.totals.protein !== null && ` · Proteína ${num.format(day.totals.protein)} g`}
              {day.totals.carbohydrate !== null && ` · Hidratos ${num.format(day.totals.carbohydrate)} g`}
              {day.totals.fat !== null && ` · Grasas ${num.format(day.totals.fat)} g`}
            </p>
          )}
          {!day.meals.length && <p className="text-text-muted">Sin comidas.</p>}
          {day.meals.map((meal) => (
            <div key={meal.id} className="mt-3 break-inside-avoid">
              <h3 className="font-semibold">{formatTime(meal.timeMin)} · {meal.name}<span className="font-medium text-text-muted">{energy(meal.totals.energy_kcal)}</span></h3>
              {meal.notes && <p className="whitespace-pre-wrap text-text-muted">{meal.notes}</p>}
              <MealLines meal={meal} />
            </div>
          ))}
        </section>
      ))}
      {tips && snapshot.tips.length > 0 && (
        <section className="break-inside-avoid">
          <h2 className="mb-2 border-b border-border pb-1 text-lg">Pautas</h2>
          <TipList tips={snapshot.tips} />
        </section>
      )}
      {recipes && used.length > 0 && (
        <section>
          <h2 className="border-b border-border pb-1 text-lg">Recetas</h2>
          {used.map(([id, r]) => (
            <div key={id} className="mt-3 break-inside-avoid">
              <h3 className="font-semibold">{r.name}</h3>
              <RecipeText recipe={r} />
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
