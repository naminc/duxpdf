import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { mkdirSync, writeFileSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const d = await PDFDocument.create(),
  page = d.addPage([360, 320]);
page.drawText("Application", { x: 28, y: 270 });
const f = d.getForm();
f.createTextField("Name").addToPage(page, {
  x: 30,
  y: 200,
  width: 290,
  height: 37,
});
f.createCheckBox("Accept").addToPage(page, {
  x: 30,
  y: 150,
  width: 23,
  height: 23,
});
page.drawText("Accept", { x: 65, y: 155, size: 16 });
const dropdown = f.createDropdown("Region");
dropdown.addOptions(["North", "South"]);
dropdown.select("North");
dropdown.addToPage(page, { x: 30, y: 90, width: 120, height: 30 });
const radio = f.createRadioGroup("Choice");
radio.addOptionToPage("A", page, { x: 30, y: 34, width: 20, height: 20 });
radio.addOptionToPage("B", page, { x: 100, y: 34, width: 20, height: 20 });
radio.select("A");
const browser = await chromium.launch();
try {
  const p = await browser.newPage();
  p.on("dialog", (dialog) => dialog.accept());
  await p.goto((process.env.URL || "http://127.0.0.1:3196") + "/fill-pdf/");
  await p.locator("[data-ready=true]").waitFor();
  await p
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "form.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await d.save()),
    });
  await p.getByLabel("Name · Text").fill("Nguyễn Minh");
  await p.getByLabel("Accept · Check").check();
  await p.getByLabel("Region · List").selectOption("South");
  await p.getByLabel("Choice · Radio").selectOption("B");
  for (const mode of ["filled", "flattened"]) {
    if (mode === "flattened") {
      await p.getByText("Back to settings").click();
      await p.getByLabel("Flatten form fields").check();
    }
    await p.locator("button[type=submit]").click();
    const result = p.locator(".result a[download]");
    await result.or(p.locator(".error")).first().waitFor();
    if (!(await result.count()))
      throw Error(await p.locator(".error").innerText());
    const pdf = await result.evaluate(async (a) => [
      ...new Uint8Array(await (await fetch(a.href)).arrayBuffer()),
    ]);
    writeFileSync("tmp/" + mode + ".pdf", Buffer.from(pdf));
  }
} finally {
  await browser.close();
}
