import { calendarFile } from "@/server/ics";
import { currentUser } from "@/server/session";

export async function GET() {
  const user = await currentUser();
  if (!user?.professional) return new Response(null, { status: 401 });
  return new Response(await calendarFile(user.professional.id), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="citas.ics"', "Cache-Control": "private, no-store" },
  });
}
