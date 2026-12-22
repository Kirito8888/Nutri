import { Card } from "@/components/ui/surface";
import { loadPatient } from "../load";

export default async function InfoPage({ params }: { params: Promise<{ id: string }> }) {
  const { patient } = await loadPatient(params);
  const rows = [["Sexo para el cálculo", patient.sex === "FEMALE" ? "Mujer" : "Hombre"], ["País", patient.country], ["Correo", patient.email ?? "Sin correo"], ["Acceso a la app", patient.userId ? "Activo" : "Sin invitar o pendiente"]];
  return (
    <Card title="Datos personales">
      <dl className="grid gap-4 sm:grid-cols-2">
        {rows.map(([k, v]) => (
          <div key={k}><dt className="text-text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>
        ))}
      </dl>
    </Card>
  );
}
