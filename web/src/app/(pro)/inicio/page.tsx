import Link from "next/link";
import { Card } from "@/components/ui/surface";
import { formatDay } from "@/lib/dates";
import { homeSummary } from "@/server/home";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Inicio · Nutri" };

const MEAL = { AS_PLANNED: "según el plan", SKIPPED: "omitida", EDITED: "con cambios", PHOTO_ONLY: "solo foto" };
const link = "block py-2 hover:text-accent";

export default async function HomePage() {
  const pro = await requireProfessional();
  const { meals, forms, open } = await homeSummary(pro.id);
  return (
    <>
      <h1 className="text-xl">Inicio</h1>
      {open.length > 0 && (
        <Card title="Consultas sin cerrar">
          <ul className="divide-y divide-border">
            {open.map((c) => <li key={c.id}><Link className={link} href={`/pacientes/${c.patientId}/informacion`}>{c.patient.name}</Link></li>)}
          </ul>
        </Card>
      )}
      <Card title="Formularios recibidos">
        {forms.length ? (
          <ul className="divide-y divide-border">
            {forms.map((f) => (
              <li key={f.id}>
                <Link className={link} href={`/pacientes/${f.patientId}/informacion`}>
                  {f.patient.name}<span className="block text-text-muted">{f.completedAt!.toLocaleDateString("es-ES", { timeZone: pro.timezone, dateStyle: "long" })}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-text-muted">Cuando un paciente responda al formulario previo, aparecerá aquí.</p>}
      </Card>
      <Card title="Actividad de tus pacientes">
        {meals.length ? (
          <ul className="divide-y divide-border">
            {meals.map((m) => (
              <li key={m.id}>
                <Link className={link} href={`/pacientes/${m.patientId}/seguimiento?dia=${m.eatenOn}`}>
                  {m.patient.name}<span className="block text-text-muted">{m.name}, {MEAL[m.status]} · {formatDay(m.eatenOn)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-text-muted">Todavía no hay comidas registradas.</p>}
      </Card>
    </>
  );
}
