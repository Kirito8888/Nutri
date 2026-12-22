import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

// La raíz se fija a web/: hay un repositorio y quizá otros lockfiles por encima.
const config: NextConfig = {
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default config;
