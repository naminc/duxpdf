import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
import { PDFDocument, rgb } from "pdf-lib";
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  const origin = process.env.URL || "http://127.0.0.1:3196";
  const unexpected = [];
  p.on("request", (r) => {
    if (r.url().startsWith("blob:") || r.url().startsWith("data:")) return;
    const u = new URL(r.url());
    // App Router adds a cache key to same-origin route payload requests.
    const routeQuery =
      /\/__next\.[^/]+\.txt$/.test(u.pathname) &&
      /^\?_rsc=[\w-]{1,64}$/.test(u.search);
    if (
      u.origin !== origin ||
      !["GET", "HEAD"].includes(r.method()) ||
      r.postDataBuffer() !== null ||
      (u.search && !routeQuery) ||
      u.href.includes("private-artifact")
    )
      unexpected.push(u.origin);
  });
  const source = await PDFDocument.create();
  const page = source.addPage([440, 520]);
  for (let j = 0; j < 100; j++)
    page.drawRectangle({
      x: (j % 10) * 38 + 25,
      y: Math.floor(j / 10) * 30 + 26,
      width: 24,
      height: 14,
      color: rgb(j / 100, 0.35, 0.8),
    });
  page.drawText("Offline conversion", { x: 30, y: 445 });
  const pdf = Buffer.from(await source.save());
  async function perform(op, buffer, ext, type) {
    await p.goto(origin + "/" + op + "/");
    await p.locator("[data-ready=true]").waitFor();
    await p
      .locator("input[type=file]")
      .first()
      .setInputFiles({
        name: "private-artifact." + ext,
        mimeType: type,
        buffer,
      });
    const run = p.locator("button[type=submit]");
    await run.click();
    const a = p.locator(".result a[download]");
    await a.or(p.locator(".error")).first().waitFor({ timeout: 60000 });
    if (!(await a.count()))
      throw Error(op + " " + (await p.locator(".error").innerText()));
    return Buffer.from(
      await a.evaluate(async (x) => [
        ...new Uint8Array(await (await fetch(x.href)).arrayBuffer()),
      ]),
    );
  }
  for (const ext of ["jpg", "png"]) {
    const photo = await perform("pdf-to-" + ext, pdf, "pdf", "application/pdf");
    const metadata = await sharp(photo).metadata();
    assert.equal(metadata.format, ext === "jpg" ? "jpeg" : "png");
    const roundTrip = await perform(
      ext + "-to-pdf",
      photo,
      ext,
      "image/" + metadata.format,
    );
    assert.equal((await PDFDocument.load(roundTrip)).getPageCount(), 1);
    if (ext === "png") {
      const text = await perform(
        "ocr-pdf",
        roundTrip,
        "pdf",
        "application/pdf",
      );
      assert.match(text.toString(), /conversion/i);
    }
    console.log(ext + " round trip passed");
  }
  const broken = Buffer.from(
    pdf.toString("latin1").replace(/startxref\s+\d+/, "startxref\n8"),
    "latin1",
  );
  assert.notDeepEqual(broken, pdf);
  const repaired = await perform(
    "repair-pdf",
    broken,
    "pdf",
    "application/pdf",
  );
  writeFileSync("tmp/recovered.pdf", repaired);
  assert.equal((await PDFDocument.load(repaired)).getPageCount(), 1);
  assert.deepEqual(unexpected, []);
  console.log("Scanned OCR, broken xref recovery and request checks passed.");
} finally {
  await browser.close();
}
