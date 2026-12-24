import {
  mkdirSync,
  cpSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { build } from "esbuild";
import sharp from "sharp";
const dir = "public/runtime/";
mkdirSync(dir, { recursive: true });
const copy = (from, to) =>
  cpSync("node_modules/" + from, dir + to, { recursive: true });
for (const folder of ["cmaps", "standard_fonts", "wasm", "iccs"])
  copy("pdfjs-dist/" + folder, folder);
for (const file of ["pdf.min.mjs", "pdf.worker.min.mjs"])
  copy("pdfjs-dist/legacy/build/" + file, file);
copy("@neslinesli93/qpdf-wasm/dist/qpdf.wasm", "qpdf.wasm");
copy("@neslinesli93/qpdf-wasm/dist/qpdf.js", "qpdf.js");
copy("tesseract.js/dist/worker.min.js", "ocr.js");
copy(
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract-core-lstm.wasm.js",
);
for (const lang of ["eng", "vie"])
  copy(
    "@tesseract.js-data/" +
      lang +
      "/4.0.0_best_int/" +
      lang +
      ".traineddata.gz",
    lang + ".traineddata.gz",
  );
for (const size of [192, 512])
  await sharp("public/icon.svg")
    .resize(size)
    .png()
    .toFile(dir + size + ".png");
for (const name of ["pdf", "qpdf"])
  if (existsSync("src/engine/" + name + ".worker.ts"))
    await build({
      entryPoints: ["src/engine/" + name + ".worker.ts"],
      bundle: true,
      minify: true,
      outfile: dir + name + ".worker.js",
      platform: "browser",
      target: "es2022",
    });
const notices = [
  "DuxPDF • StackDux",
  "DuxImage utilities",
  readFileSync("public/duximage-license.txt", "utf8"),
  "qpdf (Apache-2.0) • Jay Berkenbilt and contributors, https://github.com/qpdf/qpdf",
  "Tesseract trained language data (Apache-2.0), https://github.com/tesseract-ocr/tessdata",
  "Noto fonts",
  readFileSync("public/fonts/OFL.txt", "utf8"),
];
for (const file of readdirSync("public/licenses").sort()) {
  notices.push(file, readFileSync("public/licenses/" + file, "utf8"));
}
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path || pkg.dev || !existsSync(path) || pkg.os) continue;
  const files = readdirSync(path).filter((n) =>
    /^(license|licence|notice|copying|ofl)([.-].*)?$/i.test(n),
  );
  notices.push(
    path.split("node_modules/").pop() +
      " " +
      pkg.version +
      " " +
      (pkg.license || ""),
    ...files.map((n) => {
      try {
        return readFileSync(path + "/" + n, "utf8");
      } catch {
        return "";
      }
    }),
  );
}
writeFileSync("public/notices.txt", notices.join("\n\n"));
