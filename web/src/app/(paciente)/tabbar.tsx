"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { TabBar } from "@/components/ui/nav";

export function PatientTabs({ home, plan }: { home: ReactNode; plan: ReactNode }) {
  const path = usePathname();
  return (
    <TabBar items={[
      { href: "/mi", label: "Hoy", icon: home, current: path === "/mi" },
      { href: "/mi/plan", label: "Plan", icon: plan, current: path !== "/mi" },
    ]} />
  );
}
