import { LogOut } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { IconButton } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Card, CollapsibleCard } from "@/components/ui/surface";
import { addDays, formatWhen, today } from "@/lib/dates";
import { calendar } from "@/server/agenda";
import { listPatients } from "@/server/patients";
import { requireSecretary } from "@/server/session";
import { logout } from "../(acceso)/actions";
import { addContact, addVisit, dropVisit } from "./actions";

export const metadata = { title: "Secretaría · Racio" };

// Solo contacto y agenda: ninguna consulta de esta página toca datos clínicos.
export default async function SecretaryPage() {
  const pro = await requireSecretary();
  const [{ appointments }, patients] = await Promise.all([calendar(pro.id, today(pro.timezone), 30), listPatients(pro.id)]);
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 p-4">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-xl">Agenda de {pro.name}</h1>
        <form action={logout}><IconButton label="Cerrar sesión" type="submit"><LogOut aria-hidden className="size-5" /></IconButton></form>
      </header>
      <p className="text-text-muted">Has entrado como {pro.secretaryName}.</p>
      <Card title="Próximos 30 días">
        {!appointments.length && <p className="text-text-muted">Sin citas.</p>}
        <ul className="divide-y divide-border">
          {appointments.filter((a) => a.startAt.getTime() > Date.now() - 864e5 && a.status !== "CANCELLED").map((a) => (
            <li key={a.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{a.patient.name}</p>
                <p className="text-text-muted">{formatWhen(a.startAt, pro.timezone)}{a.patient.phone && ` · ${a.patient.phone}`}</p>
              </div>
              <ConfirmDelete label={`Anular la cita de ${a.patient.name}`} action={dropVisit.bind(null, a.id)} />
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Dar una cita">
        {patients.length ? (
          <ActionForm action={addVisit} submit="Crear cita">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Paciente" name="patientId">{patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
              <Input label="Día" name="day" type="date" defaultValue={addDays(today(pro.timezone), 1)} required />
              <Input label="Hora" name="time" type="time" step={300} required />
              <Input label="Duración" name="duration" type="number" min={5} max={480} step={5} unit="min" defaultValue={45} required />
            </div>
          </ActionForm>
        ) : <p className="text-text-muted">Todavía no hay fichas.</p>}
      </Card>
      <CollapsibleCard title="Nueva ficha">
        <ActionForm action={addContact} submit="Crear ficha">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nombre y apellidos" name="name" required maxLength={120} />
            <Select label="Sexo" name="sex" defaultValue="" required><option value="" disabled>Elegir</option><option value="FEMALE">Mujer</option><option value="MALE">Hombre</option></Select>
            <Input label="Fecha de nacimiento" name="birthDate" type="date" required />
            <Input label="Correo" name="email" type="email" />
            <Input label="Teléfono" name="phone" type="tel" maxLength={30} />
          </div>
        </ActionForm>
      </CollapsibleCard>
    </main>
  );
}
