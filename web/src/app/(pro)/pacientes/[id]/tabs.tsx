"use client";

import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui/nav";

const TABS = [
  ["informacion", "Información"], ["mediciones", "Mediciones"], ["planificacion", "Planificación"],
  ["plan", "Plan"], ["recomendaciones", "Pautas"], ["entrega", "Entrega"], ["seguimiento", "Seguimiento"],
] as const;

export function ProfileTabs({ id }: { id: string }) {
  const path = usePathname();
  return <Tabs label="Ficha del paciente" items={TABS.map(([slug, label]) => ({ href: `/pacientes/${id}/${slug}`, label, icon: null, current: path.endsWith(`/${slug}`) }))} />;
}
