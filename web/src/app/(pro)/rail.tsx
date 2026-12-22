"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Rail } from "@/components/ui/nav";

export function ProRail({ icon }: { icon: ReactNode }) {
  const path = usePathname();
  return <Rail items={[{ href: "/pacientes", label: "Pacientes", icon, current: path.startsWith("/pacientes") }]} />;
}
