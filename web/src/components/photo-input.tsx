"use client";

import { Input } from "./ui/field";

// Avisa antes de enviar: un archivo mayor no llegaría al servidor.
export function PhotoInput({ label, name, accept = "image/jpeg,image/png,image/webp", hint = "JPG, PNG o WEBP, hasta 10 MB." }: { label: string; name: string; accept?: string; hint?: string }) {
  return (
    <Input label={label} name={name} type="file" accept={accept} hint={hint}
      onChange={(e) => {
        const big = (e.target.files?.[0]?.size ?? 0) > 10 * 1024 * 1024;
        e.target.setCustomValidity(big ? "El archivo debe pesar como máximo 10 MB." : "");
        e.target.reportValidity();
      }} />
  );
}
