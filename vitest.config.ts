import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // One local base for every DB test: files run one after the other, so no test sees another's rows
  // setupFiles: refuses to run when DATABASE_URL or DIRECT_URL is not the local base
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    fileParallelism: false,
    setupFiles: ["src/test/setup.ts"],
  },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
