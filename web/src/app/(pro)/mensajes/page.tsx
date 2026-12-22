import Link from "next/link";
import { Badge, Card } from "@/components/ui/surface";
import { formatWhen } from "@/lib/dates";
import { inbox } from "@/server/messages";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Mensajes · Nutri" };

export default async function InboxPage() {
  const pro = await requireProfessional();
  const list = await inbox(pro.id);
  return (
    <>
      <h1 className="text-xl">Mensajes</h1>
      <Card>
        {!list.length && <p className="text-text-muted">Aún no hay conversaciones. Empieza una desde la pestaña Seguimiento de un paciente.</p>}
        <ul className="divide-y divide-border">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/mensajes/${c.id}`} className="flex items-center gap-3 py-2 hover:text-accent">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{c.name}</span>
                  <span className="block truncate text-text-muted">{c.last.body || "Archivo adjunto"}</span>
                  <span className="block text-xs text-text-muted">{formatWhen(c.last.createdAt, pro.timezone)}</span>
                </span>
                {c.unread > 0 && <Badge tone="danger">{c.unread} sin leer</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
