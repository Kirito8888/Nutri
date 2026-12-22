import { formatWhen } from "@/lib/dates";
import type { FormState } from "@/server/action";
import { ActionForm } from "./action-form";
import { PhotoInput } from "./photo-input";
import { cn } from "./ui/cn";
import { Textarea } from "./ui/field";

type Message = { id: string; body: string; senderUserId: string | null; createdAt: Date; readAt: Date | null; file: { id: string; name: string; mimeType: string } | null };

export function Thread({ messages, me, other, action }: { messages: Message[]; me: string; other: string; action: (prev: FormState, form: FormData) => Promise<FormState> }) {
  return (
    <>
      {!messages.length && <p className="text-text-muted">Todavía no hay mensajes.</p>}
      <ol className="flex flex-col gap-2" aria-label={`Conversación con ${other}`}>
        {messages.map((m) => {
          const mine = m.senderUserId === me;
          return (
            <li key={m.id} className={cn("flex max-w-[85%] flex-col rounded-lg border p-3", mine ? "self-end border-accent bg-accent-soft" : "self-start border-border bg-surface")}>
              <span className="sr-only">{mine ? "Tú" : other}:</span>
              {m.body && <p className="break-words whitespace-pre-wrap">{m.body}</p>}
              {m.file && (m.file.mimeType.startsWith("image/") ? (
                <a href={`/api/archivos/${m.file.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- archivo privado, sin optimizador */}
                  <img src={`/api/archivos/${m.file.id}`} alt={`Imagen adjunta: ${m.file.name}`} className="max-h-64 rounded-md" />
                </a>
              ) : <a href={`/api/archivos/${m.file.id}`} className="break-all text-accent underline">{m.file.name}</a>)}
              <span className="text-xs text-text-muted">{formatWhen(m.createdAt)}{mine && m.readAt && " · Leído"}</span>
            </li>
          );
        })}
      </ol>
      <ActionForm action={action} submit="Enviar">
        <Textarea label="Mensaje" name="body" rows={3} maxLength={2000} />
        <PhotoInput label="Adjunto (opcional)" name="file" accept=".pdf,.jpg,.jpeg,.png,.webp" hint="PDF o imagen, hasta 10 MB." />
      </ActionForm>
    </>
  );
}
