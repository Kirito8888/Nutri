import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { fileParallelism: false, testTimeout: 30_000, hookTimeout: 60_000, include: ["tests/**/*.test.ts"], globalSetup: "tests/setup.ts", env: { DATABASE_URL: "file:./data/test.db", STORAGE_DIR: "data/test-storage" } },
});
