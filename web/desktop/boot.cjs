// Se ejecuta con el node.exe incluido en la app: pone la base al día y arranca el servidor de Next.
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { pathToFileURL } = require("node:url");
const Database = require("better-sqlite3");

// Crea la base la primera vez y aplica las migraciones que traiga una versión nueva.
function migrate(data) {
  const file = path.join(data, "data", "racio.db");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (!fs.existsSync(file)) fs.copyFileSync(path.join(__dirname, "template.db"), file);

  const db = new Database(file);
  const done = new Set(db.prepare("select migration_name from _prisma_migrations where finished_at is not null").all().map((r) => r.migration_name));
  const dir = path.join(__dirname, "migrations");
  const pending = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !done.has(e.name)).map((e) => e.name).sort();
  if (!pending.length) return db.close();

  const backup = `${file}.antes-de-actualizar`;
  db.prepare("vacuum into ?").run((fs.rmSync(backup, { force: true }), backup));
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

// Si la ventana desaparece, aunque sea a la fuerza, el servidor no se queda huérfano.
process.stdin.on("end", () => process.exit()).on("error", () => process.exit()).resume();

migrate(process.env.RACIO_DATA);

// Rechaza todo lo que no venga de la ventana de Racio.
const createServer = http.createServer;
http.createServer = (...args) => {
  const i = args.findIndex((a) => typeof a === "function");
  const handler = args[i];
  args[i] = (req, res) => {
    if (req.headers["x-racio-token"] === process.env.RACIO_TOKEN) return handler(req, res);
    res.writeHead(403).end();
  };
  return createServer(...args);
};

import(pathToFileURL(path.join(__dirname, "server.js")).href);
