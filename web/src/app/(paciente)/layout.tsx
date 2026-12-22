import { LogOut } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { requirePatient } from "@/server/session";
import { logout } from "../(acceso)/actions";

export default async function PatientAppLayout({ children }: { children: React.ReactNode }) {
  const patient = await requirePatient();
  return (
    <div className="mx-auto flex min-h-screen max-w-mobile flex-col">
      <header className="flex h-header items-center justify-between gap-2 border-b border-border bg-surface px-4">
        <span className="truncate font-semibold">{patient.name}</span>
        <form action={logout}>
          <IconButton label="Cerrar sesión" type="submit"><LogOut aria-hidden className="size-5" /></IconButton>
        </form>
      </header>
      <main className="flex flex-col gap-3 p-4">{children}</main>
    </div>
  );
}
