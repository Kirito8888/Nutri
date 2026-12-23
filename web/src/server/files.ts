import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import type { FileCategory } from "@/generated/prisma/enums";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { getPatient } from "./patients";

export const MAX_BYTES = 10 * 1024 * 1024;

export const storageRoot = () => resolve(/* turbopackIgnore: true */ process.cwd(), process.env.STORAGE_DIR ?? "storage");

// El tipo se decide por el contenido, nunca por lo que declare el navegador.
export function sniff(bytes: Uint8Array) {
  const starts = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45) return "image/webp";
  return null;
}

export async function saveFile(professionalId: string, patientId: string, category: FileCategory, name: string, bytes: Uint8Array, imageOnly = false) {
  await getPatient(professionalId, patientId);
  if (!bytes.length || bytes.length > MAX_BYTES) throw new UserError("El archivo debe pesar como máximo 10 MB.");
  const mimeType = sniff(bytes);
  if (!mimeType) throw new UserError("Solo se admiten PDF, JPG, PNG y WEBP.");
  if (imageOnly && !mimeType.startsWith("image/")) throw new UserError("La foto debe ser JPG, PNG o WEBP.");
  const path = randomUUID(); // el nombre del usuario nunca forma parte de la ruta
  await mkdir(storageRoot(), { recursive: true });
  await writeFile(join(storageRoot(), path), bytes);
  return db.storedFile.create({
    data: { professionalId, patientId, category, name: name.replace(/[\x00-\x1f\\/]/g, "_").slice(-150) || "archivo", mimeType, sizeBytes: bytes.length, path },
  });
}

export async function listFiles(professionalId: string, patientId: string) {
  await getPatient(professionalId, patientId);
  return db.storedFile.findMany({ where: { professionalId, patientId }, orderBy: { createdAt: "desc" } });
}

async function owned(professionalId: string, id: string) {
  const file = await db.storedFile.findFirst({ where: { id, professionalId } });
  if (!file) throw new NotFound();
  return file;
}

export async function openFile(professionalId: string, id: string) {
  const file = await owned(professionalId, id);
  return { ...file, bytes: await readFile(join(storageRoot(), file.path)) };
}

export async function deleteFile(professionalId: string, id: string) {
  await owned(professionalId, id);
  await removeFile(id);
}

// Sin comprobar dueño: solo para quien ya lo ha comprobado.
export async function removeFile(id: string) {
  const file = await db.storedFile.findUnique({ where: { id } });
  if (!file) return;
  await db.storedFile.delete({ where: { id } });
  await rm(join(storageRoot(), file.path), { force: true });
}

// El paciente solo abre sus fotos del diario y los adjuntos de su conversación.
export async function openPatientFile(patientId: string, id: string) {
  const file = await db.storedFile.findFirst({ where: { id, patientId, category: { in: ["DIARY_PHOTO", "MESSAGE_ATTACHMENT"] } } });
  if (!file) throw new NotFound();
  return { ...file, bytes: await readFile(join(storageRoot(), file.path)) };
}
