import { test, expect } from "@playwright/test";

test("client navigation keeps the document and updates title and locale", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle("DuxPDF — Free PDF Tools");
  await page.waitForFunction(() => !!document.documentElement.dataset.theme);
  const navigations: string[] = [];
  const failedPayloads: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().includes("/__next.")) {
      failedPayloads.push(response.url());
    }
  });
  page.on("request", (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      navigations.push(request.url());
    }
  });
  const original = await page.evaluate(() => performance.timeOrigin);
  await page.locator(".actions a").first().click();
  await expect(page).toHaveTitle("DuxPDF — All Tools");
  await page.locator('.card[href="/merge-pdf/"]').click();
  await expect(page).toHaveTitle("DuxPDF — Merge PDF");
  await expect(page.locator(".workspace[data-ready=true]")).toBeVisible();
  await page.locator('nav a[href="/reader/"]').click();
  await expect(page.locator("h1")).toHaveText("PDF Reader");
  await page.locator(".lang").click();
  await expect(page).toHaveTitle("DuxPDF — Đọc PDF");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await page.locator("header .brand").click();
  await expect(page).toHaveTitle("DuxPDF — Công cụ PDF miễn phí");
  await page.goBack();
  await expect(page).toHaveTitle("DuxPDF — Đọc PDF");
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(original);
  expect(navigations).toEqual([]);
  expect(failedPayloads).toEqual([]);
});
