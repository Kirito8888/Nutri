import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/field";
import { Badge, Card, CollapsibleCard } from "@/components/ui/surface";
import { listTags } from "@/server/practice";
import { shelve, writeTag } from "../extra-actions";
import { formatWhen } from "@/lib/dates";
import { inbox } from "@/server/messages";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Mensajes · Racio" };

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ archivadas?: string }> }) {
  const pro = await requireProfessional();
  const archived = (await searchParams).archivadas === "1";
  const [list, tags] = await Promise.all([inbox(pro.id, archived), listTags(pro.id)]);
  return (
    <>
      <h1 className="text-xl">{archived ? "Conversaciones archivadas" : "Mensajes"}</h1>
      <p><Link href={archived ? "/mensajes" : "/mensajes?archivadas=1"} className="font-semibold text-accent">{archived ? "Volver a las abiertas" : "Ver archivadas"}</Link></p>
      {!archived && tags.length > 0 && (
        <CollapsibleCard title="Escribir a un grupo">
          <ActionForm action={writeTag} submit="Enviar">
            <Select label="Etiqueta" name="tagId">{tags.map((t) => <option key={t.id} value={t.id}>{t.name} ({t._count.patients})</option>)}</Select>
            <Textarea label="Mensaje" name="body" maxLength={2000} required />
          </ActionForm>
        </CollapsibleCard>
      )}
      <Card>
        {!list.length && <p className="text-text-muted">Aún no hay conversaciones. Empieza una desde la pestaña Seguimiento de un paciente.</p>}
        <ul className="divide-y divide-border">
          {list.map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <Link href={`/mensajes/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2 hover:text-accent">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{c.name}</span>
                  <span className="block truncate text-text-muted">{c.last.body || "Archivo adjunto"}</span>
                  <span className="block text-xs text-text-muted">{formatWhen(c.last.createdAt, pro.timezone)}</span>
                </span>
                {c.unread > 0 && <Badge tone="danger">{c.unread} sin leer</Badge>}
              </Link>
              <form action={shelve.bind(null, c.id, !archived)}><Button type="submit" size="sm" variant="ghost" aria-label={`${archived ? "Recuperar" : "Archivar"} la conversación con ${c.name}`}>{archived ? "Recuperar" : "Archivar"}</Button></form>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
