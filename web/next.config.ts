import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));

// La raíz se fija a web/: hay un repositorio y quizá otros lockfiles por encima.
const config: NextConfig = {
  // Las fotos viajan en acciones de servidor (máximo 10 MB, comprobado también al guardar).
  experimental: { serverActions: { bodySizeLimit: "11mb" } },
  turbopack: { root },
  // Solo para la app de escritorio (desktop/build.mjs): un servidor autónomo, sin datos locales dentro.
  ...(process.env.RACIO_STANDALONE && {
    output: "standalone" as const,
    outputFileTracingRoot: root,
    outputFileTracingExcludes: { "*": ["data/**", "storage/**", "tests/**", ".env*", "desktop-build/**", "release/**"] },
  }),
};

export default config;
