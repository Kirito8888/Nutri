// npm run dist: compila la app, la reúne sin datos locales y genera el instalador de Windows.
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(root);
const require = createRequire(import.meta.url);
const pkg = require("../package.json");

const out = "desktop-build";
const server = join(out, "server");
const run = (script, args, env = {}, cwd = root) => execFileSync(process.execPath, [script, ...args], { stdio: "inherit", cwd, env: { ...process.env, ...env } });
const bin = (name, file) => join(root, "node_modules", name, file);

rmSync(out, { recursive: true, force: true });
rmSync("release", { recursive: true, force: true });

run(bin("prisma", "build/index.js"), ["generate"]);
run(bin("next", "dist/bin/next"), ["build"], { RACIO_STANDALONE: "1" });

// Copia siguiendo los enlaces que crea Next, y sin nada personal aunque se cuele en la compilación.
const PRIVATE = /^(\.env.*|data|storage|tests|desktop-build|release|.*\.db)$/;
function copy(from, to, top = false) {
  if (statSync(from).isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const name of readdirSync(from)) if (!(top && PRIVATE.test(name))) copy(join(from, name), join(to, name));
  } else copyFileSync(from, to);
}
copy(join(".next", "standalone"), server, true);
copy(join(".next", "static"), join(server, ".next", "static"));
cpSync(join("prisma", "migrations"), join(server, "migrations"), { recursive: true });
for (const f of ["boot.cjs", "migrate.cjs"]) copyFileSync(join("desktop", f), join(server, f));

// Base de partida: tablas y datos de referencia, ninguna cuenta.
const template = `file:./${out}/server/template.db`;
run(bin("prisma", "build/index.js"), ["migrate", "deploy"], { DATABASE_URL: template });
run(bin("tsx", "dist/cli.mjs"), ["prisma/seed.ts"], { DATABASE_URL: template, RACIO_NO_DEMO: "1" });

// El servidor corre con este mismo Node: así SQLite (nativo) coincide sin recompilar nada.
copyFileSync(process.execPath, join(server, "node.exe"));

const shell = join(out, "shell");
mkdirSync(shell, { recursive: true });
for (const f of ["main.cjs", "icon.ico"]) copyFileSync(join("desktop", f), join(shell, f));
writeFileSync(join(shell, "package.json"), JSON.stringify({ name: "racio", productName: "Racio", version: pkg.version, description: "Consulta de nutrición en tu equipo", author: "Racio", main: "main.cjs" }, null, 2));

run(bin("electron-builder", "cli.js"), ["--win", "--x64", "--publish", "never"]);
