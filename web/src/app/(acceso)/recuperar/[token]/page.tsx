import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Alert, Card } from "@/components/ui/surface";
import { findReset } from "@/server/accounts";
import { chooseNewPassword } from "../../actions";

export const metadata = { title: "Nueva contraseña · Racio", referrer: "no-referrer" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const reset = await findReset(token);
  if (!reset) {
    return (
      <>
        <Alert tone="warning">Este enlace ha caducado o ya se ha usado.</Alert>
        <p className="text-center"><Link href="/recuperar" className="text-accent underline">Pedir otro</Link></p>
      </>
    );
  }
  return (
    <Card title="Nueva contraseña">
      <p className="mb-4 text-text-muted">Para {reset.user.email}. Se cerrarán las demás sesiones.</p>
      <ActionForm action={chooseNewPassword.bind(null, token)} submit="Guardar y entrar">
        <Input label="Contraseña" name="password" type="password" autoComplete="new-password" minLength={10} required hint="Mínimo 10 caracteres." />
      </ActionForm>
    </Card>
  );
}
