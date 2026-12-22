"use client";

import { EllipsisVertical } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { IconButton } from "./button";
import { cn } from "./cn";

export type MenuAction = { label: string; icon?: ReactNode; danger?: boolean; onSelect: () => void };

export function Menu({ label, actions }: { label: string; actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();

  const items = () => Array.from(root.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? []);
  const close = () => {
    setOpen(false);
    root.current?.querySelector<HTMLButtonElement>("[aria-haspopup]")?.focus();
  };

  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const outside = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open) return;
    if (e.key === "Escape") return close();
    if (e.key === "Tab") return setOpen(false);
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const all = items();
    const next = all.indexOf(document.activeElement as HTMLButtonElement) + (e.key === "ArrowDown" ? 1 : -1);
    all[(next + all.length) % all.length]?.focus();
  }

  return (
    <div ref={root} className="relative" onKeyDown={onKeyDown}>
      <IconButton label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen((v) => !v)}>
        <EllipsisVertical aria-hidden className="size-5" />
      </IconButton>
      {open && (
        <div id={id} role="menu" aria-label={label} className="absolute top-full right-0 z-10 w-56 rounded-md border border-border bg-surface p-1 shadow-pop">
          {actions.map((a) => (
            <button key={a.label} type="button" role="menuitem" tabIndex={-1}
              onClick={() => { close(); a.onSelect(); }}
              className={cn("flex h-10 w-full items-center gap-3 rounded-sm px-3 text-left hover:bg-surface-muted focus:bg-surface-muted", a.danger && "text-danger")}>
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
