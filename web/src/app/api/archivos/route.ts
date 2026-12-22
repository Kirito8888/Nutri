import { z } from "zod";
import { NotFound, UserError } from "@/server/errors";
import { MAX_BYTES, saveFile } from "@/server/files";
import { currentUser } from "@/server/session";

const category = z.enum(["MEAL_PLAN", "PROGRESS_PHOTO", "BLOOD_TEST", "REPORT", "OTHER"]);
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  // Las acciones de servidor comprueban el origen solas; una ruta HTTP, no.
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== request.headers.get("host")) return fail("Origen no permitido.", 403);
  const user = await currentUser();
  if (!user?.professional) return fail("Inicia sesión.", 401);
  if (Number(request.headers.get("content-length") ?? Infinity) > MAX_BYTES + 100_000) return fail("El archivo debe pesar como máximo 10 MB.", 413);
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail("Elige un archivo.", 400);
    await saveFile(user.professional.id, String(form.get("patientId")), category.parse(form.get("category")), file.name, new Uint8Array(await file.arrayBuffer()));
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof UserError) return fail(e.message, 400);
    if (e instanceof NotFound) return fail("No se ha encontrado.", 404);
    if (e instanceof z.ZodError) return fail("Categoría no válida.", 400);
    throw e;
  }
}
