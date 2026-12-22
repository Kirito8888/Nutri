import { NotFound } from "@/server/errors";
import { openFile } from "@/server/files";
import { currentUser } from "@/server/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user?.professional) return new Response(null, { status: 401 });
  try {
    const file = await openFile(user.professional.id, (await params).id);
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
