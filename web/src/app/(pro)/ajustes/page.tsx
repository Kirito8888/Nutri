import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { db } from "@/server/db";
import { requireProfessional } from "@/server/session";
import { FORM_QUESTIONS, TIMEZONES } from "@/server/settings";
import { editFormQuestions, editPassword, editProfile } from "../manage-actions";

export const metadata = { title: "Ajustes · Nutri" };

export default async function SettingsPage() {
  const pro = await requireProfessional();
  const account = await db.user.findUniqueOrThrow({ where: { id: pro.userId }, select: { email: true } });
  const hidden = pro.hiddenFormFields as string[];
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
      <Card title="Agenda y reservas">
        <p><Link href="/agenda/horario" className="font-semibold text-accent">Horario, servicios y reserva en línea</Link></p>
      </Card>
      <Card title="Formulario previo">
        <p className="mb-3 text-text-muted">Preguntas que verá el paciente en los enlaces que crees a partir de ahora.</p>
        <ActionForm key={hidden.join()} action={editFormQuestions} submit="Guardar preguntas">
          <fieldset className="grid sm:grid-cols-2">
            <legend className="sr-only">Preguntas visibles</legend>
            {FORM_QUESTIONS.map((f) => <Checkbox key={f.key} label={f.label} name="question" value={f.key} defaultChecked={!hidden.includes(f.key)} />)}
          </fieldset>
        </ActionForm>
      </Card>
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
