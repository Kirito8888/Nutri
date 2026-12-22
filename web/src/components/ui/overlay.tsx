"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconButton } from "./button";

// <dialog> nativo: atrapa el foco, cierra con Esc y devuelve el foco al cerrar.
export function Dialog({ open, onClose, title, footer, children }: { open: boolean; onClose: () => void; title: string; footer?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={titleId}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg bg-surface p-0 text-text shadow-pop">
      <header className="flex items-center justify-between gap-3 border-b border-border py-2 pr-2 pl-6">
        <h2 id={titleId} className="text-lg">{title}</h2>
        <IconButton label="Cerrar" onClick={onClose}><X aria-hidden className="size-5" /></IconButton>
      </header>
      <div className="max-h-[70vh] overflow-y-auto p-6">{children}</div>
      {footer && <footer className="flex justify-end gap-2 border-t border-border p-4">{footer}</footer>}
    </dialog>
  );
}
