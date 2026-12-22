"use server";

import { CLINICAL_FIELDS } from "@/lib/clinical";
import { run, type FormState } from "@/server/action";
import { submitForm } from "@/server/clinical";

export async function answerForm(token: string, _: FormState, form: FormData) {
  return run(form, async () => {
    await submitForm(token, Object.fromEntries(CLINICAL_FIELDS.map((f) => [f.key, form.get(f.key)])));
    // El formulario cambia a un agradecimiento: el enlace ya no admite más respuestas.
    return { ok: "sent" };
  });
}
