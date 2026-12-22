import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { registerProfessional } from "@/server/accounts";
import { db } from "@/server/db";
import { openFile, saveFile } from "@/server/files";
import { createPatient } from "@/server/patients";

// En la app de escritorio, los archivos viven en la carpeta de datos del usuario: una ruta absoluta.
it("STORAGE_DIR admite una ruta absoluta", async () => {
  const dir = await mkdtemp(join(tmpdir(), "racio-"));
  const before = process.env.STORAGE_DIR;
  process.env.STORAGE_DIR = dir;
  try {
    const user = await registerProfessional({ name: "p", email: "escritorio@racio.test", password: crypto.randomUUID() });
    const me = (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
    const patient = await createPatient(me, { name: "Ana Ejemplo", sex: "FEMALE", birthDate: "1990-01-01", country: "ES" });
    const file = await saveFile(me, patient.id, "REPORT", "a.pdf", new Uint8Array([0x25, 0x50, 0x44, 0x46]));
    expect(await readdir(dir)).toEqual([file.path]);
    expect((await openFile(me, file.id)).bytes.length).toBe(4);
  } finally {
    process.env.STORAGE_DIR = before;
    await rm(dir, { recursive: true, force: true });
  }
});
