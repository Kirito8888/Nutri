import { searchFoods } from "@/server/foods";
import { currentUser } from "@/server/session";

export async function GET(request: Request) {
  const user = await currentUser();
  if (!user?.professional) return new Response(null, { status: 401 });
  const q = new URL(request.url).searchParams.get("q")?.slice(0, 80) ?? "";
  return Response.json(await searchFoods(user.professional.id, q));
}
