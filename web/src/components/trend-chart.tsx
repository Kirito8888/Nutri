"use client";

import { useState } from "react";
import { num } from "@/lib/text";

type Point = { day: string; label: string; value: number };

// Una serie: línea de 2 px, objetivo discontinuo y detalle al señalar o enfocar.
// La tabla equivalente es el historial que la acompaña.
export function TrendChart({ title, unit, points, target }: { title: string; unit: string; points: Point[]; target?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 320, H = 140, PAD = 10;
  const values = [...points.map((p) => p.value), ...(target === undefined ? [] : [target])];
  const min = Math.min(...values), max = Math.max(...values);
  const times = points.map((p) => Date.parse(p.day));
  const from = Math.min(...times), to = Math.max(...times);
  const x = (i: number) => (to === from ? W / 2 : PAD + ((times[i]! - from) / (to - from)) * (W - 2 * PAD));
  const y = (v: number) => (max === min ? H / 2 : H - PAD - ((v - min) / (max - min)) * (H - 2 * PAD));
  const shown = points[active ?? points.length - 1]!;
  return (
    <figure>
      <figcaption className="mb-1 flex flex-wrap justify-between gap-2">
        <span className="tabular-nums"><strong>{num.format(shown.value)} {unit}</strong> · {shown.label}</span>
        {target !== undefined && <span className="text-text-muted">Objetivo (línea discontinua): {num.format(target)} {unit}</span>}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Evolución de ${title.toLowerCase()}`} className="w-full max-w-mobile">
        {target !== undefined && <line x1={PAD} x2={W - PAD} y1={y(target)} y2={y(target)} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" className="stroke-text-muted" />}
        <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-accent" />
        {points.map((p, i) => (
          <g key={i} tabIndex={0} role="img" aria-label={`${p.label}: ${num.format(p.value)} ${unit}`}
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
            <circle cx={x(i)} cy={y(p.value)} r={10} fill="transparent" />
            <circle cx={x(i)} cy={y(p.value)} r={4} strokeWidth={2} className="fill-accent stroke-surface" />
          </g>
        ))}
      </svg>
    </figure>
  );
}
