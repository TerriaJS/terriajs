import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";
import type { BrowserCommand } from "vitest/node";

// The sites an embedded video loads from, answered here with a page of
// their own: no test reaches them. An iframe is a page of its own, which a
// service worker such as MSW's never sees, so the browser answers for it
const VIDEO_HOSTS =
  /^https:\/\/(?:www\.youtube\.com|www\.youtube-nocookie\.com|player\.vimeo\.com)\//;
const videoRequests: string[] = [];
const stubbedPages = new WeakSet<object>();

const stubVideoHosts: BrowserCommand<[]> = async ({ page }) => {
  if (stubbedPages.has(page)) return;
  stubbedPages.add(page);
  await page.route(VIDEO_HOSTS, async (route) => {
    videoRequests.push(route.request().url());
    await route.fulfill({
      contentType: "text/html",
      body: "<!doctype html><title>Video</title><p>Video</p>"
    });
  });
};

// The embeds the tests have asked the video sites for, so far
const videoHostRequests: BrowserCommand<[]> = () => [...videoRequests];

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    setupFiles: ["./src/test-setup.ts"],
    browser: {
      enabled: true,
      // Clipboard access, for what copies to it
      provider: playwright({
        contextOptions: { permissions: ["clipboard-read", "clipboard-write"] }
      }),
      headless: true,
      instances: [{ browser: "chromium" }],
      commands: { stubVideoHosts, videoHostRequests }
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "dist/", "**/*.config.ts", "**/*.config.js"]
    }
  }
});
