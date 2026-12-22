import { today } from "@/lib/dates";
import { exportCsv } from "@/server/export";
import { currentUser } from "@/server/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user?.professional) return new Response(null, { status: 401 });
  const what = new URL(request.url).searchParams.get("datos") === "mediciones" ? "mediciones" : "pacientes";
  return new Response(await exportCsv(user.professional.id, what), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${what}-${today()}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
