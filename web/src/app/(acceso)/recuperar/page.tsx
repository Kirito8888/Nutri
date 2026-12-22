import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { askReset } from "../actions";

export const metadata = { title: "Recuperar contraseña · Nutri" };

export default function RecoverPage() {
  return (
    <>
      <Card title="Recuperar contraseña">
        <p className="mb-4 text-text-muted">Escribe el correo con el que entras y te mandamos un enlace para elegir otra.</p>
        <ActionForm action={askReset} submit="Enviar enlace">
          <Input label="Correo" name="email" type="email" autoComplete="email" required />
        </ActionForm>
      </Card>
      <p className="text-center"><Link href="/entrar" className="text-accent underline">Volver a entrar</Link></p>
    </>
  );
}
