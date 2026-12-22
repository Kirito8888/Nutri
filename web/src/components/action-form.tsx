"use client";

import { useActionState, type ReactNode } from "react";
import type { FormState } from "@/server/action";
import { Button } from "./ui/button";
import { Alert } from "./ui/surface";

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

// Formulario con error, confirmación y estado de envío. React conserva el foco y
// devuelve los valores para no perder lo escrito al fallar.
export function ActionForm({ action, submit, children, className, variant, size }: {
  action: Action;
  submit: string;
  children?: ReactNode;
  className?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  return (
    <form
      action={dispatch}
      className={className ?? "flex flex-col gap-4"}
      // Restaura lo escrito: React reinicia el formulario tras cada envío.
      ref={(node) => {
        if (!node || !state?.values) return;
        queueMicrotask(() => {
          for (const [name, value] of Object.entries(state.values!)) {
            const el = node.elements.namedItem(name);
            if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
              if (el.type !== "hidden" && el.type !== "checkbox") el.value = value;
            }
          }
        });
      }}
    >
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {state?.ok && <Alert tone="success">{state.ok}</Alert>}
      {state?.url && (
        <p className="break-all">
          Enlace: <a className="text-accent underline" href={state.url}>{state.url}</a>
        </p>
      )}
      {children}
      <Button type="submit" loading={pending} variant={variant} size={size} className={className ? undefined : "self-start"}>{submit}</Button>
    </form>
  );
}
