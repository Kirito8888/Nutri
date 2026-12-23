import { Bookmark } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { FoodPicker } from "@/components/food-picker";
import { ConfirmDelete } from "@/components/confirm-button";
import { IconButton } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { TIP_KINDS } from "@/lib/snapshot";
import { listTips, listTipTemplates } from "@/server/tips";
import { avoid, dropTip, keepTip, newTip, useTipTemplate } from "../../../plan-actions";
import { loadPatient } from "../load";

export default async function TipsPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [tips, templates] = await Promise.all([listTips(pro.id, patient.id), listTipTemplates(pro.id)]);
  return (
    <>
      <p className="text-text-muted">El paciente las ve cuando publicas el plan.</p>
      {Object.entries(TIP_KINDS).map(([kind, title]) => {
        const list = tips.filter((t) => t.kind === kind);
        return list.length > 0 && (
          <Card key={kind} title={title}>
            <ul className="divide-y divide-border">
              {list.map((t) => (
                <li key={t.id} className="flex items-start gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold break-words">{t.title}</p>
                    {t.body && <p className="break-words whitespace-pre-wrap">{t.body}</p>}
                  </div>
                  <form action={keepTip.bind(null, t.id)}>
                    <IconButton label={`Guardar «${t.title}» como plantilla`} type="submit"><Bookmark aria-hidden className="size-4" /></IconButton>
                  </form>
                  <ConfirmDelete label={`Borrar ${t.title}`} action={dropTip.bind(null, t.id)} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      <Card title="Alimento a evitar">
        <FoodPicker action={avoid.bind(null, patient.id)} label="Buscar en el catálogo" submit="Añadir" />
      </Card>
      <Card title="Añadir una pauta">
        <ActionForm action={newTip.bind(null, patient.id)} submit="Añadir pauta">
          <Select label="Tipo" name="kind">{Object.entries(TIP_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Input label="Título" name="title" maxLength={120} required placeholder="Dos litros de agua al día" />
          <Textarea label="Detalle (opcional)" name="body" maxLength={2000} />
          <div className="grid gap-3 sm:grid-cols-4">
            <Input label="Agua al día" name="ml" unit="ml" inputMode="numeric" hint="Solo para «Agua»." />
            <Input label="MET" name="met" inputMode="decimal" hint="Solo actividad." />
            <Input label="Minutos" name="minutes" inputMode="numeric" hint="Solo actividad." />
            <Input label="Veces por semana" name="perWeek" inputMode="numeric" hint="Solo actividad." />
          </div>
        </ActionForm>
      </Card>
      {templates.length > 0 && (
        <Card title="Desde una plantilla">
          <ActionForm action={useTipTemplate.bind(null, patient.id)} submit="Añadir" variant="secondary">
            <Select label="Plantilla" name="templateId">{templates.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</Select>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
