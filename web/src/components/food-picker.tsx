"use client";

import { useActionState, useEffect, useId, useState, type ReactNode } from "react";
import { kcal } from "@/lib/text";
import type { FormState } from "@/server/action";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";
import { Alert, Badge } from "./ui/surface";

type Hit = { type: "food" | "recipe"; id: string; name: string; kcal?: number | null; per: string; measures: { id: string; name: string; grams: number }[] };

// Combobox: escribir, flechas, Intro para elegir, Esc para cerrar.
export function FoodPicker({ action, label, submit = "Añadir", quantity, recipes, children }: {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  label: string;
  submit?: string;
  quantity?: boolean;
  recipes?: boolean;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Hit | null>(null);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState(false);
  const [measure, setMeasure] = useState("");
  const [sort, setSort] = useState("name");
  const listId = useId();
  const [state, dispatch, pending] = useActionState(async (prev: FormState, form: FormData) => {
    const result = await action(prev, form);
    if (!result?.error) {
      setQuery("");
      setPicked(null);
      setMeasure("");
    }
    return result;
  }, undefined);

  const open = !picked && query.trim().length >= 2;

  useEffect(() => {
    if (!open) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/alimentos?q=${encodeURIComponent(query)}${recipes ? "&recetas=1" : ""}${sort === "name" ? "" : `&orden=${sort}`}`, { signal: stop.signal });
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
  }, [query, open, recipes, sort]);

  function choose(hit: Hit) {
    setPicked(hit);
    setQuery(hit.name);
    setHits(null);
    setMeasure("");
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

  const recipe = picked?.type === "recipe";
  return (
    <form action={dispatch} className="flex flex-col gap-2">
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {failed && <Alert tone="danger">No se ha podido buscar. Vuelve a intentarlo.</Alert>}
      <input type="hidden" name="type" value={picked?.type ?? "food"} />
      <input type="hidden" name="id" value={picked?.id ?? ""} />
      <div className="flex flex-wrap items-end gap-2">
        <div className="relative min-w-48 flex-1">
          <Input label={label} value={query} placeholder={recipes ? "Buscar alimento o receta" : "Buscar alimento"} autoComplete="off"
            role="combobox" aria-expanded={open} aria-controls={listId} aria-autocomplete="list"
            aria-activedescendant={open && hits?.[active] ? `${listId}-${active}` : undefined}
            onKeyDown={onKeyDown} onChange={(e) => { setQuery(e.target.value); setPicked(null); }} />
          {open && hits && (
            <ul id={listId} role="listbox" aria-label="Resultados" className="absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-surface p-1 shadow-pop">
              {hits.map((h, i) => (
                <li key={h.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}
                  onPointerDown={(e) => { e.preventDefault(); choose(h); }}
                  className="flex cursor-pointer justify-between gap-3 rounded-sm px-3 py-2 aria-selected:bg-accent-soft">
                  <span>{h.name} {h.type === "recipe" && <Badge>Receta</Badge>}</span>
                  <span className="shrink-0 text-text-muted">{h.kcal === undefined ? "" : h.kcal === null ? "sin dato" : `${kcal.format(h.kcal)} kcal/${h.per}`}</span>
                </li>
              ))}
              {!hits.length && <li className="px-3 py-2 text-text-muted">Sin resultados.</li>}
            </ul>
          )}
        </div>
        {quantity && (
          <div className="w-32">
            <Select label="Ordenar" value={sort} onChange={(e) => { setSort(e.target.value); setPicked(null); }}>
              <option value="name">A-Z</option>
              <option value="energy_kcal">+ energía</option>
              <option value="protein">+ proteína</option>
              <option value="fiber">+ fibra</option>
              <option value="calcium">+ calcio</option>
              <option value="iron">+ hierro</option>
            </Select>
          </div>
        )}
        {quantity && (
          <div className="w-28">
            <Input key={`${picked?.id}-${measure}`} label={recipe ? "Raciones" : "Cantidad"} name="quantity" inputMode="decimal"
              unit={recipe ? undefined : measure ? "×" : "g"} defaultValue={recipe || measure ? "1" : "100"} />
          </div>
        )}
        {quantity && !!picked?.measures.length && (
          <div className="w-40">
            <Select label="Medida" name="measureId" value={measure} onChange={(e) => setMeasure(e.target.value)}>
              <option value="">gramos</option>
              {picked.measures.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.grams} g)</option>)}
            </Select>
          </div>
        )}
        {children}
        <Button type="submit" variant="secondary" loading={pending} disabled={!picked}>{submit}</Button>
      </div>
    </form>
  );
}
