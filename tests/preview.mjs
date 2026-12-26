import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [, adminPath] = readFileSync(
  new URL("../app/admin/path.ts", import.meta.url),
  "utf8",
).match(/adminPath = "([^"]+)"/);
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
      [adminPath]: "Workspace sign in",
    })) {
      const response = await page.goto(
        (process.env.TEST_ORIGIN || "http://127.0.0.1:3478") + path,
      );
      assert.equal(response.status(), 200);
      if (
        new URL(page.url()).pathname === "/" &&
        process.env.MAINTENANCE_MODE === "true"
      ) {
        assert.equal(await page.locator("main").count(), 1);
        assert.equal(await page.locator("h1").count(), 1);
        assert.equal(await page.locator("main > .hero:first-child").count(), 1);
        const notice = page.locator(
          'main > section:last-child[aria-labelledby="maintenance-title"]',
        );
        assert.match(
          await notice.locator("h2").innerText(),
          /Website under\s+maintenance/i,
        );
        const heroBox = await page.locator(".hero").boundingBox();
        const noticeBox = await notice.boundingBox();
        assert(noticeBox.y >= heroBox.y + heroBox.height - 1);
        assert(
          await notice
            .locator("svg")
            .last()
            .evaluate((el) => el.getBoundingClientRect().width > 120),
        );
      }
      const text = (await page.locator("body").innerText()).toLowerCase();
      if (path !== adminPath && process.env.MAINTENANCE_MODE === "true") {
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
      if (path === adminPath)
        assert(response.headers()["cache-control"].includes("no-store"));
      console.log(width, path);
    }
    await page.close();
  }
} finally {
  await browser.close();
}
