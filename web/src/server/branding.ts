// Logo, color y datos de contacto que encabezan los documentos, y fotos de recetas.
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { MAX_BYTES, removeFile, sniff, storageRoot } from "./files";
import { getRecipe } from "./recipes";

async function saveImage(professionalId: string, name: string, bytes: Uint8Array) {
  if (!bytes.length || bytes.length > MAX_BYTES) throw new UserError("La imagen debe pesar como máximo 10 MB.");
  const mimeType = sniff(bytes);
  if (!mimeType?.startsWith("image/")) throw new UserError("Solo se admiten imágenes JPG, PNG o WEBP.");
  const path = randomUUID();
  await mkdir(storageRoot(), { recursive: true });
  await writeFile(join(storageRoot(), path), bytes);
  return db.storedFile.create({ data: { professionalId, category: "OTHER", name: name.slice(-150) || "imagen", mimeType, sizeBytes: bytes.length, path } });
}

// Para incrustarla en una página que también ve el paciente, sin abrirle la descarga de archivos.
async function dataUrl(fileId: string | null) {
  const file = fileId ? await db.storedFile.findUnique({ where: { id: fileId } }) : null;
  if (!file) return null;
  const bytes = await readFile(join(storageRoot(), file.path)).catch(() => null);
  return bytes && `data:${file.mimeType};base64,${bytes.toString("base64")}`;
}

export async function setBranding(professionalId: string, input: { color: string | null; footer: string; logo?: { name: string; bytes: Uint8Array } }) {
  if (input.color && !/^#[0-9a-fA-F]{6}$/.test(input.color)) throw new UserError("Elige un color válido.");
  const before = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  const logo = input.logo ? await saveImage(professionalId, input.logo.name, input.logo.bytes) : null;
  await db.professional.update({ where: { id: professionalId }, data: { brandColor: input.color, printFooter: input.footer.trim().slice(0, 300) || null, ...(logo && { logoFileId: logo.id }) } });
  if (logo && before.logoFileId) await removeFile(before.logoFileId);
}

export async function removeLogo(professionalId: string) {
  const { logoFileId } = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  if (logoFileId) await removeFile(logoFileId);
}

export async function branding(professionalId: string) {
  const p = await db.professional.findUniqueOrThrow({ where: { id: professionalId } });
  return { name: p.name, licenseNumber: p.licenseNumber, phone: p.phone, address: p.address, color: p.brandColor, footer: p.printFooter, logo: await dataUrl(p.logoFileId) };
}

export async function setRecipePhoto(professionalId: string, recipeId: string, photo: { name: string; bytes: Uint8Array } | null) {
  const recipe = await getRecipe(professionalId, recipeId);
  const file = photo ? await saveImage(professionalId, photo.name, photo.bytes) : null;
  await db.recipe.update({ where: { id: recipeId }, data: { photoFileId: file?.id ?? null } });
  if (recipe.photoFileId) await removeFile(recipe.photoFileId);
}

export async function recipePhoto(professionalId: string, recipeId: string) {
  const recipe = await db.recipe.findFirst({ where: { id: recipeId, professionalId } });
  if (!recipe) throw new NotFound();
  return dataUrl(recipe.photoFileId);
}
