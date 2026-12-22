"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-mobile flex-col items-center justify-center gap-3 p-4 text-center">
      <h1 className="text-xl">Algo ha fallado</h1>
      <p className="text-text-muted">No se ha podido completar. Lo que ya habías guardado sigue ahí.</p>
      <Button onClick={reset}>Reintentar</Button>
      <Link href="/" className="font-semibold text-accent">Ir al inicio</Link>
    </main>
  );
}
