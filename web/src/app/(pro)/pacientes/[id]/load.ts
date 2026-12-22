import { notFound } from "next/navigation";
import { cache } from "react";
import { NotFound } from "@/server/errors";
import { getPatient } from "@/server/patients";
import { requireProfessional } from "@/server/session";

export const loadPatient = cache(async (params: Promise<{ id: string }>) => {
  const pro = await requireProfessional();
  try {
    return { pro, patient: await getPatient(pro.id, (await params).id) };
  } catch (e) {
    if (e instanceof NotFound) notFound();
    throw e;
  }
});
