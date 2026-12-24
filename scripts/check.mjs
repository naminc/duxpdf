import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1360, height: 960 } });
  p.on("pageerror", (e) => console.log(e.message.slice(0, 300)));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 240));
  });
  const base = process.env.URL || "http://127.0.0.1:3196";
  await p.goto(base);
  await p.waitForTimeout(1000);
  await p.screenshot({ path: "tmp/home.png" });
  const d = await PDFDocument.create();
  d.addPage([420, 580]).drawText("Document review", { x: 40, y: 490 });
  d.addPage([500, 420]).drawText("Page two", { x: 40, y: 300 });
  await p.goto(base + "/reader/");
  await p.waitForTimeout(1500);
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "review.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await d.save()),
    });
  await p.waitForTimeout(3500);
  console.log((await p.locator("body").innerText()).slice(0, 500));
  await p.screenshot({ path: "tmp/read.png" });
  console.log(await p.locator(".textLayer").allTextContents());
} finally {
  await b.close();
}
