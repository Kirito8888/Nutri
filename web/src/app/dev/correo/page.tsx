import { notFound } from "next/navigation";
import { Card } from "@/components/ui/surface";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

// Sustituye al envío de correo en local. Nunca disponible en producción.
export default async function OutboxPage() {
  if (process.env.NODE_ENV === "production" && process.env.LOCAL_OUTBOX !== "1") notFound();
  const mails = await db.emailOutbox.findMany({ orderBy: { createdAt: "desc" }, take: 30 });
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 p-4">
      <h1 className="text-xl">Correo local</h1>
      {!mails.length && <p className="text-text-muted">No hay mensajes.</p>}
      {mails.map((m) => (
        <Card key={m.id} title={m.subject}>
          <p className="text-text-muted">Para {m.toEmail}</p>
          <p className="break-all">
            {m.body.split(/(https?:\/\/\S+)/).map((part, i) => (part.startsWith("http") ? <a key={i} href={part} className="text-accent underline">{part}</a> : part))}
          </p>
        </Card>
      ))}
    </main>
  );
}
