import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/**
 * Vitest configuration for the Opportunity Map.
 *
 * Most tests exercise pure TypeScript logic (seed validation, query helpers,
 * threshold math) under the lightweight `node` environment — no jsdom/DOM is
 * required. The Entry detail property test additionally renders a React
 * component to a static string with `react-dom/server`, which also needs no
 * DOM.
 *
 * The `@/*` alias mirrors the `paths` entry in `tsconfig.json` so BOTH test
 * files and the app modules they import can use `@/...` imports. It is a regex
 * alias anchored to `@/` so the project root is substituted cleanly (a bare
 * string alias left a trailing-slash artifact that broke nested `@/...`
 * imports reached through a component under test).
 */
const projectRoot = fileURLToPath(new URL(".", import.meta.url)).replace(
  /\/$/,
  "",
);

export default defineConfig({
  // Use React's automatic JSX runtime so `.tsx` tests can render components
  // without importing React explicitly (matching Next.js / React 19).
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: [{ find: /^@\//, replacement: `${projectRoot}/` }],
  },
  test: {
    environment: "node",
    globals: true,
    include: ["**/*.{test,property.test}.{ts,tsx}"],
    exclude: ["node_modules", ".next"],
    // Integration suites (seed, entry queries) share ONE local Postgres
    // instance. Some suites deliberately control the whole `entries` table
    // (e.g. the seed-safety tests empty it in `beforeEach`). Running test files
    // in parallel would let one suite wipe another's fixtures mid-run. Disable
    // file-level parallelism so DB-touching suites execute serially and never
    // clobber each other's rows.
    fileParallelism: false,
  },
});
