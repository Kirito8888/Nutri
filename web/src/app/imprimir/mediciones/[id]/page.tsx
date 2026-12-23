import { PrintControls } from "@/components/print-controls";
import { PrintFooter, PrintHeader } from "@/components/print-header";
import { GrowthCard } from "@/components/growth-card";
import { ADULT_AGE, ageOn } from "@/lib/nutrition/equations";
import { TrendChart } from "@/components/trend-chart";
import { formatDay, today } from "@/lib/dates";
import { GROUP_LABELS } from "@/lib/measurement-types";
import { num } from "@/lib/text";
import { show as convert, unitOf, units } from "@/lib/units";
import { listMeasurements, measureRanges, outOfRange } from "@/server/measurements";
import { requireProfessional } from "@/server/session";
import { loadPatient } from "../../../(pro)/pacientes/[id]/load";

export const metadata = { title: "Informe de mediciones" };

export default async function PrintMeasurementsPage({ params }: { params: Promise<{ id: string }> }) {
  await requireProfessional();
  const { pro, patient } = await loadPatient(params);
  const [list, ranges] = await Promise.all([listMeasurements(pro.id, patient.id), measureRanges(pro.id)]);
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="print:hidden"><PrintControls /></div>
      <PrintHeader professionalId={pro.id} title={`Mediciones de ${patient.name}`} subtitle={formatDay(today(pro.timezone))} />
      {!list.length && <p className="text-text-muted">Todavía no hay mediciones.</p>}
      {Object.entries(GROUP_LABELS).map(([group, title]) => {
        const codes = [...new Set(list.filter((m) => m.type.group === group).map((m) => m.typeCode))];
        return codes.length > 0 && (
          <section key={group}>
            <h2 className="border-b border-border pb-1 text-lg">{title}</h2>
            {codes.map((code) => {
              const rows = list.filter((m) => m.typeCode === code);
              const { name, unit } = rows[0]!.type;
              return (
                <div key={code} className="mt-3 break-inside-avoid">
                  <h3 className="font-semibold">{name} ({unitOf(unit, units(pro.units))})</h3>
                  <p className="tabular-nums">{rows.map((m) => `${formatDay(m.measuredOn)}: ${num.format(convert(m.value, unit, units(pro.units)))}${outOfRange(ranges, code, m.value) ? ` (${outOfRange(ranges, code, m.value)})` : ""}`).join(" · ")}</p>
                  {rows.length > 1 && code === "weight" && <TrendChart title={name} unit={unitOf(unit, units(pro.units))} points={[...rows].reverse().map((m) => ({ day: m.measuredOn, label: formatDay(m.measuredOn), value: convert(m.value, unit, units(pro.units)) }))} />}
                </div>
              );
            })}
          </section>
        );
      })}
      {ageOn(patient.birthDate, today()) < ADULT_AGE && <GrowthCard professionalId={pro.id} patientId={patient.id} system={units(pro.units)} />}
      <PrintFooter professionalId={pro.id} />
    </main>
  );
}
