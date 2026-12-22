import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Card, CollapsibleCard } from "@/components/ui/surface";
import { listServices } from "@/server/agenda";
import { NotFound } from "@/server/errors";
import { getPatient, listPatients } from "@/server/patients";
import { requireProfessional } from "@/server/session";
import { newAppointment, newEvent } from "../../agenda-actions";
import { VisitFields } from "../fields";

export const metadata = { title: "Nueva cita · Racio" };

export default async function NewVisitPage({ searchParams }: { searchParams: Promise<{ paciente?: string; q?: string; dia?: string }> }) {
  const pro = await requireProfessional();
  const { paciente, q = "", dia } = await searchParams;
  const patient = paciente
    ? await getPatient(pro.id, paciente).catch((e) => {
        if (e instanceof NotFound) notFound();
        throw e;
      })
    : null;
  const [services, patients] = await Promise.all([listServices(pro.id), patient ? [] : listPatients(pro.id, q)]);
  const keep = dia ? `&dia=${dia}` : "";
  return (
    <>
      <p><Link href="/agenda" className="text-accent underline">Agenda</Link></p>
      <h1 className="text-xl">Nueva cita</h1>
      {!patient ? (
        <Card title="Paso 1 de 2: ¿para quién?">
          <form role="search" className="mb-3 flex items-end gap-2">
            {dia && <input type="hidden" name="dia" value={dia} />}
            <div className="flex-1"><Input label="Buscar paciente" name="q" type="search" defaultValue={q} /></div>
            <Button type="submit" variant="secondary">Buscar</Button>
          </form>
          <ul className="divide-y divide-border">
            {patients.map((p) => (
              <li key={p.id}><Link href={`/agenda/nueva?paciente=${p.id}${keep}`} className="flex min-h-10 items-center py-2 font-semibold break-words hover:text-accent">{p.name}</Link></li>
            ))}
          </ul>
          {!patients.length && <p className="text-text-muted">Nadie coincide.</p>}
          <p className="mt-2"><Link href="/pacientes" className="text-accent underline">Registrar un paciente nuevo</Link></p>
        </Card>
      ) : (
        <Card title="Paso 2 de 2: datos de la cita">
          <p className="mb-3">Para <strong className="break-words">{patient.name}</strong>. <Link href={`/agenda/nueva${dia ? `?dia=${dia}` : ""}`} className="text-accent underline">Cambiar</Link></p>
          <ActionForm action={newAppointment.bind(null, patient.id)} submit="Crear cita">
            <VisitFields services={services} values={{ day: dia }} />
          </ActionForm>
        </Card>
      )}
      <CollapsibleCard title="Bloquear un rato con un evento personal">
        <ActionForm action={newEvent} submit="Añadir evento">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-3"><Input label="Título" name="title" maxLength={80} required /></div>
            <Input label="Día" name="day" type="date" defaultValue={dia} required />
            <Input label="Hora" name="time" type="time" step={300} required />
            <Input label="Duración" name="duration" type="number" min={5} max={480} step={5} unit="min" defaultValue={60} required />
          </div>
        </ActionForm>
      </CollapsibleCard>
    </>
  );
}
