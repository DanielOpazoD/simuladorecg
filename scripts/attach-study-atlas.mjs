// Optional post-build step. Distribute MQ1995's self-contained program
// alongside ECG Lab without importing, transforming or bundling its code.
import { createHash } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (!process.argv[2]) throw new Error("Uso: node scripts/attach-study-atlas.mjs <carpeta-del-respaldo>");
const backup = resolve(process.argv[2]);
const dist = fileURLToPath(new URL("../dist", import.meta.url));

// MQ1995/ecg-study-tool bca068e3e2a57efc203949aa3c9dc2d6be8812a7.
// Pin the two SHA256SUMS entries in code and verify the notices as well.
const files = [
  ["ECG-Study-Tool.html", "index.html", "be50cd4784631397384ed4c8bee31ac95b5cbc87eeae9ece371e8f87bcd95968"],
  ["ECG-Study-Tool-fuentes.zip", "source.zip", "7538c91acdca1d6dadeaa629de92373db5b75048d2f120fc9204c917f89a6b1f"],
  ["ecg-study-tool/LICENSE", "LICENSE", "3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986"],
  ["ecg-study-tool/NOTICE.md", "NOTICE.md", "fb687e6114a3c21f61bc511398e1552af353eab998d20231778ee7470bf81924"],
];

// Check all four inputs before writing any of them. Copy the verified
// buffers themselves so the HTML, sources and credits remain byte-identical.
const verified = files.map(([source, name, expected]) => {
  const bytes = readFileSync(join(backup, source));
  if (createHash("sha256").update(bytes).digest("hex") !== expected)
    throw new Error("El archivo no corresponde al atlas bca068e: " + source);
  return { name, bytes };
});
if (!lstatSync(dist).isDirectory() || !lstatSync(join(dist, "index.html")).isFile())
  throw new Error("Se necesita el directorio dist generado por Vite.");
const atlas = join(dist, "atlas");
mkdirSync(atlas, { recursive: true });
if (!lstatSync(atlas).isDirectory()) throw new Error("dist/atlas debe ser un directorio local.");
for (const { name, bytes } of verified) {
  const target = join(atlas, name);
  const existing = lstatSync(target, { throwIfNoEntry: false });
  if (!existing) writeFileSync(target, bytes, { flag: "wx" });
  else if (!existing.isFile() || !readFileSync(target).equals(bytes))
    throw new Error("Ya existe una versión distinta de " + target);
}
console.log("ECG Study Tool bca068e y sus fuentes se verificaron y copiaron a dist/atlas.");
