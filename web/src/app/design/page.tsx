"use client";

import { CalendarDays, ClipboardList, Copy, Home, Inbox, MessageSquare, Plus, Ruler, Target, Trash2, User, Users, Utensils } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { Menu } from "@/components/ui/menu";
import { Rail, TabBar, Tabs } from "@/components/ui/nav";
import { DayCell, DayLegend, NutrientMeter, type DayState } from "@/components/ui/nutrition";
import { Dialog } from "@/components/ui/overlay";
import { Alert, Badge, Card, CollapsibleCard, EmptyState, Skeleton } from "@/components/ui/surface";

// Muestrario del sistema de diseño. Todos los datos son ficticios.
const week: DayState[] = ["ok", "ok", "changed", "off", "ok", "none", "none"];
const icon = "size-5";

export default function DesignPage() {
  const [open, setOpen] = useState(false);
  const [last, setLast] = useState("");

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <Rail items={[
        { href: "/design", label: "Inicio", icon: <Home aria-hidden className={icon} />, current: true },
        { href: "/design#agenda", label: "Agenda", icon: <CalendarDays aria-hidden className={icon} /> },
        { href: "/design#pacientes", label: "Pacientes", icon: <Users aria-hidden className={icon} /> },
        { href: "/design#mensajes", label: "Mensajes", icon: <MessageSquare aria-hidden className={icon} />, count: 2 },
      ]} />

      <main className="mx-auto flex w-full max-w-content min-w-0 flex-col gap-6 p-4 md:p-8">
        <header>
          <h1 className="text-xl">Sistema de diseño</h1>
          <p className="text-text-muted">Componentes base, con datos de ejemplo.</p>
        </header>

        <Tabs label="Ficha del paciente" items={[
          { href: "/design#informacion", label: "Información", icon: <User aria-hidden className="size-4" /> },
          { href: "/design#mediciones", label: "Mediciones", icon: <Ruler aria-hidden className="size-4" /> },
          { href: "/design#plan", label: "Plan", icon: <Utensils aria-hidden className="size-4" />, current: true },
          { href: "/design#seguimiento", label: "Seguimiento", icon: <Target aria-hidden className="size-4" /> },
        ]} />

        <Card title="Botones">
          <div className="flex flex-wrap items-center gap-3">
            <Button>Guardar cambios</Button>
            <Button variant="secondary">Cancelar</Button>
            <Button variant="ghost"><Plus aria-hidden className="size-4" />Añadir alimento</Button>
            <Button variant="danger">Borrar paciente</Button>
            <Button loading>Publicando</Button>
            <Button disabled>No disponible</Button>
            <Button size="sm">Pequeño</Button>
            <Button size="lg">Grande</Button>
            <IconButton label="Duplicar"><Copy aria-hidden className={icon} /></IconButton>
            <Menu label="Opciones del alimento" actions={[
              { label: "Duplicar línea", icon: <Copy aria-hidden className="size-4" />, onSelect: () => setLast("Línea duplicada") },
              { label: "Quitar del plan", icon: <Trash2 aria-hidden className="size-4" />, danger: true, onSelect: () => setLast("Línea quitada") },
            ]} />
            <Button variant="secondary" onClick={() => setOpen(true)}>Abrir diálogo</Button>
          </div>
          <p role="status" className="mt-3 text-text-muted">{last}</p>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[1fr_var(--spacing-aside)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Card title="Formulario">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Nombre y apellidos" placeholder="Lucía Ejemplo" />
                <Select label="Sexo para el cálculo" defaultValue="f">
                  <option value="f">Mujer</option>
                  <option value="m">Hombre</option>
                </Select>
                <Input label="Peso" unit="kg" inputMode="decimal" hint="Admite coma decimal." />
                <Input label="Altura" unit="cm" defaultValue="17" error="Introduce una altura entre 40 y 250 cm." />
                <Input label="País" defaultValue="España" disabled />
                <Textarea label="Observaciones" />
              </div>
              <Checkbox label="Puede registrar su peso desde la app" defaultChecked className="mt-4" />
            </Card>

            <CollapsibleCard title="Historia dietética" icon={<ClipboardList aria-hidden className={icon} />} defaultOpen>
              <EmptyState icon={<Inbox className="size-8" />} title="Todavía no hay nada anotado"
                hint="Escríbela durante la consulta o envía el formulario previo."
                action={<Button size="sm" variant="secondary">Enviar formulario</Button>} />
            </CollapsibleCard>

            <Card title="Avisos y estados">
              <div className="flex flex-col gap-3">
                <Alert tone="success">Plan publicado. El paciente ya puede verlo.</Alert>
                <Alert>Estos datos los ha rellenado el paciente.</Alert>
                <Alert tone="warning">El plan supera el objetivo de energía.</Alert>
                <Alert tone="danger">No se ha podido guardar. Vuelve a intentarlo.</Alert>
                <div className="flex flex-wrap gap-2">
                  <Badge tone="success">Confirmada</Badge>
                  <Badge tone="warning">Sin confirmar</Badge>
                  <Badge tone="danger">Rechazada</Badge>
                  <Badge>Caducada</Badge>
                </div>
                <div aria-busy="true" className="flex flex-col gap-2">
                  <span className="sr-only">Cargando</span>
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            </Card>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <Card title="Análisis del día">
              <div className="flex flex-col gap-4">
                <NutrientMeter label="Energía" value={1821} target={1900} unit="kcal" series="energy" />
                <NutrientMeter label="Proteína" value={96.8} target={120} unit="g" series="protein" />
                <NutrientMeter label="Hidratos" value={240} target={200} unit="g" series="carbs" />
                <NutrientMeter label="Grasas" value={60} target={65} unit="g" series="fat" />
                <NutrientMeter label="Fibra" value={23.2} target={30} unit="g" series="fiber" />
                <NutrientMeter label="Vitamina D" value={null} unit="µg" series="energy" />
              </div>
            </Card>

            <Card title="Cumplimiento">
              <div className="mb-4 grid grid-cols-7 gap-1">
                {week.map((state, i) => <DayCell key={i} day={11 + i} month="enero" state={state} />)}
              </div>
              <DayLegend />
            </Card>

            <Card title="App del paciente" className="max-w-mobile">
              <div className="overflow-hidden rounded-lg border border-border">
                <div className="flex items-center gap-3 p-3">
                  <Utensils aria-hidden className="size-8 text-text-muted" />
                  <div className="flex-1">
                    <p className="font-semibold">Desayuno</p>
                    <p className="text-text-muted">08:30 · 420 kcal</p>
                  </div>
                  <Badge>Pendiente</Badge>
                </div>
                <div className="grid grid-cols-3 gap-2 p-3 pt-0">
                  <Button size="sm" variant="secondary">Omitida</Button>
                  <Button size="sm" variant="secondary">Editar</Button>
                  <Button size="sm">Según plan</Button>
                </div>
                <TabBar items={[
                  { href: "/design#hoy", label: "Hoy", icon: <Home aria-hidden className={icon} />, current: true },
                  { href: "/design#miplan", label: "Plan", icon: <Utensils aria-hidden className={icon} /> },
                  { href: "/design#objetivos", label: "Objetivos", icon: <Target aria-hidden className={icon} /> },
                  { href: "/design#chat", label: "Mensajes", icon: <MessageSquare aria-hidden className={icon} />, count: 1 },
                ]} />
              </div>
            </Card>
          </div>
        </div>
      </main>

      <Dialog open={open} onClose={() => setOpen(false)} title="Registrar mediciones"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancelar</Button><Button onClick={() => setOpen(false)}>Registrar</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Fecha" type="date" defaultValue="2027-01-11" />
          <Input label="Peso" unit="kg" inputMode="decimal" />
          <Input label="Cintura" unit="cm" inputMode="decimal" />
          <Input label="Cadera" unit="cm" inputMode="decimal" />
        </div>
      </Dialog>
    </div>
  );
}
