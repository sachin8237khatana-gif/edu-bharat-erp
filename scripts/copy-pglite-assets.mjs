import { copyFileSync, existsSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = join(root, "node_modules/@electric-sql/pglite/dist");
const libs = join(root, ".vercel/output/functions/__server.func/_libs");
const bundle = join(libs, "electric-sql__pglite.mjs");

if (!existsSync(bundle)) {
  console.log("[pglite] bundled library not found, skipping asset copy");
  process.exit(0);
}

const names = ["pglite.data", "pglite.wasm", "initdb.wasm"].filter((name) => existsSync(join(srcDir, name)));
if (!names.length) {
  const present = existsSync(srcDir) ? readdirSync(srcDir).slice(0, 12).join(", ") : "missing";
  console.error(`[pglite] assets not found in ${srcDir} (${present})`);
  process.exit(1);
}

for (const name of names) copyFileSync(join(srcDir, name), join(libs, name));
console.log(`[pglite] copied ${names.join(", ")}`);
