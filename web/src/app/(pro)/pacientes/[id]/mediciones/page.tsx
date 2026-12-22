import { Ruler } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Card, EmptyState } from "@/components/ui/surface";
import { formatDay, today } from "@/lib/dates";
import { bmi, bmiCategory } from "@/lib/nutrition/equations";
import { num } from "@/lib/text";
import { listMeasurements } from "@/server/measurements";
import { addMeasurements } from "../../../actions";
import { loadPatient } from "../load";

export default async function MeasurementsPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const list = await listMeasurements(pro.id, patient.id);
  const weight = list.find((m) => m.typeCode === "weight")?.value;
  const height = list.find((m) => m.typeCode === "height")?.value;
  const value = weight && height ? bmi(weight, height) : null;
  return (
    <>
      <Card title="Registrar">
        <ActionForm action={addMeasurements.bind(null, patient.id)} submit="Registrar medidas">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Fecha" name="measuredOn" type="date" defaultValue={today()} max={today()} required />
            <Input label="Peso" name="weight" unit="kg" inputMode="decimal" />
            <Input label="Altura" name="height" unit="cm" inputMode="decimal" />
          </div>
        </ActionForm>
      </Card>
      <Card title="Historial">
        {value !== null && <p className="mb-4">IMC <strong>{num.format(value)}</strong> · {bmiCategory(value)}</p>}
        {list.length ? (
          <ul className="divide-y divide-border">
            {list.map((m) => (
              <li key={m.id} className="flex justify-between gap-3 py-2">
                <span>{m.type.name}<span className="block text-text-muted">{formatDay(m.measuredOn)}</span></span>
                <span className="font-semibold tabular-nums">{num.format(m.value)} {m.type.unit}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<Ruler className="size-8" />} title="Sin medidas todavía" hint="Con el peso y la altura se puede calcular la energía." />
        )}
      </Card>
    </>
  );
}
