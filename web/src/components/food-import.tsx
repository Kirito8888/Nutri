"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";
import { Input } from "./ui/field";
import { Alert } from "./ui/surface";

export function FoodImport() {
  const router = useRouter();
  const [state, setState] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setState({});
    try {
      const res = await fetch("/api/alimentos/importar", { method: "POST", body: new FormData(form) });
      const body = await res.json();
      setState(body);
      if (res.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setState({ error: "No se ha podido importar. Vuelve a intentarlo." });
    }
    setBusy(false);
  }
  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      {state.error && <Alert tone="danger">{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.ok}</Alert>}
      <Input label="Archivo CSV o JSON (FoodData Central)" name="file" type="file" accept=".csv,.json" required />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Nombre de la base" name="name" required />
        <Input label="Versión" name="version" />
        <Input label="Licencia" name="license" required hint="Comprueba que te permite usarla." />
        <Input label="Cómo citarla" name="attribution" required />
      </div>
      <Button type="submit" loading={busy} className="self-start">Importar</Button>
    </form>
  );
}
