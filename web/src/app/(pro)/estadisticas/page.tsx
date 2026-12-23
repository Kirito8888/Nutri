import Link from "next/link";
import { Card } from "@/components/ui/surface";
import { formatDay } from "@/lib/dates";
import { STATUS_LABEL } from "@/server/agenda";
import { statistics } from "@/server/practice";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Estadísticas · Racio" };

export default async function StatsPage() {
  const pro = await requireProfessional();
  const s = await statistics(pro.id);
  return (
    <>
      <h1 className="text-xl">Estadísticas</h1>
      <Card title={`Pacientes en activo: ${s.total}`}>
        <table className="w-full text-left">
          <thead><tr className="border-b border-border"><th scope="col">Edad</th><th scope="col" className="text-right">Mujeres</th><th scope="col" className="text-right">Hombres</th></tr></thead>
          <tbody>{s.byAge.map((b) => <tr key={b.label} className="border-b border-border"><th scope="row" className="py-1 font-medium">{b.label}</th><td className="text-right tabular-nums">{b.women}</td><td className="text-right tabular-nums">{b.men}</td></tr>)}</tbody>
        </table>
      </Card>
      <Card title="Altas por mes"><ul>{s.months.map((m) => <li key={m.month} className="flex justify-between"><span>{m.month}</span><span className="tabular-nums">{m.added}</span></li>)}</ul></Card>
      <Card title="Citas de este año">
        {!s.visits.length && <p className="text-text-muted">Ninguna todavía.</p>}
        <ul>{s.visits.map((v) => <li key={v.status} className="flex justify-between"><span>{STATUS_LABEL[v.status]}</span><span className="tabular-nums">{v.count}</span></li>)}</ul>
      </Card>
      <Card title="Cumpleaños en los próximos 30 días">
        {!s.birthdays.length && <p className="text-text-muted">Ninguno.</p>}
        <ul>{s.birthdays.map((b) => <li key={b.id}><Link href={`/pacientes/${b.id}/informacion`} className="text-accent underline">{b.name}</Link>: {formatDay(b.next)}</li>)}</ul>
      </Card>
    </>
  );
}
