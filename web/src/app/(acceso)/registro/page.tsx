import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Input } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { register } from "../actions";

export const metadata = { title: "Crear cuenta · Nutri" };

export default function RegisterPage() {
  return (
    <>
      <Card title="Abre tu consulta">
        <ActionForm action={register} submit="Crear cuenta">
          <Input label="Nombre y apellidos" name="name" autoComplete="name" required />
          <Input label="Correo" name="email" type="email" autoComplete="email" required />
          <Input label="Contraseña" name="password" type="password" autoComplete="new-password" minLength={10} required hint="Mínimo 10 caracteres." />
        </ActionForm>
      </Card>
      <p className="text-center">¿Ya tienes cuenta? <Link href="/entrar" className="text-accent underline">Entrar</Link></p>
    </>
  );
}
