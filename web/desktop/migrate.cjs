// Crea la base la primera vez y aplica las migraciones que traiga una versión nueva, sin perder datos.
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const Database = require("better-sqlite3");

function migrate(file, template, dir) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.copyFileSync(template, file);

  const db = new Database(file);
  const done = new Set(db.prepare("select migration_name from _prisma_migrations where finished_at is not null").all().map((r) => r.migration_name));
  const pending = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !done.has(e.name)).map((e) => e.name).sort();
  if (!pending.length) return db.close();

  const backup = `${file}.antes-de-actualizar`;
  fs.rmSync(backup, { force: true });
  db.prepare("vacuum into ?").run(backup);
  try {
    for (const name of pending) {
      const sql = fs.readFileSync(path.join(dir, name, "migration.sql"), "utf8");
      db.exec(sql);
      db.prepare("insert into _prisma_migrations (id, checksum, migration_name, finished_at, applied_steps_count) values (?, ?, ?, ?, 1)")
        .run(randomUUID(), createHash("sha256").update(sql).digest("hex"), name, Date.now());
    }
    db.close();
  } catch (error) {
    db.close();
    fs.copyFileSync(backup, file);
    throw error;
  }
}

module.exports = { migrate };
