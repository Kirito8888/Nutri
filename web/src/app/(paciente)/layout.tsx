import { BookOpen, Home, LogOut, MessageCircle, Settings, TrendingUp, Utensils } from "lucide-react";
import Link from "next/link";
import { IconButton } from "@/components/ui/button";
import { unreadForPatient } from "@/server/messages";
import { requirePatient } from "@/server/session";
import { logout } from "../(acceso)/actions";
import { PatientTabs } from "./tabbar";

export default async function PatientAppLayout({ children }: { children: React.ReactNode }) {
  const patient = await requirePatient();
  const unread = patient.canMessage ? await unreadForPatient(patient.id, patient.userId) : 0;
  return (
    <div className="mx-auto flex min-h-screen max-w-mobile flex-col">
      <header className="flex h-header items-center gap-2 border-b border-border bg-surface px-4 print:hidden">
        <span className="min-w-0 flex-1 truncate font-semibold">{patient.name}</span>
        <Link href="/mi/ajustes" aria-label="Ajustes" className="flex size-10 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted"><Settings aria-hidden className="size-5" /></Link>
        <form action={logout}>
          <IconButton label="Cerrar sesión" type="submit"><LogOut aria-hidden className="size-5" /></IconButton>
        </form>
      </header>
      <main className="flex flex-1 flex-col gap-3 p-4">{children}</main>
      <div className="sticky bottom-0 print:hidden">
        <PatientTabs unread={unread} icons={[Home, BookOpen, Utensils, TrendingUp, MessageCircle].map((Icon, i) => <Icon key={i} aria-hidden className="size-5" />)} />
      </div>
    </div>
  );
}
