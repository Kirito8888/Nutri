"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Rail } from "@/components/ui/nav";

export function ProRail({ home, patients }: { home: ReactNode; patients: ReactNode }) {
  const path = usePathname();
  return (
    <Rail items={[
      { href: "/inicio", label: "Inicio", icon: home, current: path === "/inicio" },
      { href: "/pacientes", label: "Pacientes", icon: patients, current: path.startsWith("/pacientes") },
    ]} />
  );
}
