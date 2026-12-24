import { test, expect, type Page } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { readFile } from "node:fs/promises";
import JSZip from "jszip";
async function fixture(form = false, count = 2) {
  const d = await PDFDocument.create();
  d.setAuthor("PRIVATE-FIXTURE-987");
  for (let i = 0; i < count; i++) {
    const p = d.addPage(i % 2 ? [460, 400] : [490, 620]);
    p.drawText("Local Document " + (i + 1), {
      x: 32,
      y: p.getHeight() - 90,
      size: 26,
    });
    if (form && !i) {
      const f = d.getForm();
      f.createTextField("Name").addToPage(p, { x: 20, y: 120 });
      f.createCheckBox("Agree").addToPage(p, { x: 50, y: 200 });
    }
  }
  return Buffer.from(await d.save());
}
const input = (buffer: Buffer, name = "private-fixture-987.pdf") => ({
  name,
  mimeType: "application/pdf",
  buffer,
});
async function open(page: Page, op: string, files = [input(Buffer.alloc(0))]) {
  await page.goto("/" + op + "/");
  await page.locator("[data-ready=true]").waitFor();
  if (files.length) {
    await page.locator("input[type=file]").first().setInputFiles(files);
    await expect(page.locator(".drop")).toHaveCount(0, { timeout: 15000 });
  }
}
async function exportFile(page: Page) {
  await page.locator("button[type=submit]").click();
  const output = page.locator(".result a[download]");
  await expect(output.or(page.locator(".error").first()).first()).toBeVisible({
    timeout: 35000,
  });
  if (!(await output.count()))
    throw Error(await page.locator(".error").first().innerText());
  const download = page.waitForEvent("download");
  await output.click();
  return readFile(await (await download).path());
}
test.beforeEach(async ({ page, baseURL }) => {
  const leaks: string[] = [];
  page.on("request", (req) => {
    if (!/^https?:/.test(req.url())) return;
    if (
      new URL(req.url()).origin !== new URL(baseURL!).origin ||
      !["GET", "HEAD"].includes(req.method()) ||
      req.postDataBuffer() !== null ||
      req.url().toLowerCase().includes("private-fixture")
    )
      leaks.push(req.url().split("?")[0]);
  });
  page.on("dialog", (d) => d.accept());
  await page.exposeFunction("testNetwork", () => leaks);
});
test.afterEach(async ({ page }) => {
  expect(
    await page.evaluate(() =>
      (window as Window & { testNetwork?: () => string[] }).testNetwork?.(),
    ),
  ).toEqual([]);
});
test("reader, invalid recovery, mobile and Vietnamese", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 810 });
  await page.goto("/vi/");
  await expect(page.locator("h1")).toContainText("miễn phí");
  await open(page, "reader", []);
  const picker = page.locator("input[type=file]").first();
  await picker.setInputFiles(input(Buffer.from("invalid")));
  await expect(page.locator(".error")).toContainText("Invalid");
  await picker.setInputFiles(input(await fixture()));
  await expect(page.locator(".textLayer").first()).toContainText(
    "Local Document",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
test("merge, reorder, rotate and download", async ({ page }) => {
  const b = await fixture();
  await open(page, "merge-pdf", [input(b), input(b, "other.pdf")]);
  await page.getByText("Reverse", { exact: true }).click();
  await page.locator(".pages [title=Rotate]").first().click();
  const d = await PDFDocument.load(await exportFile(page));
  expect(d.getPageCount()).toBe(4);
  expect(d.getPage(0).getWidth()).toBe(460);
  expect(d.getPage(0).getRotation().angle).toBe(90);
});
test("split by visual selection and ZIP", async ({ page }) => {
  await open(page, "split-pdf", [input(await fixture())]);
  await page.locator(".thumb").nth(1).click();
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    1,
  );
  await page.getByText("Back to settings").click();
  await page.locator(".settings select").first().selectOption("each");
  expect(
    Object.keys((await JSZip.loadAsync(await exportFile(page))).files),
  ).toHaveLength(2);
});
test("images round trip, numbers, watermark, text", async ({ page }) => {
  await open(page, "pdf-to-image", [input(await fixture())]);
  await page.locator(".thumb").first().click();
  const b = await exportFile(page);
  expect(b[1]).toBe(80);
  await open(page, "image-to-pdf", [
    { name: "local.png", mimeType: "image/png", buffer: b },
  ]);
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    1,
  );
  for (const op of [
    "page-numbers",
    "watermark-pdf",
    "rotate-pdf",
    "crop-pdf",
    "resize-pdf",
    "compress-pdf",
    "repair-pdf",
    "remove-metadata",
  ]) {
    await open(page, op, [input(await fixture())]);
    const d = await PDFDocument.load(await exportFile(page), {
      updateMetadata: false,
    });
    expect(d.getPageCount()).toBe(2);
    if (op === "remove-metadata") expect(d.getAuthor()).toBeUndefined();
    if (op === "rotate-pdf") expect(d.getPage(0).getRotation().angle).toBe(90);
    if (op === "crop-pdf")
      expect(d.getPage(0).getCropBox().width).toBeCloseTo(441);
  }
  await open(page, "pdf-to-text", [input(await fixture())]);
  expect((await exportFile(page)).toString()).toContain("Local Document 2");
});
test("protection and authorized removal", async ({ page }) => {
  await open(page, "protect-pdf", [input(await fixture())]);
  for (const el of await page.locator("[type=password]").all())
    await el.fill("sample-pass");
  const encrypted = await exportFile(page);
  await expect(PDFDocument.load(encrypted)).rejects.toThrow();
  await open(page, "unlock-pdf", [input(encrypted)]);
  await page.locator("[type=password]").fill("wrong");
  await page.locator("button[type=submit]").click();
  await expect(page.locator(".error")).toContainText("Incorrect");
  await page.locator("[type=password]").fill("sample-pass");
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    2,
  );
});
test("local OCR", async ({ page }) => {
  await open(page, "ocr-pdf", [input(await fixture())]);
  expect((await exportFile(page)).toString()).toContain("Local");
  await page.getByText("Back to settings").click();
  await page.locator(".settings select").selectOption("vie");
  expect((await exportFile(page)).length).toBeGreaterThan(8);
});
test("fill AcroForm and Unicode PDF", async ({ page }) => {
  await open(page, "fill-pdf", [input(await fixture(true))]);
  await page.getByLabel("Name · Text").fill("Nguyễn");
  await page.getByLabel("Agree · Check").check();
  const form = (await PDFDocument.load(await exportFile(page))).getForm();
  expect(form.getTextField("Name").getText()).toBe("Nguyễn");
  expect(form.getCheckBox("Agree").isChecked()).toBeTruthy();
  await page.getByText("Back to settings").click();
  await page.getByLabel("Flatten form fields").check();
  const flat = await PDFDocument.load(await exportFile(page));
  expect(flat.getForm().getFields()).toHaveLength(0);
  expect(flat.getPages().every((p) => !p.node.Annots()?.size())).toBe(true);
  await open(page, "text-to-pdf", []);
  await page.locator("textarea").fill("Tiếng Việt");
  expect((await PDFDocument.load(await exportFile(page))).getPageCount()).toBe(
    1,
  );
});
