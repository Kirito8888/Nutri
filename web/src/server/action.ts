import { z } from "zod";
import { NotFound, UserError } from "./errors";

export type FormState = { error?: string; ok?: string; url?: string; values?: Record<string, string> } | undefined;

// Convierte los fallos previstos en mensaje; el resto sube tal cual (también redirect()).
export async function run(form: FormData, work: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await work()) ?? undefined;
  } catch (e) {
    const values = Object.fromEntries([...form].filter(([k, v]) => typeof v === "string" && !k.startsWith("$") && k !== "password" && k !== "next") as [string, string][]);
    if (e instanceof UserError) return { error: e.message, values };
    if (e instanceof z.ZodError) return { error: e.issues[0]?.message ?? "Revisa los datos.", values };
    if (e instanceof NotFound) return { error: "No se ha encontrado.", values };
    throw e;
  }
}

export const parse = <T extends z.ZodType>(schema: T, form: FormData): z.infer<T> => schema.parse(Object.fromEntries(form));

// Admite coma decimal.
export const decimal = (label: string, min: number, max: number) =>
  z.preprocess(
    (v) => (typeof v === "string" ? Number(v.trim().replace(",", ".") || NaN) : v),
    z.number(`${label}: escribe un número.`).min(min, `${label}: el mínimo es ${min}.`).max(max, `${label}: el máximo es ${max}.`),
  );
