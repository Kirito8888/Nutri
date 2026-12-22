"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { Alert } from "@/components/ui/surface";
import { CLINICAL_SECTIONS, FIELD_MAX, type ClinicalKey } from "@/lib/clinical";
import { answerForm } from "./actions";

export function AssessmentFields({ token, fields }: { token: string; fields: ClinicalKey[] }) {
  const [state, dispatch, pending] = useActionState(answerForm.bind(null, token), undefined);
  if (state?.ok) return <Alert tone="success">Gracias. Tus respuestas ya están en tu ficha.</Alert>;
  return (
    <form action={dispatch} className="flex flex-col gap-4">
      {state?.error && <Alert tone="danger">{state.error}</Alert>}
      {CLINICAL_SECTIONS.map((section) => {
        const shown = section.fields.filter((f) => fields.includes(f.key));
        return shown.length > 0 && (
          <fieldset key={section.title} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4">
            <legend className="px-1 text-base font-semibold">{section.title}</legend>
            {shown.map((f) => <Textarea key={f.key} label={f.label} name={f.key} rows={2} maxLength={FIELD_MAX} defaultValue={state?.values?.[f.key]} />)}
          </fieldset>
        );
      })}
      <Button type="submit" size="lg" loading={pending}>Enviar respuestas</Button>
    </form>
  );
}
