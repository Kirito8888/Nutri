"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button, IconButton } from "./ui/button";

// Borrado en dos pasos.
export function ConfirmDelete({ label, action, text, confirm = "Borrar" }: { label: string; action: () => Promise<void>; text?: string; confirm?: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking) {
    if (text) return <Button variant="secondary" aria-label={label} onClick={() => setAsking(true)}>{text}</Button>;
    return <IconButton label={label} onClick={() => setAsking(true)}><Trash2 aria-hidden className="size-4" /></IconButton>;
  }
  return (
    <span className="flex shrink-0 gap-1">
      <Button size="sm" variant="danger" loading={pending} autoFocus aria-label={`Confirmar: ${label}`} onClick={() => start(action)}>{confirm}</Button>
      <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>No</Button>
    </span>
  );
}
