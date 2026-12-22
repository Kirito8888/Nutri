"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { TabBar } from "@/components/ui/nav";

const ITEMS = [["/mi", "Hoy"], ["/mi/diario", "Diario"], ["/mi/plan", "Plan"], ["/mi/mediciones", "Progreso"], ["/mi/mensajes", "Mensajes"]] as const;

export function PatientTabs({ icons, unread }: { icons: ReactNode[]; unread: number }) {
  const path = usePathname();
  const current = (href: string) =>
    href === "/mi" ? path === "/mi" : path.startsWith(href) || (href === "/mi/plan" && path.startsWith("/mi/recetas")) || (href === "/mi/mediciones" && path === "/mi/objetivos");
  return <TabBar items={ITEMS.map(([href, label], i) => ({ href, label, icon: icons[i], current: current(href), count: href === "/mi/mensajes" ? unread : undefined }))} />;
}
