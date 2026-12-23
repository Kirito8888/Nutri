import Link from "next/link";
import { ConfirmDelete } from "@/components/confirm-button";
import { branding } from "@/server/branding";
import { listSecretaries } from "@/server/practice";
import { smtpConfig } from "@/server/smtp";
import { editSmtp, editUnits, sendTest } from "../extra-actions";
import { dropSecretary, newSecretary } from "../practice-actions";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { Card, CollapsibleCard } from "@/components/ui/surface";
import { GROUP_LABELS } from "@/lib/measurement-types";
import { listTypes, measureRanges, visibleTypes } from "@/server/measurements";
import { pickMeasures, saveRange } from "../actions";
import { editSections } from "../plan-actions";
import { db } from "@/server/db";
import { requireProfessional } from "@/server/session";
import { FORM_QUESTIONS, TIMEZONES } from "@/server/settings";
import { dropLogo, editBranding, editFormQuestions, editPassword, editProfile } from "../manage-actions";

export const metadata = { title: "Ajustes · Racio" };

export default async function SettingsPage() {
  const pro = await requireProfessional();
  const account = await db.user.findUniqueOrThrow({ where: { id: pro.userId }, select: { email: true } });
  const hidden = pro.hiddenFormFields as string[];
  const brand = await branding(pro.id);
  const secretaries = await listSecretaries(pro.id);
  const smtp = await smtpConfig(pro.id);
  const [all, types, ranges] = await Promise.all([listTypes(), visibleTypes(pro.id), measureRanges(pro.id)]);
  return (
    <>
      <h1 className="text-xl">Ajustes</h1>
      <Card title="Tu perfil">
        <p className="mb-3 break-all text-text-muted">Entras con {account.email}</p>
        <ActionForm action={editProfile} submit="Guardar perfil">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nombre visible" name="name" defaultValue={pro.name} required maxLength={120} />
            <Input label="Número de colegiado" name="licenseNumber" defaultValue={pro.licenseNumber ?? ""} maxLength={60} />
            <Input label="Teléfono" name="phone" type="tel" defaultValue={pro.phone ?? ""} maxLength={30} />
            <Input label="Dirección" name="address" defaultValue={pro.address ?? ""} maxLength={200} />
            <Select label="Zona horaria" name="timezone" defaultValue={pro.timezone} hint="Tu horario de trabajo se lee en esta zona.">
              {TIMEZONES.map((z) => <option key={z} value={z}>{z.replaceAll("_", " ")}</option>)}
            </Select>
          </div>
        </ActionForm>
      </Card>
      <Card title="Tu marca en los documentos">
        {brand.logo && (
          <div className="mb-3 flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- incrustada */}
            <img src={brand.logo} alt="Tu logo actual" className="max-h-16 max-w-40 object-contain" />
            <ConfirmDelete label="Quitar el logo" action={dropLogo} />
          </div>
        )}
        <ActionForm action={editBranding} submit="Guardar marca" variant="secondary">
          <Input label="Logo (JPG, PNG o WEBP)" name="logo" type="file" accept=".jpg,.jpeg,.png,.webp" />
          <Checkbox label="Usar un color propio en los documentos" name="useColor" defaultChecked={!!brand.color} />
          <Input label="Color" name="color" type="color" defaultValue={brand.color ?? "#7a2f6b"} />
          <Textarea label="Pie de los documentos" name="footer" rows={2} maxLength={300} defaultValue={brand.footer ?? ""} />
        </ActionForm>
      </Card>
      <Card title="Agenda y reservas">
        <p><Link href="/agenda/horario" className="font-semibold text-accent">Horario, servicios y reserva en línea</Link></p>
      </Card>
      <Card title="Formulario previo">
        <p className="mb-3 text-text-muted">Preguntas que verá el paciente en los enlaces que crees a partir de ahora.</p>
        <ActionForm action={editFormQuestions} submit="Guardar preguntas">
          <fieldset key={hidden.join()} className="grid sm:grid-cols-2">
            <legend className="sr-only">Preguntas visibles</legend>
            {FORM_QUESTIONS.map((f) => <Checkbox key={f.key} label={f.label} name="question" value={f.key} defaultChecked={!hidden.includes(f.key)} />)}
          </fieldset>
        </ActionForm>
      </Card>
      <CollapsibleCard title="Medidas que usas">
        <ActionForm action={pickMeasures} submit="Guardar selección" variant="secondary">
<div key={types.map((t) => t.code).join()} className="contents">
          {Object.entries(GROUP_LABELS).map(([group, title]) => (
            <fieldset key={group} className="grid sm:grid-cols-3">
              <legend className="font-semibold">{title}</legend>
              {all.filter((t) => t.group === group).map((t) => <Checkbox key={t.code} label={t.name} name="code" value={t.code} defaultChecked={types.some((v) => v.code === t.code)} />)}
            </fieldset>
          ))}
        </div>
</ActionForm>
      </CollapsibleCard>
      <CollapsibleCard title="Rangos de referencia">
        <p className="mb-3 text-text-muted">Cada laboratorio usa los suyos: anota los que manejes. Deja ambos en blanco para quitar uno.</p>
        <ul className="mb-3">
          {Object.entries(ranges).map(([code, [low, high]]) => <li key={code}>{all.find((t) => t.code === code)?.name}: {low ?? "–"} a {high ?? "–"}</li>)}
        </ul>
        <ActionForm action={saveRange} submit="Guardar rango" variant="secondary">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Medida" name="code">{all.map((t) => <option key={t.code} value={t.code}>{t.name} ({t.unit})</option>)}</Select>
            <Input label="Mínimo" name="low" inputMode="decimal" />
            <Input label="Máximo" name="high" inputMode="decimal" />
          </div>
        </ActionForm>
      </CollapsibleCard>
      <Card title="Unidades">
        <ActionForm action={editUnits} submit="Guardar unidades" variant="secondary">
<div key={pro.units} className="contents">
          <Select label="Sistema" name="units" defaultValue={pro.units} hint="Peso y medidas corporales. Los alimentos siguen en gramos.">
            <option value="metric">Métrico (kg, cm)</option>
            <option value="imperial">Imperial (lb, in)</option>
          </Select>
        </div>
</ActionForm>
      </Card>
      <Card title="Secciones de comida">
        <ActionForm action={editSections} submit="Guardar secciones" variant="secondary">
<div key={(pro.mealSections as string[]).join()} className="contents">
          <Textarea label="Una por línea" name="sections" rows={5} defaultValue={(pro.mealSections as string[]).join("\n")} />
        </div>
</ActionForm>
      </Card>
      <CollapsibleCard title="Secretaría">
        <p className="mb-3 text-text-muted">Entra con su propia cuenta y solo ve la agenda y los datos de contacto: nunca la historia clínica.</p>
        <ul className="mb-3 divide-y divide-border">
          {secretaries.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-3 py-1">
              <span className="break-all">{s.name} · {s.user.email}</span>
              <ConfirmDelete label={`Quitar el acceso de ${s.name}`} action={dropSecretary.bind(null, s.id)} />
            </li>
          ))}
        </ul>
        <ActionForm action={newSecretary} submit="Crear acceso" variant="secondary">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nombre" name="name" required />
            <Input label="Correo" name="email" type="email" required />
          </div>
        </ActionForm>
      </CollapsibleCard>
      <CollapsibleCard title="Correo saliente">
        <p className="mb-3 text-text-muted">{smtp ? "Los avisos nuevos se envían desde tu cuenta." : "Sin configurar, los avisos se quedan en la bandeja local."} Muchos proveedores piden una «contraseña de aplicación». Los enlaces de los correos solo abren en este equipo.</p>
        <ActionForm action={editSmtp} submit="Guardar correo" variant="secondary">
