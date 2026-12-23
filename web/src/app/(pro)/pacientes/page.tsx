import { UserPlus } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { Badge, Card, CollapsibleCard, EmptyState } from "@/components/ui/surface";
import { listArchived } from "@/server/patients";
import { filterPatients, listTags } from "@/server/practice";
import { dropTag, newTag, uploadPatients } from "../practice-actions";
import { requireProfessional } from "@/server/session";
import { addPatient } from "../actions";

export const metadata = { title: "Pacientes · Racio" };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; archivados?: string; etiqueta?: string; acceso?: string; activos?: string }> }) {
  const pro = await requireProfessional();
  const { q = "", archivados, etiqueta = "", acceso = "", activos } = await searchParams;
  const access = acceso === "con" || acceso === "sin" ? acceso : undefined;
  const [patients, archived, tags] = await Promise.all([filterPatients(pro.id, { q, tagId: etiqueta || undefined, access, active: activos === "1" }), listArchived(pro.id), listTags(pro.id)]);
  const filtered = !!(q || etiqueta || access || activos);
  return (
    <>
      <h1 className="text-xl">Pacientes</h1>
      <p className="flex flex-wrap gap-4 font-semibold text-accent"><Link href="/estadisticas">Estadísticas</Link><Link href="/cobros">Cobros</Link><Link href="/actividad">Actividad</Link></p>
      <form role="search" className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1"><Input label="Buscar por nombre" name="q" type="search" defaultValue={q} /></div>
        <div className="w-40"><Select label="Etiqueta" name="etiqueta" defaultValue={etiqueta}><option value="">Todas</option>{tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
        <div className="w-36"><Select label="Acceso" name="acceso" defaultValue={acceso}><option value="">Todos</option><option value="con">Con acceso</option><option value="sin">Sin acceso</option></Select></div>
        <Checkbox label="Activos este mes" name="activos" value="1" defaultChecked={activos === "1"} />
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      <CollapsibleCard title="Nuevo paciente" icon={<UserPlus aria-hidden className="size-5" />} defaultOpen={!patients.length && !filtered}>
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
                  <span className="min-w-0 truncate font-semibold">{p.name} {p.tags.map((t) => <Badge key={t.tagId}>{t.tag.name}</Badge>)}</span>
                  <span className="shrink-0 text-text-muted">{p.userId ? "Con acceso" : "Sin acceso"}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<UserPlus className="size-8" />} title={filtered ? "Nadie coincide con la búsqueda" : "Aún no tienes pacientes"}
            hint={filtered ? "Cambia los filtros." : "Crea la primera ficha para empezar."} />
        )}
      </Card>
      <CollapsibleCard title="Etiquetas">
        <ul className="mb-3 divide-y divide-border">
          {tags.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-1">
              <span>{t.name} <span className="text-text-muted">({t._count.patients})</span></span>
              <ConfirmDelete label={`Borrar la etiqueta ${t.name}`} action={dropTag.bind(null, t.id)} />
            </li>
          ))}
        </ul>
        <ActionForm action={newTag} submit="Crear etiqueta" variant="secondary" className="flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1"><Input label="Nombre" name="name" maxLength={30} required /></div>
        </ActionForm>
      </CollapsibleCard>
      <CollapsibleCard title="Importar pacientes (CSV)">
        <ActionForm action={uploadPatients} submit="Importar" variant="secondary">
          <Input label="Archivo CSV" name="file" type="file" accept=".csv" required hint="Columnas: nombre, sexo, nacimiento. Opcionales: pais, correo, telefono." />
        </ActionForm>
      </CollapsibleCard>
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
