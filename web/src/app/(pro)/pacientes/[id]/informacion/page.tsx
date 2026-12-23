import { Download } from "lucide-react";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { ConfirmDelete } from "@/components/confirm-button";
import { FileUpload } from "@/components/file-upload";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { db } from "@/server/db";
import { listTags } from "@/server/practice";
import { tagPatient } from "../../../practice-actions";
import { Alert, Card, CollapsibleCard } from "@/components/ui/surface";
import { CLINICAL_SECTIONS, FIELD_MAX } from "@/lib/clinical";
import { formatDay, today } from "@/lib/dates";
import { num } from "@/lib/text";
import { pregnancy } from "@/lib/nutrition/equations";
import { getRecord, listForms, listObservations } from "@/server/clinical";
import { listConsultations } from "@/server/consultations";
import { listFiles } from "@/server/files";
import { observe, openConsultation, removeFile, removeObservation, saveClinical, sendForm, writeConsultation, savePregnancy } from "../../../actions";
import { archive, destroy, editPatient } from "../../../manage-actions";
import { loadPatient } from "../load";

const CATEGORIES = { BLOOD_TEST: "Analítica", REPORT: "Informe", PROGRESS_PHOTO: "Foto de evolución", MEAL_PLAN: "Plan anterior", OTHER: "Otro" };

