import { test, expect } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
test("cached reader and processing work after disconnect", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium" || !!process.env.URL,
    "Requires exported site and Chromium offline simulation",
  );
  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  const doc = await PDFDocument.create();
  doc.addPage([400, 500]).drawText("Offline document", { x: 20, y: 420 });
  const file = {
    buffer: Buffer.from(await doc.save()),
    name: "offline.pdf",
    mimeType: "application/pdf",
  };
  for (const offline of [false, true]) {
    await context.setOffline(offline);
    for (const route of ["reader", "rotate-pdf"]) {
      await page.goto("/" + route + "/");
      await page.locator("[data-ready=true]").waitFor();
      await page.locator("input[type=file]").first().setInputFiles(file);
      if (route === "reader")
        await expect(page.locator(".textLayer").first()).toContainText(
          "Offline document",
          { timeout: 12000 },
        );
      else {
        await page.locator("[type=submit]").click();
        await expect(page.locator(".result a[download]")).toBeVisible({
          timeout: 12000,
        });
      }
    }
  }
  await context.setOffline(false);
});
