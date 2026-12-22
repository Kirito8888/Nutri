"use client";

import { useEffect } from "react";

// Marca como leído cuando la conversación ya se está viendo.
export function MarkRead({ action }: { action: () => Promise<void> }) {
  useEffect(() => {
    void action();
  }, [action]);
  return null;
}
