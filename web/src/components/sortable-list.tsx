"use client";

import { useRef, useTransition, type ReactNode } from "react";

// Arrastrar para ordenar. Los botones de subir y bajar siguen siendo la vía con teclado.
export function SortableList({ ids, action, className, children }: { ids: string[]; action: (id: string, to: number) => Promise<void>; className?: string; children: ReactNode }) {
  const dragged = useRef<string | null>(null);
  const [, start] = useTransition();
  const itemOf = (e: React.DragEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-item]")?.dataset.item;
  return (
    <ul
      className={className}
      onDragStart={(e) => { dragged.current = itemOf(e) ?? null; }}
      onDragOver={(e) => { if (dragged.current) e.preventDefault(); }}
      onDrop={(e) => {
        e.preventDefault();
        const id = dragged.current, over = itemOf(e);
        dragged.current = null;
        if (id && over && id !== over) start(() => action(id, ids.indexOf(over)));
      }}
    >
      {children}
    </ul>
  );
}