export default async function InfoPage({ params }: { params: Promise<{ id: string }> }) {
  const { pro, patient } = await loadPatient(params);
  const [record, observations, forms, files, consultations] = await Promise.all([
    getRecord(pro.id, patient.id),
    listObservations(pro.id, patient.id),
    listForms(pro.id, patient.id),
    listFiles(pro.id, patient.id),
    listConsultations(pro.id, patient.id),
  ]);
  const preg = patient.lastPeriodOn ? pregnancy(patient.lastPeriodOn, today()) : null;
  const tags = await listTags(pro.id);
  const mine = (await db.patientTag.findMany({ where: { patientId: patient.id } })).map((t) => t.tagId);
  const current = consultations.find((c) => !c.finishedAt);
  const past = consultations.filter((c) => c.finishedAt);
  const answered = forms.find((f) => f.completedAt);
  const waiting = forms.find((f) => !f.completedAt && f.expiresAt > new Date());
  const date = (d: Date) => d.toLocaleDateString("es-ES", { timeZone: pro.timezone, dateStyle: "long" });
  const rows = [["Sexo para el cálculo", patient.sex === "FEMALE" ? "Mujer" : "Hombre"], ["País", patient.country], ["Correo", patient.email ?? "Sin correo"], ["Acceso a la app", patient.userId ? "Activo" : "Sin invitar o pendiente"]];

  return (
    <>
      <p><Link href={`/imprimir/ficha/${patient.id}`} className="font-semibold text-accent">Imprimir la ficha o guardarla en PDF</Link></p>
      <Card title="Consulta">
        {current ? (
          <ActionForm action={writeConsultation.bind(null, current.id)} submit="Guardar notas">
<div key={current.id} className="contents">
            <Textarea label={`Notas de la consulta del ${date(current.startedAt)}`} name="notes" rows={4} maxLength={5000} defaultValue={current.notes ?? ""} />
            <Button type="submit" name="finish" value="1" variant="secondary" className="self-start">Guardar y finalizar consulta</Button>
          </div>
</ActionForm>
        ) : (
          <form action={openConsultation.bind(null, patient.id)}><Button type="submit">Iniciar consulta</Button></form>
        )}
        {past.length > 0 && (
          <ul className="mt-4 divide-y divide-border border-t border-border">
            {past.map((c) => (
              <li key={c.id} className="py-2">
                <span className="font-semibold">{date(c.startedAt)}</span>
                <p className="break-words whitespace-pre-wrap text-text-muted">{c.notes ?? "Sin notas."}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CollapsibleCard title="Datos personales">
        <dl className="grid gap-4 sm:grid-cols-2">
          {rows.map(([k, v]) => <div key={k}><dt className="text-text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}
        </dl>
        <div className="mt-4 border-t border-border pt-4">
          <ActionForm action={editPatient.bind(null, patient.id)} submit="Guardar datos" variant="secondary">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Nombre y apellidos" name="name" defaultValue={patient.name} required maxLength={120} />
              <Select label="Sexo para el cálculo" name="sex" defaultValue={patient.sex}>
                <option value="FEMALE">Mujer</option>
                <option value="MALE">Hombre</option>
              </Select>
              <Input label="Fecha de nacimiento" name="birthDate" type="date" defaultValue={patient.birthDate} required />
              <Input label="País" name="country" defaultValue={patient.country} required />
              <Input label="Correo" name="email" type="email" defaultValue={patient.email ?? ""} hint={patient.userId ? "Es con el que entra en la app." : undefined} />
              <Input label="Teléfono" name="phone" type="tel" defaultValue={patient.phone ?? ""} maxLength={30} />
            </div>
          </ActionForm>
        </div>
      </CollapsibleCard>

      {patient.sex === "FEMALE" && (
        <CollapsibleCard title="Embarazo y lactancia" defaultOpen={!!(patient.lastPeriodOn || patient.lactationSince)}>
          {preg && <p className="mb-3 font-semibold">Semana {preg.week} · trimestre {preg.trimester}</p>}
          <ActionForm action={savePregnancy.bind(null, patient.id)} submit="Guardar" variant="secondary">
<div key={`${patient.lastPeriodOn}-${patient.lactationSince}`} className="contents">
            <Input label="Fecha de la última regla" name="lastPeriodOn" type="date" max={today()} defaultValue={patient.lastPeriodOn ?? ""} hint="En blanco si no está embarazada." />
            <Input label="Fecha del parto (si da el pecho)" name="lactationSince" type="date" max={today()} defaultValue={patient.lactationSince ?? ""} hint="En blanco si no está en lactancia." />
          </div>
</ActionForm>
        </CollapsibleCard>
      )}

      {tags.length > 0 && (
        <CollapsibleCard title="Etiquetas">
          <ActionForm action={tagPatient.bind(null, patient.id)} submit="Guardar etiquetas" variant="secondary">
<div key={mine.join()} className="contents">
            <fieldset className="flex flex-wrap gap-x-4"><legend className="sr-only">Etiquetas</legend>{tags.map((t) => <Checkbox key={t.id} label={t.name} name="tag" value={t.id} defaultChecked={mine.includes(t.id)} />)}</fieldset>
          </div>
</ActionForm>
        </CollapsibleCard>
      )}

      <Card title="Formulario previo">
        <div className="flex flex-col gap-3">
          {answered && <Alert tone="success">Respondido el {date(answered.completedAt!)}. Sus respuestas han completado los huecos de la historia.</Alert>}
          {answered && (
            <details>
              <summary className="text-accent">Ver las respuestas originales</summary>
              <dl className="mt-2 flex flex-col gap-2">
                {CLINICAL_SECTIONS.flatMap((s) => [...s.fields]).map((f) => {
                  const value = (answered.answers as Record<string, string | null>)[f.key];
                  return value && <div key={f.key}><dt className="text-text-muted">{f.label}</dt><dd className="break-words whitespace-pre-wrap">{value}</dd></div>;
                })}
              </dl>
            </details>
          )}
          {waiting && <p className="text-text-muted">Hay un enlace pendiente de respuesta. Crear otro anula el anterior.</p>}
          <ActionForm action={sendForm.bind(null, patient.id)} submit="Crear enlace del formulario" variant="secondary" />
        </div>
      </Card>

      <Card title="Historia clínica">
        {record?.filledBy === "PATIENT" && <p className="mb-3"><Alert>Estos datos los ha rellenado el paciente.</Alert></p>}
        <ActionForm action={saveClinical.bind(null, patient.id)} submit="Guardar historia">
          {CLINICAL_SECTIONS.map((section, i) => (
            <CollapsibleCard key={section.title} title={section.title} defaultOpen={i === 0}>
              <div className="grid gap-4 sm:grid-cols-2">
                {section.fields.map((f) => <Textarea key={f.key} label={f.label} name={f.key} maxLength={FIELD_MAX} defaultValue={record?.[f.key] ?? ""} />)}
              </div>
            </CollapsibleCard>
          ))}
        </ActionForm>
      </Card>

      <Card title="Observaciones">
        <ActionForm action={observe.bind(null, patient.id)} submit="Añadir observación" variant="secondary">
          <Input label="Fecha" name="observedOn" type="date" defaultValue={today()} max={today()} required />
          <Textarea label="Observación" name="body" maxLength={FIELD_MAX} required />
        </ActionForm>
        {observations.length > 0 && (
          <ul className="mt-4 divide-y divide-border">
            {observations.map((o) => (
              <li key={o.id} className="flex items-start gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{formatDay(o.observedOn)}</span>
                  <p className="break-words whitespace-pre-wrap">{o.body}</p>
                </div>
                <ConfirmDelete label={`Borrar observación del ${formatDay(o.observedOn)}`} action={removeObservation.bind(null, o.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Archivos">
        <p className="mb-3 text-text-muted">Solo los ves tú. En esta versión local, sube únicamente documentos ficticios.</p>
        <FileUpload patientId={patient.id} categories={CATEGORIES} />
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-border">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 py-2">
                <a href={`/api/archivos/${f.id}`} className="flex min-w-0 flex-1 items-center gap-2 hover:text-accent">
                  <Download aria-hidden className="size-4 shrink-0" />
                  <span className="min-w-0 break-all">{f.name}<span className="block text-text-muted">{CATEGORIES[f.category as keyof typeof CATEGORIES]} · {num.format(f.sizeBytes / 1024)} KB · {date(f.createdAt)}</span></span>
                </a>
                <ConfirmDelete label={`Borrar el archivo ${f.name}`} action={removeFile.bind(null, f.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <CollapsibleCard title="Archivar o borrar">
        <div className="flex flex-col gap-4">
          {!patient.archivedAt && (
            <div>
              <p className="mb-2 text-text-muted">Archivar quita su acceso y anula las citas pendientes. Sus datos se conservan y puedes recuperarla.</p>
              <ConfirmDelete label="Archivar ficha" text="Archivar ficha" confirm="Archivar" action={archive.bind(null, patient.id)} />
            </div>
          )}
          <div className="border-t border-border pt-4">
            <p className="mb-2 text-danger">Borrar elimina para siempre su historia, mediciones, planes, diario, mensajes, archivos y cuenta. No se puede deshacer.</p>
            <ActionForm action={destroy.bind(null, patient.id)} submit="Borrar para siempre" variant="danger">
              <Input label={`Para confirmarlo, escribe «${patient.name}»`} name="confirm" autoComplete="off" required />
            </ActionForm>
          </div>
        </div>
      </CollapsibleCard>
    </>
  );
}
