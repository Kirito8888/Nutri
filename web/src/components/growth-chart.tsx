import { INDICATORS, PERCENTILES, lastMonth, lms, valueAt, type Indicator } from "@/lib/nutrition/growth";
import type { Sex } from "@/lib/nutrition/equations";
import { num } from "@/lib/text";
import { show, unitOf, type Units } from "@/lib/units";

// Curvas de percentil de la OMS con las medidas del paciente encima.
export function GrowthChart({ sex, indicator, points, system }: { sex: Sex; indicator: Indicator; points: { months: number; value: number }[]; system: Units }) {
  const { label, unit } = INDICATORS[indicator];
  const last = points.reduce((m, p) => Math.max(m, p.months), 0);
  const to = Math.min(lastMonth(indicator), last <= 24 ? 24 : last <= 60 ? 60 : lastMonth(indicator));
  const from = to > 60 ? 60 : 0;
  const ages = Array.from({ length: 49 }, (_, i) => from + ((to - from) * i) / 48);
  const curves = PERCENTILES.map(([name, z]) => ({ name, values: ages.map((a) => show(valueAt(lms(sex, indicator, a)!, z), unit, system)) }));
  const shown = points.filter((p) => p.months >= from && p.months <= to).map((p) => ({ ...p, value: show(p.value, unit, system) }));
  const all = [...curves.flatMap((c) => c.values), ...shown.map((p) => p.value)];
  const min = Math.min(...all), max = Math.max(...all);
  const x = (a: number) => 10 + ((a - from) / (to - from)) * 290;
  const y = (v: number) => 150 - ((v - min) / (max - min || 1)) * 140;
  const u = unitOf(unit, system);
  return (
    <figure>
      <figcaption className="font-semibold">{label} ({u})</figcaption>
      <svg viewBox="0 0 330 165" role="img" aria-label={`${label}: ${shown.map((p) => `${num.format(p.value)} ${u} a los ${Math.floor(p.months)} meses`).join(", ") || "sin medidas en este tramo"}`} className="w-full max-w-mobile">
        {curves.map((c) => (
          <g key={c.name}>
            <polyline points={c.values.map((v, i) => `${x(ages[i]!)},${y(v)}`).join(" ")} fill="none" strokeWidth={c.name === "P50" ? 1.5 : 1} vectorEffect="non-scaling-stroke" className="stroke-text-muted" strokeDasharray={c.name === "P50" ? undefined : "4 3"} />
            <text x={303} y={y(c.values.at(-1)!) + 3} fontSize={8} className="fill-text-muted">{c.name}</text>
          </g>
        ))}
        <polyline points={shown.map((p) => `${x(p.months)},${y(p.value)}`).join(" ")} fill="none" strokeWidth={2} vectorEffect="non-scaling-stroke" className="stroke-accent" />
        {shown.map((p, i) => <circle key={i} cx={x(p.months)} cy={y(p.value)} r={3.5} className="fill-accent stroke-surface" />)}
        <text x={10} y={163} fontSize={8} className="fill-text-muted">{from} meses</text>
        <text x={300} y={163} fontSize={8} textAnchor="end" className="fill-text-muted">{to} meses</text>
      </svg>
    </figure>
  );
}
