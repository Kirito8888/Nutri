import { INFO, partialSum, NUTRIENTS, type NutrientCode, type Values } from "@/lib/nutrition/nutrients";
import { num } from "@/lib/text";

type Reference = Partial<Record<NutrientCode, { amount: number; upper: number | null }>>;

// Total del día por nutriente frente a la referencia, avisando de los alimentos sin dato.
export function NutrientAnalysis({ lines, meals, references, source }: { lines: Values[]; meals: { name: string; lines: Values[] }[]; references: Reference; source: string }) {
  const value = (n: number | null) => (n === null ? "–" : num.format(n));
  return (
    <details>
      <summary className="text-accent">Análisis detallado por nutriente</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-left">
          <caption className="sr-only">Nutrientes del día por comida</caption>
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-1 pr-2">Nutriente</th>
              <th scope="col" className="px-2 text-right">Total</th>
              <th scope="col" className="px-2 text-right">% ref.</th>
              {meals.map((m) => <th key={m.name} scope="col" className="px-2 text-right">{m.name}</th>)}
            </tr>
          </thead>
          <tbody>
            {(["MACRO", "MINERAL", "VITAMIN"] as const).map((group) => NUTRIENTS.filter((c) => INFO[c].group === group).map((code) => {
              const total = partialSum(lines, code);
              const ref = references[code];
              const pct = ref && total.value !== null ? (total.value / ref.amount) * 100 : null;
              const over = ref?.upper != null && total.value !== null && total.value > ref.upper;
              return (
                <tr key={code} className="border-b border-border">
                  <th scope="row" className="py-1 pr-2 font-medium">{INFO[code].name} <span className="text-text-muted">({INFO[code].unit})</span>
                    {total.missing > 0 && total.value !== null && <span className="text-warning" title={`${total.missing} alimentos sin este dato`}> *</span>}
                  </th>
                  <td className="px-2 text-right tabular-nums">{value(total.value)}</td>
                  <td className={over ? "px-2 text-right tabular-nums text-danger" : "px-2 text-right tabular-nums"}>{pct === null ? "–" : `${num.format(Math.round(pct))} %`}{over && " ↑"}</td>
                  {meals.map((m) => <td key={m.name} className="px-2 text-right tabular-nums text-text-muted">{value(partialSum(m.lines, code).value)}</td>)}
                </tr>
              );
            }))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-text-muted">Referencia: {source}. * Hay alimentos sin ese dato, así que el total es un mínimo. ↑ Supera el máximo anotado.</p>
    </details>
  );
}
