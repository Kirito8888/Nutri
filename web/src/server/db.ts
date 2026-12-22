import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

const make = () => new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL ?? "file:./data/dev.db" }) });

// Una sola conexión aunque Next recargue los módulos en desarrollo.
const globalForDb = globalThis as unknown as { db?: PrismaClient };
export const db = (globalForDb.db ??= make());