<div key={smtp?.host ?? "sin"} className="contents">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Servidor SMTP" name="host" defaultValue={smtp?.host} placeholder="smtp.tuproveedor.com" />
            <Input label="Puerto" name="port" inputMode="numeric" defaultValue={smtp?.port ?? 587} />
            <Input label="Usuario" name="user" defaultValue={smtp?.user} autoComplete="off" />
            <Input label="Contraseña" name="password" type="password" autoComplete="new-password" hint={smtp ? "En blanco: se mantiene." : undefined} />
            <Input label="Remitente" name="from" type="email" defaultValue={smtp?.from} />
          </div>
          <Checkbox label="Quitar el correo saliente" name="remove" />
        </div>
</ActionForm>
        {smtp && <ActionForm action={sendTest} submit="Enviarme un correo de prueba" variant="ghost" size="sm" className="mt-3" />}
      </CollapsibleCard>
      <Card title="Exportar datos">
        <p className="mb-3 text-text-muted">Archivos CSV con datos de salud: guárdalos en un lugar seguro y bórralos cuando no los necesites.</p>
        <ul className="flex flex-col gap-2">
          <li><a href="/api/exportar?datos=pacientes" download className="font-semibold text-accent">Descargar fichas e historias</a></li>
          <li><a href="/api/exportar?datos=mediciones" download className="font-semibold text-accent">Descargar mediciones</a></li>
        </ul>
      </Card>
      <Card title="Cambiar contraseña">
        <ActionForm action={editPassword} submit="Cambiar contraseña">
          <Input label="Contraseña actual" name="password" type="password" autoComplete="current-password" required />
          <Input label="Contraseña nueva" name="next" type="password" autoComplete="new-password" minLength={10} required hint="Mínimo 10 caracteres. Las demás sesiones se cerrarán." />
        </ActionForm>
      </Card>
    </>
  );
}
