/**
 * pdf.js fetches its image decoders, fallback fonts, and character maps by file name,
 * so they cannot go through the bundler. Copied from node_modules on every dev start and build,
 * and ignored by git.
 */
import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const from = join(root, "node_modules/pdfjs-dist");
const to = join(root, "public/pdfjs");

if (!existsSync(from)) {
  console.error("[pdfjs] pdfjs-dist is not installed");
  process.exit(1);
}

for (const dir of ["cmaps", "standard_fonts", "iccs"]) cpSync(join(from, dir), join(to, dir), { recursive: true });
mkdirSync(join(to, "wasm"), { recursive: true });
// QuickJS runs scripts inside a PDF. The reader does not, so it is left out.
for (const name of readdirSync(join(from, "wasm")).filter((item) => !/quickjs/i.test(item))) {
  cpSync(join(from, "wasm", name), join(to, "wasm", name));
}
console.log("[pdfjs] copied reader assets");
