// Patrones de crecimiento infantil de la OMS (0 a 5 años) y referencia 2007 (5 a 19 años), método LMS.
// Tablas de who.int descargadas el 2026-12-23. La OMS limita el uso comercial de sus materiales.
import who from "./who-growth.json";
import type { Sex } from "./equations";

export type Indicator = "bmi" | "height" | "weight";
export const INDICATORS: Record<Indicator, { label: string; unit: string }> = {
  weight: { label: "Peso para la edad", unit: "kg" },
  height: { label: "Longitud o talla para la edad", unit: "cm" },
  bmi: { label: "IMC para la edad", unit: "kg/m²" },
};
export const PERCENTILES = [["P3", -1.88079], ["P15", -1.03643], ["P50", 0], ["P85", 1.03643], ["P97", 1.88079]] as const;

export const ageMonths = (birthDate: string, day: string) => (Date.parse(day) - Date.parse(birthDate)) / (30.4375 * 864e5);

const table = (sex: Sex, indicator: Indicator) => (who as unknown as Record<Sex, Record<Indicator, number[][]>>)[sex][indicator];
export const lastMonth = (indicator: Indicator) => table("MALE", indicator).at(-1)![0]!;

// L, M y S a esa edad, interpolando entre meses. null fuera de la tabla.
export function lms(sex: Sex, indicator: Indicator, months: number) {
  const rows = table(sex, indicator);
  if (months < 0 || months > rows.at(-1)![0]!) return null;
  const i = rows.findIndex((r) => r[0]! >= months);
  const b = rows[i]!, a = rows[Math.max(0, i - 1)]!;
  const t = b[0] === a[0] ? 0 : (months - a[0]!) / (b[0]! - a[0]!);
  return [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
}

export const valueAt = ([L, M, S]: [number, number, number], z: number) => (L === 0 ? M * Math.exp(S * z) : M * (1 + L * S * z) ** (1 / L));

export function zScore(sex: Sex, indicator: Indicator, months: number, y: number) {
  const p = lms(sex, indicator, months);
  if (!p || y <= 0) return null;
  const [L, M, S] = p;
  const z = L === 0 ? Math.log(y / M) / S : ((y / M) ** L - 1) / (L * S);
  // La OMS corrige las colas de los indicadores con peso más allá de ±3.
  if (indicator === "height" || Math.abs(z) <= 3) return z;
  const side = Math.sign(z);
  const far = valueAt(p, 3 * side), near = valueAt(p, 2 * side);
  return side * 3 + (y - far) / Math.abs(far - near);
}

// Probabilidad acumulada de la normal (aproximación de Abramowitz y Stegun).
export function percentile(z: number) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail = 0.3989423 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return 100 * (z > 0 ? 1 - tail : tail);
}

// Puntos de corte de la OMS para el IMC según la edad.
export function childBmiCategory(z: number, months: number) {
  const young = months < 60;
  if (z < -3) return young ? "Emaciación severa" : "Delgadez severa";
  if (z < -2) return young ? "Emaciación" : "Delgadez";
  if (z > 3) return young ? "Obesidad" : "Obesidad";
  if (z > 2) return young ? "Sobrepeso" : "Obesidad";
  if (z > 1) return young ? "Riesgo de sobrepeso" : "Sobrepeso";
  return "Normal";
}
