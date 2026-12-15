import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      javaScriptEnabled: false,
    });
    for (const [path, expected] of Object.entries({
      "/": "Bliss Spa",
      "/about": "About",
      "/services": "Aromatherapy",
      "/services/aromatherapy": "Choose a scent",
      "/gallery": "Gallery",
      "/contact": "Contact",
      "/admin": "Private workspace",
    })) {
      const response = await page.goto(
        (process.env.TEST_ORIGIN || "http://127.0.0.1:3478") + path,
      );
      assert.equal(response.status(), 200);
      const text = (await page.locator("body").innerText()).toLowerCase();
      if (path !== "/admin" && process.env.MAINTENANCE_MODE !== "false") {
        assert.equal(new URL(page.url()).pathname, "/");
        assert(text.includes("maintenance"), path);
      } else assert(text.includes(expected.toLowerCase()), path);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path,
      );
      assert(
        (
          await page
            .locator("meta[name=robots]")
            .first()
            .getAttribute("content")
        ).includes("noindex"),
      );
      if (path === "/admin")
        assert(response.headers()["cache-control"].includes("no-store"));
      console.log(width, path);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
