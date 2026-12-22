import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { login } from "../actions";

export const metadata = { title: "Entrar · Nutri" };

export default function LoginPage() {
  return (
    <>
      <Card title="Entrar">
        <ActionForm action={login} submit="Entrar">
          <Input label="Correo" name="email" type="email" autoComplete="email" required />
          <Input label="Contraseña" name="password" type="password" autoComplete="current-password" required />
        </ActionForm>
      </Card>
      <p className="text-center"><Link href="/recuperar" className="text-accent underline">He olvidado la contraseña</Link></p>
      <p className="text-center">¿Eres nutricionista y aún no tienes cuenta? <Link href="/registro" className="text-accent underline">Crear una</Link></p>
    </>
  );
}
