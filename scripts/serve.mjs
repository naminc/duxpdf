import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";

const root = resolve("out");
const config = JSON.parse(
  await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
);
// The project uses only literal paths and (.*) wildcards.
const rules = config.headers.map(({ source, headers }) => {
  const pattern = source.includes("(.*)") ? new RegExp("^" + source + "$") : null;
  return {
    matches: (path) => (pattern ? pattern.test(path) : path === source),
    headers,
  };
});
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml",
  ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};
const port = Number(process.env.PORT ?? 3196);
createServer(async (request, response) => {
  try {
    const url = new URL(request.url ?? "/", "http://localhost");
    const filename = resolve(root, "." + decodeURIComponent(url.pathname));
    if (filename !== root && !filename.startsWith(root + sep)) {
      response.writeHead(404).end();
      return;
    }
    const found = await stat(filename).catch(() => undefined);
    if (found?.isDirectory() && !url.pathname.endsWith("/")) {
      response
        .writeHead(308, { Location: url.pathname + "/" + url.search })
        .end();
      return;
    }
    const target = found?.isDirectory()
      ? resolve(filename, "index.html")
      : filename;
    const file = await stat(target).catch(() => undefined);
    const path = file?.isFile() ? target : resolve(root, "404.html");
    const length = (await stat(path)).size;
    response.setHeader(
      "Content-Type",
      types[extname(path)] ?? "application/octet-stream",
    );
    response.setHeader("Content-Length", length);
    for (const { matches, headers } of rules) {
      if (matches(url.pathname)) {
        for (const { key, value } of headers) response.setHeader(key, value);
      }
    }
    response.writeHead(path === target ? 200 : 404);
    if (request.method === "HEAD") response.end();
    else createReadStream(path).pipe(response);
  } catch {
    response.writeHead(500).end();
  }
}).listen(port, "127.0.0.1", () =>
  process.stdout.write("DuxPDF static preview http://127.0.0.1:" + port + "\n"),
);
