import { UserPlus } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Card, CollapsibleCard, EmptyState } from "@/components/ui/surface";
import { listArchived, listPatients } from "@/server/patients";
import { requireProfessional } from "@/server/session";
import { addPatient } from "../actions";

export const metadata = { title: "Pacientes · Nutri" };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; archivados?: string }> }) {
  const pro = await requireProfessional();
  const { q = "", archivados } = await searchParams;
  const [patients, archived] = await Promise.all([listPatients(pro.id, q), listArchived(pro.id)]);
  return (
    <>
      <h1 className="text-xl">Pacientes</h1>
      <form role="search" className="flex items-end gap-2">
        <div className="flex-1"><Input label="Buscar por nombre" name="q" type="search" defaultValue={q} /></div>
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      <CollapsibleCard title="Nuevo paciente" icon={<UserPlus aria-hidden className="size-5" />} defaultOpen={!patients.length && !q}>
        <ActionForm action={addPatient} submit="Crear paciente">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nombre y apellidos" name="name" required maxLength={120} />
            <Select label="Sexo para el cálculo" name="sex" defaultValue="" required>
              <option value="" disabled>Elegir</option>
              <option value="FEMALE">Mujer</option>
              <option value="MALE">Hombre</option>
            </Select>
            <Input label="Fecha de nacimiento" name="birthDate" type="date" required />
            <Input label="País" name="country" defaultValue="España" required />
            <Input label="Correo" name="email" type="email" hint="Necesario para darle acceso." />
          </div>
        </ActionForm>
      </CollapsibleCard>
      <Card>
        {patients.length ? (
          <ul className="divide-y divide-border">
            {patients.map((p) => (
              <li key={p.id}>
                <Link href={`/pacientes/${p.id}/informacion`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-accent">
                  <span className="min-w-0 truncate font-semibold">{p.name}</span>
                  <span className="shrink-0 text-text-muted">{p.userId ? "Con acceso" : "Sin acceso"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<UserPlus className="size-8" />} title={q ? "Nadie coincide con la búsqueda" : "Aún no tienes pacientes"}
            hint={q ? "Prueba con otro nombre." : "Crea la primera ficha para empezar."} />
        )}
      </Card>
      {archived.length > 0 && (archivados ? (
        <Card title="Archivados">
          <ul className="divide-y divide-border">
            {archived.map((p) => <li key={p.id}><Link href={`/pacientes/${p.id}/informacion`} className="flex min-h-12 items-center py-2 break-words hover:text-accent">{p.name}</Link></li>)}
          </ul>
        </Card>
      ) : <p><Link href="/pacientes?archivados=1" className="text-accent underline">Ver archivados ({archived.length})</Link></p>)}
    </>
  );
}
