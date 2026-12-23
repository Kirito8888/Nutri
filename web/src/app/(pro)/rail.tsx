"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Rail } from "@/components/ui/nav";

const ITEMS = [["inicio", "Inicio"], ["agenda", "Agenda"], ["pacientes", "Pacientes"], ["mensajes", "Mensajes"], ["seguimiento", "Seguimiento"], ["alimentos", "Alimentos"], ["recetas", "Recetas"], ["equivalentes", "Equivalentes"], ["plantillas", "Plantillas"]] as const;

export function ProRail({ icons, unread }: { unread: number; icons: Record<(typeof ITEMS)[number][0], ReactNode> }) {
  const path = usePathname();
  return <Rail items={ITEMS.map(([slug, label]) => ({ href: `/${slug}`, label, icon: icons[slug], current: path.startsWith(`/${slug}`), count: slug === "mensajes" ? unread : undefined }))} />;
}
