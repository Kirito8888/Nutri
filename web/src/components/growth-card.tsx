import { childBmiCategory, INDICATORS, type Indicator } from "@/lib/nutrition/growth";
import { formatDay } from "@/lib/dates";
import { num } from "@/lib/text";
import { measure, type Units } from "@/lib/units";
import { growth } from "@/server/growth";
import { GrowthChart } from "./growth-chart";
import { Card } from "./ui/surface";

export async function GrowthCard({ professionalId, patientId, system }: { professionalId: string; patientId: string; system: Units }) {
  const g = await growth(professionalId, patientId);
  return (
    <Card title="Crecimiento (OMS)">
      {!g.summary.length && <p className="text-text-muted">Registra peso y talla para ver los percentiles.</p>}
      <ul className="mb-3 divide-y divide-border">
        {g.summary.map((s) => (
          <li key={s.indicator} className="py-1">
            <strong>{INDICATORS[s.indicator].label}:</strong> {s.indicator === "bmi" ? `${num.format(s.value)} kg/m²` : measure(s.value, INDICATORS[s.indicator].unit, system)}
            {" · "}percentil {num.format(s.percentile)} · z {s.z >= 0 ? "+" : "−"}{num.format(Math.abs(s.z))}
            {s.indicator === "bmi" && ` · ${childBmiCategory(s.z, s.months)}`}
            <span className="block text-xs text-text-muted">{formatDay(s.day)}, {Math.floor(s.months)} meses</span>
          </li>
        ))}
      </ul>
      <div className="grid gap-4 lg:grid-cols-2">
        {(Object.keys(g.series) as Indicator[]).filter((k) => g.series[k].length).map((k) => <GrowthChart key={k} sex={g.sex} indicator={k} points={g.series[k]} system={system} />)}
      </div>
      <p className="mt-2 text-xs text-text-muted">Antes de los 2 años se mide la longitud tumbado; después, la talla de pie. Los percentiles no sustituyen a la valoración clínica.</p>
    </Card>
  );
}
