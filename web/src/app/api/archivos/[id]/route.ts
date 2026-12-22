import { NotFound } from "@/server/errors";
import { openFile, openPatientFile } from "@/server/files";
import { currentUser } from "@/server/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user?.professional && !user?.patient) return new Response(null, { status: 401 });
  if (user.patient?.archivedAt) return new Response(null, { status: 401 });
  try {
    const { id } = await params;
    const file = user.professional ? await openFile(user.professional.id, id) : await openPatientFile(user.patient!.id, id);
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mimeType,
        // Siempre como descarga: nada subido se interpreta dentro de la aplicación.
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof NotFound) return new Response(null, { status: 404 });
    throw e;
  }
}
