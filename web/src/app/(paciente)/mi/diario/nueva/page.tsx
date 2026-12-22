import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { PhotoInput } from "@/components/photo-input";
import { Input, Textarea } from "@/components/ui/field";
import { Card } from "@/components/ui/surface";
import { formatDay, today } from "@/lib/dates";
import { loggable } from "@/server/diary";
import { requirePatient } from "@/server/session";
import { saveDiaryMeal } from "../../../actions";

export const metadata = { title: "Comida fuera del plan · Nutri" };

export default async function ExtraMealPage({ searchParams }: { searchParams: Promise<{ dia?: string }> }) {
  const patient = await requirePatient();
  const day = (await searchParams).dia ?? today();
  if (!patient.canLogDiary || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !loggable(day)) notFound();
  // El identificador nace con la pantalla: un doble toque no duplica la comida.
  const mealId = `extra:${randomUUID()}`;
  return (
    <>
      <p><Link href={`/mi/diario?dia=${day}`} className="text-accent underline">Diario</Link></p>
      <h1 className="text-xl">Fuera del plan</h1>
      <Card title={formatDay(day)}>
        <ActionForm action={saveDiaryMeal.bind(null, day, mealId, 0)} submit="Guardar">
          <Input label="Qué comida es" name="name" maxLength={60} required placeholder="Merienda" />
          <Input label="Hora" name="time" type="time" required />
          <Textarea label="Qué has comido" name="comment" maxLength={500} />
          <PhotoInput label="Foto (opcional)" name="photo" />
        </ActionForm>
        <p className="mt-3 text-text-muted">Después de guardar puedes añadir los alimentos con sus gramos.</p>
      </Card>
    </>
  );
}
