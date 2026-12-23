import { ageMonths, lastMonth, percentile, zScore, type Indicator } from "@/lib/nutrition/growth";
import { bmi } from "@/lib/nutrition/equations";
import { listMeasurements } from "./measurements";
import { getPatient } from "./patients";

// Series de crecimiento de un menor: peso, talla e IMC (con la talla más reciente hasta ese día).
export async function growth(professionalId: string, patientId: string) {
  const patient = await getPatient(professionalId, patientId);
  const all = (await listMeasurements(professionalId, patientId)).slice().reverse();
  const at = (day: string) => ageMonths(patient.birthDate, day);
  const series: Record<Indicator, { day: string; months: number; value: number }[]> = { weight: [], height: [], bmi: [] };
  let height: number | undefined, heightDay = "";
  for (const day of [...new Set(all.map((m) => m.measuredOn))]) {
    const h = all.findLast((m) => m.measuredOn === day && m.typeCode === "height")?.value;
    const w = all.findLast((m) => m.measuredOn === day && m.typeCode === "weight")?.value;
    if (h) { height = h; heightDay = day; series.height.push({ day, months: at(day), value: h }); }
    if (w) series.weight.push({ day, months: at(day), value: w });
    // Un niño crece deprisa: la talla vale para el IMC como mucho 90 días.
    if (w && height && Date.parse(day) - Date.parse(heightDay) <= 90 * 864e5) series.bmi.push({ day, months: at(day), value: bmi(w, height) });
  }
  const summary = (Object.keys(series) as Indicator[]).flatMap((indicator) => {
    const p = series[indicator].filter((x) => x.months >= 0 && x.months <= lastMonth(indicator)).at(-1);
    const z = p ? zScore(patient.sex, indicator, p.months, p.value) : null;
    return p && z !== null ? [{ indicator, ...p, z, percentile: percentile(z) }] : [];
  });
  return { sex: patient.sex, series, summary };
}
