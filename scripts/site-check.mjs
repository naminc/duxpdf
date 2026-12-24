import { readFileSync, existsSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import { join } from "node:path";

const paths = readdirSync("out", { recursive: true }).filter(
  (file) =>
    file.endsWith("index.html") &&
    !file.startsWith("404") &&
    !file.startsWith("_"),
);
const canonicals = new Set();
for (const file of paths) {
  const html = readFileSync(join("out", file), "utf8");
  assert(
    html.includes("<title>DuxPDF — "),
    "Missing brand-first title " + file,
  );
  const vi = file.replaceAll("\\", "/").startsWith("vi/");
  assert(
    html.includes('<html lang="' + (vi ? "vi" : "en") + '"'),
    "Missing locale " + file,
  );
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert(
    canonical?.startsWith("https://pdf.stackdux.com/"),
    "Missing canonical " + file,
  );
  canonicals.add(canonical);
  for (const match of html.matchAll(/(?:href|src)="(\/[^"?#]*)"/g)) {
    const path = decodeURIComponent(match[1]);
    assert(
      existsSync("out" + path + (path.endsWith("/") ? "index.html" : "")),
      file + " links to missing " + path,
    );
  }
}
const sitemap = readFileSync("out/sitemap.xml", "utf8");
for (const url of canonicals)
  assert(
    sitemap.includes("<loc>" + url + "</loc>"),
    url + " missing from sitemap",
  );
console.log(
  paths.length +
    " static pages, " +
    canonicals.size +
    " canonical URLs. All local HTML references resolve.",
);
