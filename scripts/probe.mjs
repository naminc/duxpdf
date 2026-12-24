import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 150));
  });
  const d = await PDFDocument.create();
  d.addPage([500, 640]).drawText("Local processing", { x: 60, y: 510 });
  d.addPage([360, 420]).drawText("Review", { x: 30, y: 300 });
  await p.goto(process.env.URL || "http://127.0.0.1:3196");
  const output = await p.evaluate(
    async (input) => {
      let original = new Blob([new Uint8Array(input)]),
        encrypted;
      const output = {};
      for (const op of [
        "combine",
        "text-to-pdf",
        "compress-pdf",
        "protect-pdf",
        "unlock-pdf",
        "repair-pdf",
      ]) {
        const w = new Worker(
          "/runtime/" +
            (["combine", "text-to-pdf"].includes(op) ? "pdf" : "qpdf") +
            ".worker.js",
        );
        const data = await new Promise((r) => {
          w.onerror = () => r({ error: "worker" });
          w.onmessage = (e) => {
            if (!e.data.progress) r(e.data);
          };
          w.postMessage({
            op,
            files: [
              { id: "a", file: op === "unlock-pdf" ? encrypted : original },
            ],
            pages:
              op === "combine"
                ? [
                    { src: "a", n: 2, angle: 90 },
                    { src: "a", n: 1, angle: 0 },
                  ]
                : undefined,
            o: {
              password: "test123",
              confirm: "test123",
              quality: 82,
              preset: "recommended",
              paper: "A4",
              margin: 10,
              fontSize: 14,
              spacing: 1.5,
              content: "Tiếng Việt • Tài liệu của bạn",
            },
          });
        });
        w.terminate();
        if (op === "protect-pdf") encrypted = data.file;
        output[op] = data.file
          ? [...new Uint8Array(await data.file.arrayBuffer())]
          : data.error;
      }
      return output;
    },
    [...(await d.save())],
  );
  for (const [k, v] of Object.entries(output)) {
    console.log(k, typeof v === "string" ? v : v.length);
    if (Array.isArray(v)) writeFileSync("tmp/" + k + ".pdf", new Uint8Array(v));
  }
} finally {
  await browser.close();
}
