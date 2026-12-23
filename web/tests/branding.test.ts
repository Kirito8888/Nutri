import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { registerProfessional } from "@/server/accounts";
import { branding, recipePhoto, removeLogo, setBranding, setRecipePhoto } from "@/server/branding";
import { db } from "@/server/db";
import { NotFound, UserError } from "@/server/errors";
import { saveRecipe } from "@/server/recipes";

let me = "", other = "", dir = "";
const png = { name: "logo.png", bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1]) };
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "racio-marca-"));
  process.env.STORAGE_DIR = dir;
  const id = async (email: string) => {
    const user = await registerProfessional({ name: email, email, password: randomUUID() });
    return (await db.professional.findUniqueOrThrow({ where: { userId: user.id } })).id;
  };
  me = await id("marca@racio.test");
  other = await id("marca2@racio.test");
});
afterAll(async () => {
  await db.$disconnect();
  await rm(dir, { recursive: true, force: true });
});

it("logo, color y pie; sustituir borra el anterior", async () => {
  await expect(setBranding(me, { color: "rojo", footer: "" })).rejects.toThrow(UserError);
  await expect(setBranding(me, { color: null, footer: "", logo: { name: "x.pdf", bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46]) } })).rejects.toThrow(UserError);
  await setBranding(me, { color: "#123456", footer: "Pie", logo: png });
  await setBranding(me, { color: "#123456", footer: "Pie", logo: png });
  expect(await readdir(dir)).toHaveLength(1);
  expect((await branding(me)).logo).toMatch(/^data:image\/png;base64,/);
  await removeLogo(me);
  expect((await branding(me)).logo).toBeNull();
});

it("foto de receta solo del propio profesional", async () => {
  const id = await saveRecipe(me, null, { name: "Con foto", servings: 1 });
  await setRecipePhoto(me, id, png);
  expect(await recipePhoto(me, id)).toMatch(/^data:/);
  await expect(recipePhoto(other, id)).rejects.toThrow(NotFound);
  await expect(setRecipePhoto(other, id, png)).rejects.toThrow(NotFound);
  await setRecipePhoto(me, id, null);
  expect(await readdir(dir)).toHaveLength(0);
});
