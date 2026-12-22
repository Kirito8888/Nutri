import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

// La raíz se fija a web/: hay un repositorio y quizá otros lockfiles por encima.
const config: NextConfig = {
  // Las fotos viajan en acciones de servidor (máximo 10 MB, comprobado también al guardar).
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default config;
