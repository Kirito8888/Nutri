import { ActionForm } from "@/components/action-form";
import { editMyUnits } from "../../habit-actions";
import { Input, Select } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { db } from "@/server/db";
import { requirePatient } from "@/server/session";
import { newPassword } from "../../actions";

export const metadata = { title: "Ajustes · Racio" };

export default async function MySettingsPage() {
  const patient = await requirePatient();
  const account = await db.user.findUniqueOrThrow({ where: { id: patient.userId }, select: { email: true } });
  return (
    <>
      <h1 className="text-xl">Ajustes</h1>
      <Card title="Mi cuenta">
        <p className="break-words">{patient.name}</p>
        <p className="break-all text-text-muted">{account.email}</p>
        <p className="mt-2 text-text-muted">Para cambiar estos datos, habla con tu nutricionista.</p>
      </Card>
      <Card title="Unidades">
        <ActionForm action={editMyUnits} submit="Guardar unidades" variant="secondary">
<div key={patient.units} className="contents">
          <Select label="Sistema" name="units" defaultValue={patient.units}>
            <option value="metric">Métrico (kg, cm, litros)</option>
            <option value="imperial">Imperial (lb, in, fl oz)</option>
          </Select>
        </div>
</ActionForm>
      </Card>
      <Card title="Cambiar contraseña">
        <ActionForm action={newPassword} submit="Cambiar contraseña">
          <Input label="Contraseña actual" name="password" type="password" autoComplete="current-password" required />
          <Input label="Contraseña nueva" name="next" type="password" autoComplete="new-password" minLength={10} required hint="Mínimo 10 caracteres. Las demás sesiones se cerrarán." />
        </ActionForm>
      </Card>
    </>
  );
}
