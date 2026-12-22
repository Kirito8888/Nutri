"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Button, IconButton } from "./ui/button";

// Borrado en dos pasos.
export function ConfirmDelete({ label, action }: { label: string; action: () => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (!asking) {
    return <IconButton label={label} onClick={() => setAsking(true)}><Trash2 aria-hidden className="size-4" /></IconButton>;
  }
  return (
    <span className="flex shrink-0 gap-1">
      <Button size="sm" variant="danger" loading={pending} autoFocus aria-label={`Confirmar: ${label}`} onClick={() => start(action)}>Borrar</Button>
      <Button size="sm" variant="secondary" onClick={() => setAsking(false)}>No</Button>
    </span>
  );
}
