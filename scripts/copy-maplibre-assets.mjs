import { copyFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distribution = resolve(projectRoot, "node_modules/maplibre-gl/dist");
const destination = resolve(projectRoot, "public/maplibre-gl");

await mkdir(destination, { recursive: true });
for (const asset of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  await copyFile(resolve(distribution, asset), resolve(destination, asset));
}
