import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const Database = require("better-sqlite3");
const { migrate } = require("../desktop/migrate.cjs");
const dir = mkdtempSync(join(tmpdir(), "racio-mig-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it("actualiza una base antigua sin perder datos y deja copia", () => {
  const file = join(dir, "vieja.db");
  const migrations = join(process.cwd(), "prisma", "migrations");
  const first = readdirSync(migrations, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()[0]!;
  const old = new Database(file);
  old.exec(readFileSync(join(migrations, first, "migration.sql"), "utf8"));
  old.exec("create table _prisma_migrations (id text primary key, checksum text, migration_name text, finished_at datetime, applied_steps_count int)");
  old.prepare("insert into _prisma_migrations values ('1', 'x', ?, 1, 1)").run(first);
  old.exec(`insert into User (id, email, passwordHash, role, updatedAt) values ('u', 'a@racio.test', 'x:00', 'PROFESSIONAL', 0);
    insert into Professional (id, userId, slug, name, mealSections, hiddenFormFields, enabledMeasures, updatedAt) values ('p', 'u', 's', 'Consulta', '[]', '[]', '[]', 0);
    insert into Patient (id, professionalId, name, searchName, sex, birthDate, updatedAt) values ('q', 'p', 'Ana', 'ana', 'FEMALE', '1990-01-01', 0);`);
  old.close();

  migrate(file, file, migrations);
  migrate(file, file, migrations); // repetir no hace nada

  const db = new Database(file, { readonly: true });
  expect(db.prepare("select name from Patient").all()).toEqual([{ name: "Ana" }]);
  expect(db.prepare("select count(*) n from WaterLog").get()).toEqual({ n: 0 });
  expect(db.prepare("pragma foreign_key_check").all()).toEqual([]);
  db.close();
  expect(readdirSync(dir)).toContain("vieja.db.antes-de-actualizar");
});
