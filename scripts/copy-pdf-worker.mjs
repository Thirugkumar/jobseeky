// Copies the PDF.js worker into public/ so the browser can load it from /pdf.worker.min.mjs.
// Runs automatically before `npm run dev` and `npm run build` (also on Vercel).
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve("pdfjs-dist/package.json"));
mkdirSync("public", { recursive: true });
copyFileSync(join(pkgDir, "legacy/build/pdf.worker.min.mjs"), "public/pdf.worker.min.mjs");
console.log("Copied PDF worker to public/pdf.worker.min.mjs");
