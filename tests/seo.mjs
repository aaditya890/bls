import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3478";
const base = process.env.TEST_CANONICAL_ORIGIN;
const robots = await (await fetch(origin + "/robots.txt")).text();
const xml = await (await fetch(origin + "/sitemap.xml")).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.route("**/*", (route) => {
    if (
      !["document", "stylesheet"].includes(route.request().resourceType()) ||
      !route
        .request()
        .url()
        .startsWith(origin + "/")
    )
      return route.abort();
    return route.continue();
  });
  if (!base) {
    assert.match(robots, /Disallow: \/\s/);
    assert.equal(urls.length, 0);
    await page.goto(origin);
    assert.equal(
      await page
        .locator("meta[name=google-site-verification], #bliss-analytics")
        .count(),
      0,
    );
    assert.match(
      await page.locator("meta[name=robots]").getAttribute("content"),
      /noindex/,
    );
    assert.equal(await page.locator("link[rel=canonical]").count(), 0);
    console.log("Preview is excluded from indexing.");
  } else {
    assert(robots.includes("Sitemap: " + base + "/sitemap.xml"));
    assert(robots.includes("Disallow: /admin"));
    assert.equal(new Set(urls).size, urls.length);
    const fixed = [
      "",
      "about",
      "gallery",
      "services",
      "contact",
      "privacy",
      "terms",
    ].map((key) => base + "/" + key);
    for (const url of fixed) assert(urls.includes(url), url);
    assert(urls.length > fixed.length, "No published service pages found");
    const titles = new Set(),
      descriptions = new Set();
    let offers = 0;
    for (const url of urls) {
      assert(url.startsWith(base + "/") && !url.includes("/admin"), url);
      const response = await page.goto(origin + new URL(url).pathname);
      assert.equal(response.status(), 200, url);
      const title = await page.title();
      const description = await page
        .locator("meta[name=description]")
        .getAttribute("content");
      assert(title.includes("Bliss Spa") && title.includes("Raipur"), title);
      assert(!titles.has(title) && !descriptions.has(description), url);
      titles.add(title);
      descriptions.add(description);
      assert.equal(await page.locator("h1").count(), 1, url);
      assert.equal(
        await page.locator("link[rel=canonical]").getAttribute("href"),
        url,
      );
      assert.equal(
        await page.locator('meta[property="og:url"]').getAttribute("content"),
        url,
      );
      assert.doesNotMatch(
        await page.locator("meta[name=robots]").getAttribute("content"),
        /noindex/,
      );
      const graph = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((nodes) =>
          nodes.flatMap((node) => JSON.parse(node.textContent)["@graph"]),
        );
      if (url === base + "/") {
        const spa = graph.find((n) => n["@type"] === "DaySpa");
        assert(
          spa.geo.latitude &&
            spa.geo.longitude &&
            spa.hasMap &&
            spa.address.postalCode &&
            spa.telephone,
        );
        assert.equal(spa.openingHoursSpecification.dayOfWeek.length, 7);
        assert.equal(spa.aggregateRating, undefined);
        assert.equal(await page.locator("#maintenance-title").count(), 0);
      } else if (!fixed.includes(url)) {
        const photo = await page
          .locator('meta[property="og:image"]')
          .getAttribute("content");
        assert(
          photo.startsWith(base + "/bliss/") &&
            xml.includes("<image:loc>" + photo + "</image:loc>"),
          url,
        );
        assert.equal(
          (await fetch(origin + new URL(photo).pathname, { method: "HEAD" }))
            .status,
          200,
          photo,
        );
        const service = graph.find((n) => n["@type"] === "Service");
        assert.equal(service.url, url);
        assert.equal(service.provider["@id"], base + "/#spa");
        assert(graph.some((n) => n["@type"] === "BreadcrumbList"));
        for (const offer of service.offers) {
          offers++;
          assert.equal(offer.priceCurrency, "INR");
          assert(
            (await page.locator("main").innerText()).includes(
              "₹" + offer.price.toLocaleString("en-IN"),
            ),
          );
        }
      }
    }
    if (process.env.TEST_PRINTED_MENU === "true") assert.equal(offers, 25);
    console.log(
      "Live SEO checks passed for",
      urls.length,
      "canonical pages including",
      urls.length - fixed.length,
      "services.",
    );
  }
} finally {
  await browser.close();
}
