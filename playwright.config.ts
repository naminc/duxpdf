import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 90000,
  workers: 2,
  reporter: "line",
  use: {
    baseURL: process.env.URL || "http://127.0.0.1:3196",
    acceptDownloads: true,
  },
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName: browserName as "chromium" | "firefox" | "webkit" },
  })),
  webServer: process.env.URL
    ? undefined
    : {
        command: "npm run start",
        url: "http://127.0.0.1:3196",
        reuseExistingServer: true,
      },
});
