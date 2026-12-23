import { Apple, CalendarDays, FileText, LineChart, ShieldCheck, Smartphone } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/surface";
import { currentUser } from "@/server/session";

export const metadata = { title: "Racio · Software para nutricionistas", description: "Pacientes, cálculo nutricional, planes de alimentación y seguimiento, con los datos en tu equipo." };

const FEATURES = [
  { icon: LineChart, title: "Cálculo de necesidades", text: "Varias ecuaciones basales, embarazo y lactancia, y percentiles de la OMS para menores." },
  { icon: Apple, title: "Planes con sus números", text: "Cientos de alimentos con vitaminas y minerales, recetas y equivalentes que se calculan solos." },
  { icon: CalendarDays, title: "Agenda y reservas", text: "Tu horario, tus servicios y los avisos de cada cita en un mismo sitio." },
  { icon: Smartphone, title: "Diario del paciente", text: "Lo que come, el agua y la actividad, comparado con lo que le pautaste." },
  { icon: FileText, title: "Documentos con tu marca", text: "Plan, ficha, mediciones y recetas en PDF, con tu logo y tu color." },
  { icon: ShieldCheck, title: "Tus datos, contigo", text: "La aplicación de Windows guarda todo en tu ordenador. Sin nube obligatoria." },
];

const QUESTIONS = [
  ["¿Dónde se guardan los datos?", "En la versión de Windows, en la carpeta de datos de tu usuario. No salen del equipo salvo que configures el correo saliente."],
  ["¿Puede entrar el paciente desde su móvil?", "Con la versión de escritorio, no: funciona solo en el ordenador donde está instalada."],
  ["¿Cuánto cuesta?", "Todavía no hemos publicado precios."],
  ["¿Es un producto sanitario?", "No. Los cálculos son estimaciones de apoyo: las decisiones las toma el profesional."],
];

// Portada pública. Con sesión, o dentro de la app de escritorio, se va directo al trabajo.
export default async function Home() {
  const user = await currentUser();
  if (user) redirect(user.role === "PATIENT" ? "/mi" : user.role === "SECRETARY" ? "/secretaria" : "/inicio");
  if (process.env.RACIO_DESKTOP === "1") redirect("/entrar");
  return (
    <>
      <header className="mx-auto flex max-w-content items-center justify-between gap-3 p-4">
        <p className="text-lg font-semibold text-accent">Racio</p>
        <Link href="/entrar" className="font-semibold text-accent">Entrar</Link>
      </header>
      <main className="mx-auto flex max-w-content flex-col gap-8 p-4">
        <section className="flex flex-col items-start gap-4 py-8">
          <h1 className="text-display">La consulta de nutrición, con las cuentas hechas</h1>
          <p className="max-w-mobile text-lg text-text-muted">Historia clínica, cálculo, plan de alimentación y seguimiento en una sola herramienta.</p>
          <Link href="/registro" className="flex h-12 items-center rounded-md bg-accent px-6 font-semibold text-on-accent hover:bg-accent-hover">Crear una cuenta</Link>
        </section>
        <section aria-labelledby="hace">
          <h2 id="hace" className="mb-4 text-xl">Qué hace</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-lg border border-border bg-surface p-4 shadow-card">
                <Icon aria-hidden className="mb-2 size-6 text-accent" />
                <h3 className="font-semibold">{title}</h3>
                <p className="text-text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="como">
          <h2 id="como" className="mb-4 text-xl">Cómo se trabaja</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {["Creas la ficha y anotas las medidas.", "Calculas las necesidades y montas el plan.", "El paciente apunta y tú ves qué se cumple."].map((t, i) => (
              <li key={t}><Card><p className="text-xl font-semibold text-accent">{i + 1}</p><p>{t}</p></Card></li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="preguntas">
          <h2 id="preguntas" className="mb-4 text-xl">Preguntas frecuentes</h2>
          <div className="flex flex-col gap-2">
            {QUESTIONS.map(([q, a]) => (
              <details key={q} className="rounded-lg border border-border bg-surface p-4">
                <summary className="font-semibold">{q}</summary>
                <p className="mt-2 text-text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="mx-auto max-w-content p-4 text-xs text-text-muted">
        Incluye datos de USDA FoodData Central (dominio público) y de Open Food Facts (ODbL). Curvas de crecimiento de la Organización Mundial de la Salud.
      </footer>
    </>
  );
}
