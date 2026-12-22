"use client";

import { useActionState, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Alert } from "@/components/ui/surface";
import { kcal } from "@/lib/text";
import { addPlanFood } from "../../../actions";

type Hit = { id: string; name: string; per100g: { energy_kcal: number | null } };

// Combobox: escribir, flechas, Intro para elegir, Esc para cerrar.
export function FoodPicker({ mealId, mealName }: { mealId: string; mealName: string }) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Hit | null>(null);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const listId = useId();
  const [state, dispatch, pending] = useActionState(async (prev: Awaited<ReturnType<typeof addPlanFood>>, form: FormData) => {
    const result = await addPlanFood(mealId, prev, form);
    if (!result?.error) {
      setQuery("");
      setPicked(null);
    }
    return result;
  }, undefined);

  const open = !picked && query.trim().length >= 2;

  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/alimentos?q=${encodeURIComponent(query)}`, { signal: stop.signal });
        if (!res.ok) throw new Error();
        setHits(await res.json());
        setActive(0);
        setFailed(false);
      } catch {
        if (!stop.signal.aborted) setFailed(true);
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [query, open]);

  function choose(hit: Hit) {
    setPicked(hit);
    setQuery(hit.name);
    setHits(null);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return setQuery("");
    if (!open || !hits?.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + hits.length) % hits.length);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      choose(hits[active]!);
    }
  }

  return (
    <form action={dispatch} className="flex flex-col gap-2">
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {failed && <Alert tone="danger">No se ha podido buscar. Vuelve a intentarlo.</Alert>}
      <input type="hidden" name="foodId" value={picked?.id ?? ""} />
      <div className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-48 flex-1">
          <Input label={`Añadir a ${mealName}`} value={query} placeholder="Buscar alimento" autoComplete="off"
            role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={open && hits?.[active] ? `${listId}-${active}` : undefined}
            onKeyDown={onKeyDown} onChange={(e) => { setQuery(e.target.value); setPicked(null); }} />
          {open && hits && (
            <ul id={listId} role="listbox" aria-label="Alimentos" className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-pop">
              {hits.map((h, i) => (
                <li key={h.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                  onPointerDown={(e) => { e.preventDefault(); choose(h); }}
                  className="flex cursor-pointer justify-between gap-3 rounded-sm px-3 py-2 aria-selected:bg-accent-soft">
                  <span>{h.name}</span>
                  <span className="shrink-0 text-text-muted">{h.per100g.energy_kcal === null ? "sin dato" : `${kcal.format(h.per100g.energy_kcal)} kcal/100 g`}</span>
                </li>
              ))}
              {!hits.length && <li className="px-3 py-2 text-text-muted">Sin resultados.</li>}
            </ul>
          )}
        </div>
        <div className="w-28"><Input label="Cantidad" name="grams" unit="g" inputMode="decimal" defaultValue="100" /></div>
        <Button type="submit" variant="secondary" loading={pending} disabled={!picked}>Añadir</Button>
      </div>
    </form>
  );
}
