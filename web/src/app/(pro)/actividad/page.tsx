import { Card } from "@/components/ui/surface";
import { activity } from "@/server/practice";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Actividad · Racio" };

const ACTIONS: Record<string, string> = {
  export: "Exportó datos", permissions: "Cambió permisos", archive: "Archivó una ficha", restore: "Recuperó una ficha", delete: "Borró una ficha",
  access: "Creó un acceso", secretary: "Dio acceso a secretaría", "create-patient": "Dio de alta", "book-visit": "Dio una cita", "cancel-visit": "Anuló una cita",
};

export default async function ActivityPage() {
  const pro = await requireProfessional();
  const rows = await activity(pro.id);
  return (
    <>
      <h1 className="text-xl">Actividad</h1>
      <Card>
        {!rows.length && <p className="text-text-muted">Todavía no hay nada registrado.</p>}
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="py-2">
              <span className="font-semibold">{ACTIONS[r.action] ?? r.action}</span>{r.target && `: ${r.target}`}
              <span className="block text-text-muted">{r.who ?? "Tú"} · {r.at.toLocaleString("es-ES", { timeZone: pro.timezone, dateStyle: "medium", timeStyle: "short" })}</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
