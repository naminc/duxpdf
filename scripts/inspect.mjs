import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { AxeBuilder } from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  const root = process.env.URL || "http://127.0.0.1:3196";
  page.on("pageerror", (e) =>
    console.error("Browser error", e.message.slice(0, 120)),
  );
  await page.goto(root + "/");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "tmp/mobile.png" });
  const axe = async () =>
    console.log(
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => [
        v.id,
        v.nodes[0].target,
      ]),
    );
  await axe();
  await page.setViewportSize({ width: 1320, height: 920 });
  const d = await PDFDocument.create();
  for (let i = 0; i < 150; i++) {
    const p = d.addPage([410, 540]);
    p.drawText("Folio " + (i + 1), { x: 40, y: 450 });
    p.drawText("Sample document", { x: 40, y: 410, size: 14 });
  }
  const buffer = Buffer.from(await d.save());
  await page.goto(root + "/reader/");
  await page.locator("[data-ready=true]").waitFor();
  const start = Date.now();
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({ buffer, mimeType: "application/pdf", name: "local.pdf" });
  await page.locator(".stage .layers canvas").first().waitFor();
  console.log(
    "150 pages",
    buffer.length,
    "bytes,",
    Date.now() - start,
    "ms to first page,",
    await page.locator("canvas").count(),
    "canvases",
  );
  await page.goto(root + "/redact-pdf/");
  await page.locator("[data-ready=true]").waitFor();
  const src = await PDFDocument.create();
  src.setAuthor("Testing");
  src.addPage([410, 540]).drawText("PRIVATE", { x: 45, y: 445 });
  await page
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      buffer: Buffer.from(await src.save()),
      mimeType: "application/pdf",
      name: "local.pdf",
    });
  await page.locator(".editStage .layers canvas").waitFor();
  const box = await page.locator(".draw").boundingBox();
  await page.mouse.move(box.x + box.width * 0.06, box.y + box.height * 0.11);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.25, {
    steps: 7,
  });
  await page.mouse.up();
  await page.waitForTimeout(250);
  await page.screenshot({ path: "tmp/editor.png" });
  await axe();
  page.on("dialog", (d) => d.accept());
  await page.locator("button[type=submit]").click();
  const link = page.locator(".result a[download]");
  await link.waitFor({ timeout: 15000 });
  const data = await link.evaluate(async (a) => [
    ...new Uint8Array(await (await fetch(a.href)).arrayBuffer()),
  ]);
  writeFileSync("tmp/redacted.pdf", Buffer.from(data));
} finally {
  await browser.close();
}
