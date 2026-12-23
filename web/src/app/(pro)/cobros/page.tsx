import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { Badge, Card } from "@/components/ui/surface";
import { listPatients } from "@/server/patients";
import { listPayments, totals } from "@/server/practice";
import { requireProfessional } from "@/server/session";
import { markPayment, newPayment } from "../practice-actions";

export const metadata = { title: "Cobros · Racio" };
const euros = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

export default async function PaymentsPage() {
  const pro = await requireProfessional();
  const [payments, patients] = await Promise.all([listPayments(pro.id), listPatients(pro.id)]);
  const t = totals(payments);
  return (
    <>
      <h1 className="text-xl">Cobros</h1>
      <p className="text-text-muted">Registro de lo cobrado y lo pendiente. Racio no cobra ni mueve dinero.</p>
      <Card><p>Cobrado: <strong>{euros.format(t.paid / 100)}</strong> · Pendiente: <strong>{euros.format(t.pending / 100)}</strong></p></Card>
      <Card title="Anotar">
        {patients.length ? (
          <ActionForm action={newPayment} submit="Anotar">
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Paciente" name="patientId">{patients.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
              <Input label="Concepto" name="concept" maxLength={120} required />
              <Input label="Importe" name="amount" unit="€" inputMode="decimal" required />
              <Input label="Forma de pago" name="method" maxLength={30} />
            </div>
            <Checkbox label="Ya está cobrado" name="paid" />
          </ActionForm>
        ) : <p className="text-text-muted">Crea antes un paciente.</p>}
      </Card>
      <Card title="Movimientos">
        {!payments.length && <p className="text-text-muted">Nada anotado.</p>}
        <ul className="divide-y divide-border">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="font-semibold break-words">{p.patient.name} · {euros.format(p.amountCents / 100)}</p>
                <p className="text-text-muted break-words">{p.concept}{p.method && ` · ${p.method}`} · {p.createdAt.toLocaleDateString("es-ES", { timeZone: pro.timezone })}</p>
              </div>
              <Badge tone={p.cancelledAt ? "danger" : p.paidAt ? "success" : "warning"}>{p.cancelledAt ? "Anulado" : p.paidAt ? "Cobrado" : "Pendiente"}</Badge>
              {!p.paidAt && !p.cancelledAt && (
                <>
                  <form action={markPayment.bind(null, p.id, "paid")}><Button type="submit" size="sm" variant="secondary">Cobrado</Button></form>
                  <form action={markPayment.bind(null, p.id, "cancelled")}><Button type="submit" size="sm" variant="ghost">Anular</Button></form>
                </>
              )}
              {(p.paidAt || p.cancelledAt) && <form action={markPayment.bind(null, p.id, "pending")}><Button type="submit" size="sm" variant="ghost">Deshacer</Button></form>}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
