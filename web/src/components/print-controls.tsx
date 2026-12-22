"use client";

import { useRouter } from "next/navigation";
import { Button } from "./ui/button";

export function PrintControls() {
  const router = useRouter();
  return (
    <div className="flex gap-2">
      <Button onClick={() => window.print()}>Imprimir o guardar como PDF</Button>
      <Button variant="secondary" onClick={() => router.back()}>Volver</Button>
    </div>
  );
}
