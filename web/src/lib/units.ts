// Los datos se guardan siempre en unidades métricas; aquí solo se convierten para mostrar y escribir.
export type Units = "metric" | "imperial";
export const units = (value: string | null | undefined): Units => (value === "imperial" ? "imperial" : "metric");

const IMPERIAL: Record<string, { unit: string; factor: number }> = {
  kg: { unit: "lb", factor: 2.2046226218 },
  cm: { unit: "in", factor: 1 / 2.54 },
  ml: { unit: "fl oz", factor: 1 / 29.5735295625 },
  g: { unit: "oz", factor: 1 / 28.349523125 },
};

export const unitOf = (metric: string, system: Units) => (system === "imperial" && IMPERIAL[metric]?.unit) || metric;
export const show = (value: number, metric: string, system: Units) => (system === "imperial" && IMPERIAL[metric] ? value * IMPERIAL[metric].factor : value);
export const toMetric = (value: number, metric: string, system: Units) => (system === "imperial" && IMPERIAL[metric] ? value / IMPERIAL[metric].factor : value);

const one = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
export const measure = (value: number, metric: string, system: Units) => `${one.format(show(value, metric, system))} ${unitOf(metric, system)}`;
export const water = (ml: number, system: Units) => (system === "imperial" ? measure(ml, "ml", system) : `${one.format(ml / 1000)} l`);
