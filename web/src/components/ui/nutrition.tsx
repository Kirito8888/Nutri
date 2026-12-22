import { Check, Minus, Repeat2, X } from "lucide-react";
import Link from "next/link";
import { cn } from "./cn";

const fills = { energy: "bg-accent", protein: "bg-chart-protein", carbs: "bg-chart-carbs", fat: "bg-chart-fat", fiber: "bg-chart-fiber" };
const fmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

// Valor frente a objetivo. El estado se dice con texto, no solo con color.
export function NutrientMeter({ label, value, target, unit, series }: { label: string; value: number | null; target?: number; unit: string; series: keyof typeof fills }) {
  const ratio = value !== null && target ? value / target : null;
  const over = ratio !== null && ratio > 1.1;
  const text = value === null ? "sin dato" : `${fmt.format(value)}${target ? ` de ${fmt.format(target)}` : ""} ${unit}`;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{label}</span>
        <span className={cn("tabular-nums", over ? "font-semibold text-warning" : "text-text-muted")}>
          {text}
          {over && ` · ${fmt.format((ratio - 1) * 100)} % de más`}
        </span>
      </div>
      {target !== undefined && (
        <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(value ?? 0, target)} aria-valuetext={text}
          className="h-2 overflow-hidden rounded-pill bg-surface-muted">
          <div className={cn("h-full rounded-r-pill", fills[series])} style={{ width: `${Math.min(ratio ?? 0, 1) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

export const dayStates = {
  ok: { label: "Cumplido", Icon: Check, box: "bg-success-soft text-success" },
  changed: { label: "Con cambios", Icon: Repeat2, box: "bg-warning-soft text-warning" },
  off: { label: "No cumplido", Icon: X, box: "bg-danger-soft text-danger" },
  none: { label: "Sin datos", Icon: Minus, box: "bg-surface-muted text-text-muted" },
};
export type DayState = keyof typeof dayStates;

export function DayCell({ day, month, state, href, current }: { day: number; month: string; state: DayState; href?: string; current?: boolean }) {
  const { label, Icon, box } = dayStates[state];
  const props = {
    "aria-label": `${day} de ${month}: ${label}`,
    className: cn("flex aspect-square min-h-10 flex-col items-center justify-center gap-0.5 rounded-sm", box, current && "ring-2 ring-accent"),
  };
  const content = (
    <>
      <span className="text-sm font-semibold tabular-nums">{day}</span>
      <Icon aria-hidden className="size-3.5" />
    </>
  );
  return href ? (
    <Link href={href} aria-current={current ? "date" : undefined} {...props}>{content}</Link>
  ) : (
    <button type="button" {...props}>{content}</button>
  );
}

export function DayLegend() {
  return (
    <ul className="flex flex-wrap gap-4">
      {Object.values(dayStates).map(({ label, Icon, box }) => (
        <li key={label} className="flex items-center gap-2">
          <span className={cn("flex size-5 items-center justify-center rounded-sm", box)}><Icon aria-hidden className="size-3.5" /></span>
          {label}
        </li>
      ))}
    </ul>
  );
}
