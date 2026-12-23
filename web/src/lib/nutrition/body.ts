// Composición corporal. Fuentes leídas el 2026-12-23:
// Durnin y Womersley (1974) en topendsports.com; Jackson y Pollock (3 pliegues) y Siri en la
// página de Kravitz y Heyward (unm.edu). Son estimaciones de población.
import type { Sex } from "./equations";

export const siri = (density: number) => 495 / density - 450;

// D = c − m · log10(Σ 4 pliegues). [edad hasta, c hombre, m hombre, c mujer, m mujer]
const DW: [number, number, number, number, number][] = [
  [17, 1.1533, 0.0643, 1.1369, 0.0598],
  [20, 1.162, 0.063, 1.1549, 0.0678],
  [30, 1.1631, 0.0632, 1.1599, 0.0717],
  [40, 1.1422, 0.0544, 1.1423, 0.0632],
  [50, 1.162, 0.07, 1.1333, 0.0612],
  [Infinity, 1.1715, 0.0779, 1.1339, 0.0645],
];
export const DW_SITES = ["sf_triceps", "sf_biceps", "sf_subscapular", "sf_suprailiac"];
export const JP_SITES = { MALE: ["sf_chest", "sf_abdominal", "sf_thigh"], FEMALE: ["sf_triceps", "sf_suprailiac", "sf_thigh"] };

export function durninWomersley(sex: Sex, age: number, sum: number) {
  const [, mc, mm, fc, fm] = DW.find(([to]) => age < to)!;
  return siri((sex === "MALE" ? mc : fc) - (sex === "MALE" ? mm : fm) * Math.log10(sum));
}

export function jacksonPollock3(sex: Sex, age: number, sum: number) {
  return siri(sex === "MALE"
    ? 1.10938 - 0.0008267 * sum + 0.0000016 * sum ** 2 - 0.0002574 * age
    : 1.0994921 - 0.0009929 * sum + 0.0000023 * sum ** 2 - 0.0001392 * age);
}

export type Estimate = { key: string; label: string; fatPct: number };

// Calcula lo que se pueda con los pliegues disponibles.
export function bodyFat(sex: Sex, age: number, values: Record<string, number | undefined>): Estimate[] {
  const sum = (sites: string[]) => (sites.every((s) => values[s] !== undefined) ? sites.reduce((t, s) => t + values[s]!, 0) : null);
  const out: Estimate[] = [];
  const dw = sum(DW_SITES);
  if (dw !== null && dw > 0) out.push({ key: "durnin", label: "Durnin-Womersley (4 pliegues)", fatPct: durninWomersley(sex, age, dw) });
  const jp = sum(JP_SITES[sex]);
  if (jp !== null) out.push({ key: "jackson3", label: "Jackson-Pollock (3 pliegues)", fatPct: jacksonPollock3(sex, age, jp) });
  return out.filter((e) => e.fatPct > 0 && e.fatPct < 75);
}
