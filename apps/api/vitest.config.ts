import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { parse } from "dotenv";

const testEnv = parse(readFileSync(new URL("./.env.test", import.meta.url)));

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    env: { ...testEnv, NODE_ENV: "test" },
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
