import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

export type NavItem = { href: string; label: string; icon: ReactNode; current?: boolean; count?: number };

function Count({ n }: { n?: number }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1 -right-1 min-w-4 rounded-pill bg-danger px-1 text-center text-xs text-on-accent">
      {n}
      <span className="sr-only"> sin leer</span>
    </span>
  );
}

// Profesional: columna de iconos en escritorio, fila desplazable en pantallas estrechas.
export function Rail({ items }: { items: NavItem[] }) {
  return (
    <nav aria-label="Principal" className="flex gap-0 overflow-x-auto border-b border-border bg-surface p-2 md:sticky md:top-0 md:h-screen md:w-rail md:flex-col md:gap-1 md:overflow-visible md:border-r md:border-b-0">
      {items.map((i) => (
        <Link key={i.href} href={i.href} title={i.label} aria-current={i.current ? "page" : undefined}
          className={cn("relative flex size-11 shrink-0 md:size-12 items-center justify-center rounded-md", i.current ? "bg-accent-soft text-accent" : "text-text-muted hover:bg-surface-muted hover:text-text")}>
          {i.icon}
          <span className="sr-only">{i.label}</span>
          <Count n={i.count} />
        </Link>
      ))}
    </nav>
  );
}

// Pestañas que son rutas: enlaces con aria-current, no role="tab".
export function Tabs({ label, items }: { label: string; items: Omit<NavItem, "count">[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b border-border">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.current ? "page" : undefined}
          className={cn("flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 font-semibold", i.current ? "border-accent text-accent" : "border-transparent text-text-muted hover:text-text")}>
          {i.icon}
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

// Paciente: barra inferior.
export function TabBar({ items }: { items: NavItem[] }) {
  return (
    <nav aria-label="Secciones" className="flex h-tabbar items-stretch border-t border-border bg-surface">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={i.current ? "page" : undefined}
          className={cn("flex flex-1 flex-col items-center justify-center gap-1 text-xs", i.current ? "text-accent" : "text-text-muted")}>
          <span className="relative">
            {i.icon}
            <Count n={i.count} />
          </span>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
