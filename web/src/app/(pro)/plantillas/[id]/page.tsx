import Link from "next/link";
import { notFound } from "next/navigation";
import { PlanEditor } from "@/components/plan-editor";
import { NotFound } from "@/server/errors";
import { getPlan } from "@/server/plans";
import { requireProfessional } from "@/server/session";

export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ grupo?: string }> }) {
  const pro = await requireProfessional();
  const { id } = await params;
  const plan = await getPlan(pro.id, id).catch((e) => {
    if (e instanceof NotFound) notFound();
    throw e;
  });
  if (plan.kind !== "TEMPLATE") notFound();
  return (
    <>
      <p><Link href="/plantillas" className="text-accent underline">Plantillas</Link></p>
      <h1 className="text-xl break-words">{plan.name}</h1>
      <PlanEditor professionalId={pro.id} planId={plan.id} base={`/plantillas/${plan.id}`} group={(await searchParams).grupo} target={null} />
    </>
  );
}
