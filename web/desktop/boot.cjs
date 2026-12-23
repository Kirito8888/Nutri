// Se ejecuta con el node.exe incluido en la app: pone la base al día y arranca el servidor de Next.
const http = require("node:http");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { migrate } = require("./migrate.cjs");

// Si la ventana desaparece, aunque sea a la fuerza, el servidor no se queda huérfano.
process.stdin.on("end", () => process.exit()).on("error", () => process.exit()).resume();

migrate(path.join(process.env.RACIO_DATA, "data", "racio.db"), path.join(__dirname, "template.db"), path.join(__dirname, "migrations"));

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
