import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

// Base aparte y vacía: las pruebas nunca tocan data/dev.db.
export default function setup() {
  for (const f of ["data/test.db", "data/test.db-journal"]) rmSync(f, { force: true });
  execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: "file:./data/test.db" }, stdio: "pipe" });
}
