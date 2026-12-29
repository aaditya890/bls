import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3478";
const base = process.env.TEST_CANONICAL_ORIGIN;
const robots = await (await fetch(origin + "/robots.txt")).text();
const xml = await (await fetch(origin + "/sitemap.xml")).text();
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
// Search results, installs and the iOS home screen all need the brand mark.
async function icons(page) {
  await page.goto(origin);
  const svg = await page.locator("link[rel=icon]").getAttribute("href");
  const touch = await page
    .locator("link[rel=apple-touch-icon]")
    .getAttribute("href");
  const manifestHref = await page
    .locator("link[rel=manifest]")
    .getAttribute("href");
  for (const href of [svg, touch, manifestHref]) {
    assert(href, "Missing icon or manifest link");
    assert.equal(
      (await fetch(origin + href, { method: "HEAD" })).status,
      200,
      href,
    );
  }
  const manifest = await (await fetch(origin + manifestHref)).json();
  assert.equal(manifest.start_url, "/");
  assert(manifest.name.includes("Raipur"));
  assert(manifest.icons.some((icon) => icon.purpose === "maskable"));
  for (const icon of manifest.icons)
    assert.equal(
      (await fetch(origin + icon.src, { method: "HEAD" })).status,
      200,
      icon.src,
    );
}

// The questions a visitor reads are the questions search engines are given.
async function questions(page, graph, url) {
  const faq = graph.find((n) => n["@type"] === "FAQPage");
  assert(faq, url);
  assert.equal(faq["@id"], url + "#faq");
  const copy = await page.locator("#faq").innerText();
  for (const entry of faq.mainEntity) {
    assert(copy.includes(entry.name), entry.name);
    assert(entry.acceptedAnswer.text.length > 10);
  }
}

// A mistyped address answers 404 and names the spa without being indexed. The
// page itself streams to the browser, so tests/pages.mjs checks what it says.
async function missingPage(page) {
  for (const path of ["/no-such-page", "/services/no-such-treatment", "/a/b"]) {
    const response = await page.goto(origin + path);
    assert.equal(response.status(), 404, path);
    assert.match(
      await page.locator("meta[name=robots]").getAttribute("content"),
      /noindex/,
      path,
    );
    assert.match(await page.title(), /Page not found \| Bliss Spa Raipur/, path);
    assert.equal(await page.locator("link[rel=canonical]").count(), 0, path);
    assert(!urls.includes(base + new URL(path, base).pathname), path);
  }
}

// Returning visitors should not fetch the photography again.
async function mediaCache() {
  const header = (
    await fetch(origin + "/bliss/flow.jpg", { method: "HEAD" })
  ).headers.get("cache-control");
  assert.match(header, /max-age=(\d{6,})/);
}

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
    await icons(page);
    console.log("Preview is excluded from indexing.");
  } else {
    assert(robots.includes("Sitemap: " + base + "/sitemap.xml"));
    // The workspace stays out of search by its own headers. Naming it here or in
    // the sitemap would publish its address.
    assert(!/admin/i.test(robots));
    assert(robots.includes("Disallow: /api/"));
    assert.equal(new Set(urls).size, urls.length);
    // Every entry carries one build date and a crawl hint.
    const stamps = new Set(
      [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]),
    );
    assert.equal(stamps.size, 1, "Sitemap dates must come from one build");
    // From the build, so a restarted server does not claim that pages changed.
    assert(Date.parse([...stamps][0]) < Date.now());
    if (process.env.TEST_STARTED_AT)
      assert(
        Date.parse([...stamps][0]) < Number(process.env.TEST_STARTED_AT),
        "Sitemap dates must be older than the running server",
      );
    assert.equal(
      [...xml.matchAll(/<changefreq>/g)].length,
      urls.length,
      "Every URL needs a change frequency",
    );
    await icons(page);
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
      descriptions = new Set(),
      guides = new Set();
    let offers = 0;
    // No treatment page depends on the menu page alone to be found.
    await page.goto(origin + "/about");
    const linked = await page
      .locator("main + footer a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    for (const url of urls.filter((url) => !fixed.includes(url)))
      assert(linked.includes(new URL(url).pathname), "Footer misses " + url);
    for (const url of urls) {
      assert(url.startsWith(base + "/") && !/admin/i.test(url), url);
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
        assert.match(spa.priceRange, /^₹[\d,]+(–₹[\d,]+)?$/);
        assert.equal(spa.areaServed.name, "Raipur");
        assert.equal(spa.currenciesAccepted, "INR");
        await questions(page, graph, base + "/");
        const website = graph.find((n) => n["@type"] === "WebSite");
        assert(website.alternateName.includes("Bliss Spa Raipur"));
        const heading = await page.locator("h1").innerText();
        assert(/raipur/i.test(heading) && /bliss spa/i.test(heading), heading);
        assert.equal(await page.locator("#maintenance-title").count(), 0);
      } else if (!fixed.includes(url)) {
        const photo = await page
          .locator('meta[property="og:image"]')
          .getAttribute("content");
        assert(
          photo === base + "/bliss/share/" + url.split("/").pop() + ".jpg",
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
        assert(
          xml.includes("<image:loc>" + service.image + "</image:loc>"),
          url,
        );
        // More than the one line from the menu, and different on every page.
        const guide = page.locator('section[aria-labelledby="guide-title"]');
        const copy = await guide.locator("p").first().innerText();
        assert(copy.length > 90 && !guides.has(copy), url);
        guides.add(copy);
        assert(service.description.includes(copy), url);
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
      } else {
        const section = new URL(url).pathname.slice(1);
        const trail = graph.find((n) => n["@type"] === "BreadcrumbList");
        assert(trail, url);
        assert.equal(trail.itemListElement.at(0).item, base + "/");
        assert.equal(trail.itemListElement.at(-1).item, url);
        const spa = graph.find((n) => n["@type"] === "DaySpa");
        assert.equal(spa["@id"], base + "/#spa", url);
        if (section === "services") {
          const catalogue = graph.find((n) => n["@type"] === "CollectionPage")
            .mainEntity.itemListElement;
          assert.equal(
            catalogue.length,
            urls.length - fixed.length,
            "One offer per published treatment",
          );
          for (const offer of catalogue) assert(urls.includes(offer.url));
        }
        if (section === "gallery") {
          const photos = graph.find((n) => n["@type"] === "ImageGallery").image;
          assert(photos.length >= 12);
          for (const photo of photos)
            assert(
              xml.includes("<image:loc>" + photo.contentUrl + "</image:loc>"),
              photo.contentUrl,
            );
        }
        if (section === "contact") await questions(page, graph, url);
      }
      // Local directories that never parse JSON-LD still find the address.
      assert.equal(
        await page.locator('meta[name="geo.region"]').getAttribute("content"),
        "IN-CT",
      );
      assert.match(
        await page.locator('meta[name="ICBM"]').getAttribute("content"),
        /^21\.\d+, 81\.\d+$/,
      );
    }
    await missingPage(page);
    await mediaCache();
    if (process.env.TEST_PRINTED_MENU === "true") assert.equal(offers, 29);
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
