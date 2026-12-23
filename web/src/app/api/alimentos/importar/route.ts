import { revalidatePath } from "next/cache";
import { UserError } from "@/server/errors";
import { importFoods, readFoodFile } from "@/server/food-import";
import { currentUser } from "@/server/session";

// Ruta aparte (no una acción de servidor) porque las tablas completas pesan cientos de MB.
export async function POST(request: Request) {
  const user = await currentUser();
  if (!user?.professional) return new Response(null, { status: 401 });
  // Solo desde la propia aplicación: otra web no puede enviar formularios en tu nombre.
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return new Response(null, { status: 403 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return Response.json({ error: "Elige un archivo CSV o JSON." }, { status: 400 });
  if (file.size > 300 * 1024 * 1024) return Response.json({ error: "El archivo no puede pasar de 300 MB." }, { status: 400 });
  const text = (k: string) => String(form.get(k) ?? "");
  try {
    const done = await importFoods(user.professional.id, { name: text("name"), version: text("version"), license: text("license"), attribution: text("attribution") }, readFoodFile(file.name, await file.text()));
    revalidatePath("/", "layout");
    return Response.json({ ok: `Importación terminada: ${done.added} alimentos nuevos y ${done.updated} actualizados.` });
  } catch (e) {
    if (e instanceof UserError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
