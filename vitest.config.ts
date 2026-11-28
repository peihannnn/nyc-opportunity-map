import { defineConfig } from "vitest/config";

/**
 * Vitest configuration for the Opportunity Map.
 *
 * These tests exercise pure TypeScript logic (seed validation, query helpers,
 * threshold math), so the lightweight `node` environment is sufficient — no
 * jsdom/DOM is required. The `@/*` alias mirrors the `paths` entry in
 * `tsconfig.json` so test files can import modules the same way app code does.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": new URL(".", import.meta.url).pathname,
    },
  },
  test: {
    environment: "node",
    globals: true,
    include: ["**/*.{test,property.test}.ts"],
    exclude: ["node_modules", ".next"],
  },
});
