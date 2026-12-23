import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { DayCell, DayLegend } from "@/components/ui/nutrition";
import { Card } from "@/components/ui/surface";
import { formatDay } from "@/lib/dates";
import { followUpAll, listTags } from "@/server/practice";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Seguimiento · Racio" };

export default async function AllFollowUpPage({ searchParams }: { searchParams: Promise<{ etiqueta?: string }> }) {
  const pro = await requireProfessional();
  const { etiqueta = "" } = await searchParams;
  const [rows, tags] = await Promise.all([followUpAll(pro.id, etiqueta || undefined), listTags(pro.id)]);
  return (
    <>
      <h1 className="text-xl">Seguimiento</h1>
      <p className="text-text-muted">Los últimos 7 días de cada paciente con acceso.</p>
      {tags.length > 0 && (
        <form className="flex items-end gap-2">
          <div className="w-48"><Select label="Etiqueta" name="etiqueta" defaultValue={etiqueta}><option value="">Todas</option>{tags.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></div>
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
      )}
      <DayLegend />
      {!rows.length && <p className="text-text-muted">Todavía nadie tiene acceso a la app.</p>}
      {rows.map((r) => (
        <Card key={r.id}>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <Link href={`/pacientes/${r.id}/seguimiento`} className="font-semibold break-words hover:text-accent">{r.name}</Link>
            <span className="text-text-muted">{r.lastDay ? `Último registro: ${formatDay(r.lastDay)}` : "Sin registros"}</span>
          </div>
          <div className="grid max-w-mobile grid-cols-7 gap-1">
            {r.week.map((d) => <DayCell key={d.day} day={Number(d.day.slice(8))} month={formatDay(d.day)} state={d.state} href={`/pacientes/${r.id}/seguimiento?dia=${d.day}`} />)}
          </div>
        </Card>
      ))}
    </>
  );
}
