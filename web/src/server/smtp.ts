// Correo real con el servidor del propio profesional (opcional). Sin configurar, nada sale del equipo.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { dirname, resolve } from "node:path";
import tls from "node:tls";
import { db } from "./db";
import { UserError } from "./errors";
import { storageRoot } from "./files";

export type SmtpConfig = { host: string; port: number; user: string; from: string; pass: string; since: string };
type Server = { host: string; port: number; user: string; from: string; password: string };

// La contraseña se cifra con una clave que vive junto a los archivos, fuera de la base.
async function key() {
  const file = resolve(storageRoot(), "clave-correo");
  const existing = await readFile(file).catch(() => null);
  if (existing) return existing;
  const fresh = randomBytes(32);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, fresh, { flag: "wx", mode: 0o600 });
  return fresh;
}
async function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", await key(), iv);
  const data = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
async function open(sealed: string) {
  const raw = Buffer.from(sealed, "base64");
  const d = createDecipheriv("aes-256-gcm", await key(), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
}

const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim();
const address = (s: string) => {
  const a = clean(s);
  if (!/^[^\s<>@,;]+@[^\s<>@,;]+$/.test(a)) throw new UserError("Dirección de correo no válida.");
  return a;
};

export function message(from: string, to: string, subject: string, body: string) {
  const word = `=?UTF-8?B?${Buffer.from(clean(subject)).toString("base64")}?=`;
  const lines = Buffer.from(body).toString("base64").match(/.{1,76}/g) ?? [];
  return [`From: ${from}`, `To: ${to}`, `Subject: ${word}`, `Date: ${new Date().toUTCString()}`, `Message-ID: <${randomBytes(16).toString("hex")}@racio>`,
    "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "", ...lines].join("\r\n");
}

// Cliente SMTP mínimo: TLS directo (465) o STARTTLS. Sin cifrado solo contra el propio equipo.
export async function deliver(server: Omit<Server, "password"> & { pass: string }, to: string, subject: string, body: string) {
  const local = server.host === "127.0.0.1" || server.host === "localhost";
  let socket: net.Socket = server.port === 465
    ? tls.connect({ host: server.host, port: server.port, servername: server.host })
    : net.connect({ host: server.host, port: server.port });
  let buffer = "";
  let waiting: ((r: { code: number; text: string }) => void) | null = null;
  let failed: ((e: Error) => void) | null = null;
  const feed = () => {
    const lines = buffer.split("\r\n");
    const end = lines.findIndex((l) => /^\d{3} /.test(l));
    if (end < 0 || !waiting) return;
    const reply = { code: Number(lines[end]!.slice(0, 3)), text: lines.slice(0, end + 1).join("\n") };
    buffer = lines.slice(end + 1).join("\r\n");
    const done = waiting;
    waiting = null;
    done(reply);
  };
  const listen = (s: net.Socket) => {
    s.setEncoding("utf8");
    s.setTimeout(20_000, () => s.destroy(new Error("El servidor de correo no responde.")));
    s.on("data", (d) => { buffer += d; feed(); });
    s.on("error", (e) => failed?.(e));
    s.on("close", () => failed?.(new Error("El servidor de correo cerró la conexión.")));
  };
  const reply = () => new Promise<{ code: number; text: string }>((ok, ko) => { waiting = ok; failed = ko; feed(); });
  const say = async (line: string | null, expect: number) => {
    if (line !== null) socket.write(`${line}\r\n`);
    const r = await reply();
    if (Math.floor(r.code / 100) !== Math.floor(expect / 100)) throw new Error(`El servidor de correo respondió ${r.code}.`);
    return r;
  };
  listen(socket);
  try {
    await say(null, 220);
    let hello = await say("EHLO racio", 250);
    if (server.port !== 465) {
      if (/STARTTLS/i.test(hello.text)) {
        await say("STARTTLS", 220);
        socket.removeAllListeners("data");
        socket.removeAllListeners("close");
        socket = tls.connect({ socket, servername: server.host });
        listen(socket);
        hello = await say("EHLO racio", 250);
      } else if (!local) throw new Error("El servidor no ofrece conexión cifrada.");
    }
    if (server.user) {
      await say("AUTH LOGIN", 334);
      await say(Buffer.from(server.user).toString("base64"), 334);
      await say(Buffer.from(server.pass).toString("base64"), 235);
    }
    const from = address(server.from), rcpt = address(to);
    await say(`MAIL FROM:<${from}>`, 250);
    await say(`RCPT TO:<${rcpt}>`, 250);
    await say("DATA", 354);
    await say(`${message(from, rcpt, subject, body).replace(/^\./gm, "..")}\r\n.`, 250);
    socket.write("QUIT\r\n");
  } finally {
    failed = null;
    socket.end();
  }
}

export async function saveSmtp(professionalId: string, input: Server | null) {
  if (!input) return void (await db.professional.update({ where: { id: professionalId }, data: { smtp: {} } }));
  const before = await smtpConfig(professionalId);
  const host = clean(input.host);
  if (!host || !Number.isInteger(input.port) || input.port < 1 || input.port > 65535) throw new UserError("Revisa el servidor y el puerto.");
  if (!input.password && !before) throw new UserError("Escribe la contraseña del correo.");
  const data: SmtpConfig = { host, port: input.port, user: clean(input.user), from: address(input.from), pass: input.password ? await seal(input.password) : before!.pass, since: before?.since ?? new Date().toISOString() };
  await db.professional.update({ where: { id: professionalId }, data: { smtp: data } });
}

export async function smtpConfig(professionalId: string) {
  const { smtp } = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  return smtp && (smtp as Partial<SmtpConfig>).host ? (smtp as SmtpConfig) : null;
}

export async function testSmtp(professionalId: string, to: string) {
  const c = await smtpConfig(professionalId);
  if (!c) throw new UserError("Guarda antes el servidor.");
  try {
    await deliver({ ...c, pass: await open(c.pass) }, to, "Prueba de Racio", "Si lees esto, el correo funciona.");
  } catch (e) {
    throw new UserError((e as Error).message);
  }
}

// Envía lo pendiente desde que se configuró. Con una sola consulta por equipo basta un remitente.
export async function flushOutbox() {
  const pros = await db.professional.findMany();
  const c = pros.map((p) => p.smtp as Partial<SmtpConfig> | null).find((s) => s?.host) as SmtpConfig | undefined;
  if (!c) return 0;
  const pending = await db.emailOutbox.findMany({ where: { sentAt: null, createdAt: { gte: new Date(c.since) } }, orderBy: { createdAt: "asc" }, take: 20 });
  if (!pending.length) return 0;
  const pass = await open(c.pass);
  let sent = 0;
  for (const m of pending) {
    // Se marca antes de enviar para que dos pasadas a la vez no lo dupliquen.
    const mine = await db.emailOutbox.updateMany({ where: { id: m.id, sentAt: null }, data: { sentAt: new Date() } });
    if (!mine.count) continue;
    try {
      await deliver({ ...c, pass }, m.toEmail, m.subject, m.body);
      sent++;
    } catch (e) {
      console.error("Correo sin enviar:", (e as Error).message);
      await db.emailOutbox.update({ where: { id: m.id }, data: { sentAt: null } });
      break;
    }
  }
  return sent;
}
