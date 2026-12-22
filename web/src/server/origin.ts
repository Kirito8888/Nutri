import { headers } from "next/headers";

// Dirección que va dentro de los enlaces. Nunca se fía de un host ajeno (evita enlaces envenenados).
export async function appOrigin() {
  const local = (await headers()).get("host") ?? "";
  return process.env.APP_URL ?? (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(local) ? `http://${local}` : "http://localhost:3000");
}
