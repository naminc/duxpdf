import { test, expect, type Page } from "@playwright/test";
import { PDFDocument, PDFRawStream, PDFName } from "pdf-lib";
import { readFile } from "node:fs/promises";
test.beforeEach(({ page }) => {
  page.on("dialog", (d) => d.accept());
});
async function open(page: Page, op: string, qty = 1) {
  await page.goto("/" + op + "/");
  await page.locator("[data-ready=true]").waitFor();
  const files = [];
  for (let i = 0; i < qty; i++) {
    const d = await PDFDocument.create();
    d.setTitle("Classified 1928");
    const p = d.addPage([360, 400]);
    p.drawText("SECRET " + i, { x: 40, y: 310, size: 20 });
    files.push({
      name: "source" + i + ".pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await d.save({ useObjectStreams: false })),
    });
  }
  if (qty) {
    await page.locator("input[type=file]").first().setInputFiles(files);
    await expect(page.locator(".drop")).toHaveCount(0, { timeout: 12000 });
  }
}
async function exportPdf(page: Page) {
  await page.locator("[type=submit]").click();
  const a = page.locator(".result a[download]");
  await expect(a).toBeVisible({ timeout: 20000 });
  const wait = page.waitForEvent("download");
  await a.click();
  return readFile(await (await wait).path());
}
for (const op of ["sign-pdf", "edit-pdf", "annotate-pdf", "redact-pdf"])
  test(op + " placement and export", async ({ page }) => {
    await open(page, op);
    await page.locator(".editStage .layers canvas").waitFor();
    if (op === "sign-pdf" || op === "edit-pdf")
      await page.locator(".properties textarea").fill("Nam");
    const canvas = page.locator(".draw");
    await canvas.scrollIntoViewIfNeeded();
    const r = (await canvas.boundingBox())!;
    await page.mouse.move(r.x + r.width * 0.05, r.y + r.height * 0.09);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width * 0.56, r.y + r.height * 0.3, {
      steps: 8,
    });
    await page.mouse.up();
    await expect(page.locator(".editor")).toContainText("1 marks");
    if (op === "sign-pdf") {
      await page.getByText("Save signature on device").click();
      await expect(page.getByText("Use saved signature")).toBeVisible();
      await page.getByText("Forget signature").click();
    }
    const bytes = await exportPdf(page),
      d = await PDFDocument.load(bytes, { updateMetadata: false });
    const objects = d.context.enumerateIndirectObjects(),
      images = objects.filter(
        ([, v]) =>
          v instanceof PDFRawStream &&
          v.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"),
      );
    expect(images.length).toBeGreaterThan(0);
    if (op === "redact-pdf") {
      expect(images).toHaveLength(1);
      expect(d.context.trailerInfo.Info).toBeUndefined();
      expect(d.getTitle()).toBeUndefined();
      expect(d.getPage(0).node.Annots()?.size() ?? 0).toBe(0);
      expect(bytes.includes("SECRET")).toBe(false);
      const sample = await page
        .locator(".result canvas")
        .first()
        .evaluate((el) => {
          const c = el as HTMLCanvasElement;
          return Array.from(
            c
              .getContext("2d")!
              .getImageData(c.width * 0.2, c.height * 0.2, 1, 1).data,
          );
        });
      expect(sample).toEqual([0, 0, 0, 255]);
      await page.locator(".result select").selectOption("pdf-to-text");
      await page.locator("[type=submit]").click();
      await expect(page.locator(".error")).toContainText("No readable text");
    }
  });
test("workflow and local save", async ({ page }) => {
  await open(page, "workflows", 2);
  await page.getByText("Save locally").click();
  await expect(page.locator(".desk")).toContainText("Saved");
  expect((await PDFDocument.load(await exportPdf(page))).getPageCount()).toBe(
    2,
  );
  await open(page, "workspace");
  await page.getByText("Manage local projects").click();
  await page.getByText("Save project").click();
  await expect(page.locator(".local")).toContainText("source0.pdf");
  await page.reload();
  await page.locator("[data-ready=true]").waitFor();
  await page.getByText("Manage local projects").click();
  await page.getByText("Open", { exact: true }).click();
  await expect(page.locator(".desk canvas")).toHaveCount(1);
});
test("comparison and local Markdown", async ({ page }) => {
  await open(page, "compare-pdf", 2);
  await page.getByLabel("Mode", { exact: true }).selectOption("diff");
  await expect(page.locator(".difference")).toBeVisible();
  await page.getByLabel("Mode", { exact: true }).selectOption("text");
  await expect(page.locator(".added")).toHaveText("1");
  await open(page, "markdown-to-pdf", 0);
  await page
    .locator("textarea")
    .fill(
      "# Report\n\n<script>alert(2)</script>\n\n![image](https://example.com/private)",
    );
  await expect(page.locator(".markdown h1")).toHaveText("Report");
  await expect(page.locator(".markdown script,.markdown img")).toHaveCount(0);
});
test("organizer undo and duplicate", async ({ page }) => {
  await open(page, "organize-pdf");
  await page.locator(".thumb").click();
  await page.getByText("Duplicate", { exact: true }).click();
  await page.getByTitle("Undo").click();
  await expect(page.locator(".thumb")).toHaveCount(1);
  await page.getByTitle("Redo").click();
  expect((await PDFDocument.load(await exportPdf(page))).getPageCount()).toBe(
    2,
  );
});
