import { Activity, Apple, ArrowLeftRight, CalendarDays, ChefHat, Copy, Home, LogOut, MessageCircle, Settings, Users } from "lucide-react";
import Link from "next/link";
import { IconButton } from "@/components/ui/button";
import { unreadForProfessional } from "@/server/messages";
import { requireProfessional } from "@/server/session";
import { logout } from "../(acceso)/actions";
import { ProRail } from "./rail";

export default async function ProLayout({ children }: { children: React.ReactNode }) {
  const pro = await requireProfessional();
  const unread = await unreadForProfessional(pro.id);
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <ProRail unread={unread} icons={{
        inicio: <Home aria-hidden className="size-5" />,
        agenda: <CalendarDays aria-hidden className="size-5" />,
        mensajes: <MessageCircle aria-hidden className="size-5" />,
        seguimiento: <Activity aria-hidden className="size-5" />,
        pacientes: <Users aria-hidden className="size-5" />,
        alimentos: <Apple aria-hidden className="size-5" />,
        recetas: <ChefHat aria-hidden className="size-5" />,
        equivalentes: <ArrowLeftRight aria-hidden className="size-5" />,
        plantillas: <Copy aria-hidden className="size-5" />,
      }} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-header print:hidden items-center justify-end gap-2 border-b border-border bg-surface px-4">
          <span className="truncate text-text-muted">{pro.name}</span>
          <Link href="/ajustes" aria-label="Ajustes" className="flex size-10 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted"><Settings aria-hidden className="size-5" /></Link>
          <form action={logout}>
            <IconButton label="Cerrar sesión" type="submit"><LogOut aria-hidden className="size-5" /></IconButton>
          </form>
        </header>
        <main className="mx-auto flex w-full max-w-content flex-col gap-4 p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
