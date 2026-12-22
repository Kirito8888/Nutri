"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";
import { Input, Select } from "./ui/field";
import { Alert } from "./ui/surface";

export function FileUpload({ patientId, categories }: { patientId: string; categories: Record<string, string> }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file") as File;
    if (file.size > 10 * 1024 * 1024) return setError("El archivo debe pesar como máximo 10 MB.");
    data.set("patientId", patientId);
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/archivos", { method: "POST", body: data });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error);
      form.reset();
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "No se ha podido subir. Vuelve a intentarlo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Archivo" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required hint="PDF o imagen, hasta 10 MB." />
        <Select label="Categoría" name="category">
          {Object.entries(categories).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
      </div>
      <Button type="submit" variant="secondary" loading={busy} className="self-start">Subir archivo</Button>
    </form>
  );
}
