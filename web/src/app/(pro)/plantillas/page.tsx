import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { listTemplates } from "@/server/plans";
import { requireProfessional } from "@/server/session";
import { listTipTemplates } from "@/server/tips";
import { addSystemTemplates, deleteTemplate, dropTipTemplate, newTemplate } from "../plan-actions";

export const metadata = { title: "Plantillas · Racio" };

export default async function TemplatesPage() {
  const pro = await requireProfessional();
  const [plans, tips] = await Promise.all([listTemplates(pro.id), listTipTemplates(pro.id)]);
  return (
    <>
      <h1 className="text-xl">Plantillas</h1>
      <Card title="Planes">
        <ActionForm action={newTemplate} submit="Crear plantilla vacía" variant="secondary" className="mb-3 flex flex-wrap items-end gap-2">
          <div className="min-w-48 flex-1"><Input label="Nombre" name="name" maxLength={80} required /></div>
        </ActionForm>
        <ActionForm action={addSystemTemplates} submit="Añadir plantillas de ejemplo" variant="ghost" size="sm" className="mb-3" />
        {!plans.length && <p className="text-text-muted">Aún no hay plantillas. También puedes guardar como plantilla el plan de un paciente.</p>}
        <ul className="divide-y divide-border">
          {plans.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-1">
              <Link href={`/plantillas/${p.id}`} className="flex min-h-10 min-w-0 flex-1 items-center font-semibold break-words hover:text-accent">{p.name}</Link>
              <ConfirmDelete label={`Borrar la plantilla ${p.name}`} action={deleteTemplate.bind(null, p.id)} />
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Pautas">
        {!tips.length && <p className="text-text-muted">Guarda una pauta como plantilla desde la ficha de un paciente.</p>}
        <ul className="divide-y divide-border">
          {tips.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{t.title}</p>
                {t.body && <p className="break-words whitespace-pre-wrap text-text-muted">{t.body}</p>}
              </div>
              <ConfirmDelete label={`Borrar la pauta ${t.title}`} action={dropTipTemplate.bind(null, t.id)} />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
