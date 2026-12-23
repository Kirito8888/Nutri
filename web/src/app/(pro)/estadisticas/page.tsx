import Link from "next/link";
import { Card } from "@/components/ui/surface";
import { formatDay } from "@/lib/dates";
import { STATUS_LABEL } from "@/server/agenda";
import { reviews } from "@/server/habits";
import { statistics } from "@/server/practice";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Estadísticas · Racio" };

export default async function StatsPage() {
  const pro = await requireProfessional();
  const [s, opinions] = await Promise.all([statistics(pro.id), reviews(pro.id)]);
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
      <Card title="Valoraciones de consulta">
        {!opinions.length && <p className="text-text-muted">Todavía ninguna.</p>}
        {opinions.length > 0 && <p className="mb-2">Media: <strong>{(opinions.reduce((t, o) => t + o.score, 0) / opinions.length).toFixed(1).replace(".", ",")}</strong> de 10</p>}
        <ul className="divide-y divide-border">{opinions.map((o) => <li key={o.id} className="py-1 break-words">{o.score}/10 · {o.who ?? "Anónima"}{o.comment && <span className="block text-text-muted">{o.comment}</span>}</li>)}</ul>
      </Card>
      <Card title="Cumpleaños en los próximos 30 días">
        {!s.birthdays.length && <p className="text-text-muted">Ninguno.</p>}
        <ul>{s.birthdays.map((b) => <li key={b.id}><Link href={`/pacientes/${b.id}/informacion`} className="text-accent underline">{b.name}</Link>: {formatDay(b.next)}</li>)}</ul>
      </Card>
    </>
  );
}
