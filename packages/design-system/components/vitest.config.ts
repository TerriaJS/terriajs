import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { playwright } from "@vitest/browser-playwright";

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
      instances: [{ browser: "chromium" }]
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules/", "dist/", "**/*.config.ts", "**/*.config.js"]
    }
  }
});
