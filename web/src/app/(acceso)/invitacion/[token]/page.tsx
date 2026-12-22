import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Alert, Card } from "@/components/ui/surface";
import { findInvite } from "@/server/accounts";
import { join } from "../../actions";

export const metadata = { title: "Tu acceso · Nutri" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await findInvite(token);
  if (!invite) {
    return (
      <>
        <Alert tone="warning">Esta invitación ha caducado o ya se ha usado. Pide una nueva a tu nutricionista.</Alert>
        <p className="text-center"><Link href="/entrar" className="text-accent underline">Entrar</Link></p>
      </>
    );
  }
  return (
    <Card title={`Hola, ${invite.patient.name}`}>
      <p className="mb-4 text-text-muted">Elige una contraseña para entrar con {invite.email}.</p>
      <ActionForm action={join.bind(null, token)} submit="Crear mi acceso">
        <Input label="Contraseña" name="password" type="password" autoComplete="new-password" minLength={10} required hint="Mínimo 10 caracteres." />
      </ActionForm>
    </Card>
  );
}
