import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addDays, today, zonedToUtc } from "@/lib/dates";
import { registerProfessional } from "@/server/accounts";
import { addHours, archiveWorkplace, assignWorkplaces, createAppointment, listHours, saveService, saveWorkplace } from "@/server/agenda";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { calendarFile } from "@/server/ics";
import { archiveConversation, inbox, messageTag, sendMessage } from "@/server/messages";
import { mail } from "@/server/notify";
import { createPatient } from "@/server/patients";
import { createPatientAccess, createTag, listTags, setPatientTags } from "@/server/practice";
import { flushOutbox, saveSmtp, smtpConfig, testSmtp } from "@/server/smtp";

let me = "", userId = "", other = "", patientId = "", dir = "", server: net.Server, port = 0;
const received: string[] = [];

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "racio-oficina-"));
  process.env.STORAGE_DIR = dir;
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return [user.id, (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id] as const;
  };
  [userId, me] = await id("oficina@racio.test");
  [, other] = await id("oficina2@racio.test");
  patientId = (await createPatient(me, { name: "Olmo Ejemplo", sex: "MALE", birthDate: "1980-01-01", country: "España", email: "olmo@racio.test" })).id;
  // Servidor de correo de mentira, en este equipo.
  server = net.createServer((s) => {
    let data = false, auth = 0;
    s.write("220 hola\r\n");
    s.on("data", (d) => {
      const text = d.toString();
      received.push(text);
      if (data) {
        if (text.endsWith("\r\n.\r\n")) { data = false; s.write("250 ok\r\n"); }
      } else if (text.startsWith("EHLO")) s.write("250-yo\r\n250 AUTH LOGIN\r\n");
      else if (text.startsWith("AUTH")) { auth = 2; s.write("334 usuario\r\n"); }
      else if (auth) s.write(--auth ? "334 clave\r\n" : "235 ok\r\n");
      else if (text.startsWith("DATA")) { data = true; s.write("354 adelante\r\n"); }
      else if (!text.startsWith("QUIT")) s.write("250 ok\r\n");
    });
    s.on("error", () => {});
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  port = (server.address() as net.AddressInfo).port;
});
afterAll(async () => {
  server.close();
  await db.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

describe("agenda, mensajes y correo", () => {
  it("centros, servicios y calendario", async () => {
    const place = await saveWorkplace(me, "Centro, Norte", "Calle 1");
    const day = addDays(today(), 3);
    const weekday = ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
    await addHours(me, [weekday], 540, 840, place.id);
    await expect(addHours(other, [1], 540, 600, place.id)).rejects.toThrow(NotFound);
    await createAppointment(me, patientId, { day, min: 600, durationMin: 30 });
    await assignWorkplaces(me);
    const ics = await calendarFile(me);
    expect(ics).toContain("SUMMARY:Olmo Ejemplo");
    expect(ics).toContain("LOCATION:Centro\\, Norte\\, Calle 1");
    expect(await calendarFile(other)).not.toContain("VEVENT");
    const service = (await saveService(me, { name: "Uno", durationMin: 30, priceCents: 0, isPublic: true }))!;
    await saveService(me, { name: "Dos", durationMin: 60, priceCents: 100, isPublic: false }, service.id);
    expect((await db.service.findUniqueOrThrow({ where: { id: service.id } })).name).toBe("Dos");
    await expect(saveService(other, { name: "x", durationMin: 30, priceCents: 0, isPublic: true }, service.id)).rejects.toThrow(NotFound);
    await archiveWorkplace(me, place.id);
    expect((await listHours(me))[0]!.workplaceId).toBeNull();
    expect(zonedToUtc(day, 600)).not.toBeNull();
  });
  it("mensajes a un grupo y archivar", async () => {
    await createTag(me, "Grupo");
    const [tag] = await listTags(me);
    await setPatientTags(me, patientId, [tag!.id]);
    await expect(messageTag(me, userId, tag!.id, "Hola")).rejects.toThrow(UserError);
    await createPatientAccess(me, patientId);
    expect(await messageTag(me, userId, tag!.id, "Hola")).toBe(1);
    await archiveConversation(me, patientId, true);
    expect(await inbox(me)).toHaveLength(0);
    expect(await inbox(me, true)).toHaveLength(1);
    await sendMessage({ role: "professional", professionalId: me, userId, patientId }, "Otra");
    expect(await inbox(me)).toHaveLength(1);
    await expect(archiveConversation(other, patientId, true)).rejects.toThrow(NotFound);
  });
  it("envía correo solo si está configurado, sin guardar la clave en claro", async () => {
    expect(await flushOutbox()).toBe(0);
    await mail("antes", "a@racio.test", "Antiguo", "No se envía");
    await new Promise((r) => setTimeout(r, 20));
    await saveSmtp(me, { host: "127.0.0.1", port, user: "yo", from: "yo@racio.test", password: "secreto-de-prueba" });
    expect(JSON.stringify(await smtpConfig(me))).not.toContain("secreto-de-prueba");
    expect(await readdir(dir)).toContain("clave-correo");
    await testSmtp(me, "destino@racio.test");
    expect(received.join("")).toContain("To: destino@racio.test");
    await mail("nuevo", "b@racio.test", "Asunto con eñe\r\nBcc: x@y.z", "Cuerpo");
    expect(await flushOutbox()).toBe(1);
    expect(await flushOutbox()).toBe(0);
    expect(received.join("")).not.toContain("\nBcc:");
    await expect(testSmtp(me, "mal correo")).rejects.toThrow(UserError);
    await saveSmtp(me, null);
    expect(await smtpConfig(me)).toBeNull();
  });
});
