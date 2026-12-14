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
      "/": "Time to",
      "/about": "About",
      "/services": "Aromatherapy",
      "/services/aromatherapy": "Choose a scent",
      "/gallery": "Gallery",
      "/contact": "Contact",
      "/admin": "Sign-in is disabled",
    })) {
      const response = await page.goto("http://127.0.0.1:3478" + path);
      assert.equal(response.status(), 200);
      assert((await page.locator("body").innerText()).includes(expected), path);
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
