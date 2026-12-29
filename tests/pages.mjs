import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3478";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 840 },
    reducedMotion: "reduce",
    hasTouch: true,
  });
  page.setDefaultTimeout(8500);
  const errors = [];
  const galleryRequests = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (
      path === "/gallery" ||
      decodeURIComponent(r.url()).includes("/bliss/gallery/")
    )
      galleryRequests.push(path);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().startsWith(origin + "/") && r.status() >= 400)
      errors.push(r.status() + " " + r.url());
  });
  await page.route("https://**/*", (r) => r.abort());
  const local = (path) => origin + path;
  const link = async (prefix, path) => {
    await page.locator(prefix + ' a[href="' + path + '"]').click();
    await page.waitForURL(local(path));
    await page.waitForSelector("main h1");
    if (prefix === "#drawer nav")
      await page.locator("#drawer[open]").waitFor({ state: "hidden" });
  };
  const button = (name) => page.getByRole("button", { name, exact: true });
  const widthCheck = async (width) => {
    await page.setViewportSize({ width, height: 820 });
    await page.evaluate(() => document.fonts.ready);
    const layout = await page.evaluate(() => {
      const [logo, nav, tools] = Array.from(
        document.querySelector("header").children,
      ).map((el) => el.getBoundingClientRect());
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        navOverlap: nav.width
          ? logo.right > nav.left || nav.right > tools.left
          : logo.right > tools.left,
      };
    });
    assert.deepEqual(
      layout,
      { overflow: 0, navOverlap: false },
      page.url() + " at " + width,
    );
  };
  await page.goto(local("/"));
  await page.locator("main + footer").scrollIntoViewIfNeeded();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(
    galleryRequests,
    [],
    "The homepage should not fetch the gallery",
  );
  await page.goto(local("/about"));
  await button("Watch tour").click();
  await page.waitForSelector("#film[open]");
  await page.keyboard.press("Escape");
  await page.click("#light");
  const theme = await page.locator(".bliss").getAttribute("data-theme");
  await link("header nav", "/services");
  assert.equal(await page.locator(".bliss").getAttribute("data-theme"), theme);
  const list = 'main section[aria-label="Treatments and prices"]';
  const cards = page.locator(list + ' a[href^="/services/"]');
  assert.equal(await cards.count(), 21);
  assert(
    (await cards.locator("img").count()) < 21,
    "Below-fold photos must wait for scroll",
  );
  for (let i = 0; i < 21; i++) {
    const card = cards.nth(i);
    await card.scrollIntoViewIfNeeded();
    await card.locator("img").evaluate((img) => img.decode());
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  assert.equal(
    new Set(
      await cards
        .locator("img")
        .evaluateAll((imgs) => imgs.map((i) => i.getAttribute("src"))),
    ).size,
    21,
  );
  for (const [name, total] of [
    ["Body massage", 8],
    ["Special therapies", 6],
    ["Packages", 7],
    ["All", 21],
  ]) {
    await button(name).click();
    assert.equal(await cards.count(), total);
  }
  const search = page.getByRole("searchbox");
  await search.fill("unknown item");
  await button("Show all treatments").click();
  await search.fill("  SWEDISH ");
  assert.equal(await cards.count(), 1);
  await link(list, "/services/swedish-massage");
  assert.equal(
    await page.locator("header a[aria-current=location]").getAttribute("href"),
    "/services",
  );
  assert.match(await page.locator("dl").innerText(), /₹1,999/);
  const guide = page.locator('main section[aria-labelledby="guide-title"]');
  assert.equal(
    await guide.locator("h2").innerText(),
    "Swedish massage in Raipur",
  );
  assert.match(
    await guide.innerText(),
    /Swedish massage is ₹1,499 for 60 minutes and ₹1,999 for 90 minutes/,
  );
  assert.match(
    decodeURIComponent(
      await page.locator("main a[data-visible]").getAttribute("href"),
    ),
    /Swedish massage/,
  );
  await page
    .locator("main")
    .getByRole("button", { name: "Book an appointment" })
    .click();
  const modal = page.locator("#reservation[open]");
  await modal.waitFor();
  assert.equal(await modal.locator("input").count(), 4);
  const service = modal.locator('select[name="service"]');
  assert.equal(await service.inputValue(), "swedish-massage");
  assert.equal(await service.locator("option").count(), 22);
  await service.selectOption("potli-massage");
  assert.equal(await service.inputValue(), "potli-massage");
  await service.selectOption("");
  assert.equal(await service.inputValue(), "");
  await page.keyboard.press("Escape");
  await page.locator("header .book").click();
  assert.equal(await service.inputValue(), "swedish-massage");
  assert.equal(await modal.locator('a[href="/privacy"]').count(), 1);
  await page.keyboard.press("Escape");
  await widthCheck(390);
  await page.click("#menu");
  await link("#drawer nav", "/gallery");
  const photos = page.locator('main picture img[src^="/bliss/gallery/"]');
  assert.equal(await photos.count(), 15);
  assert.equal(
    await photos.evaluateAll(
      (items) => items.filter((img) => img.loading === "lazy").length,
    ),
    12,
  );
  const checkPhotos = async (mobile) => {
    const sources = new Set();
    for (const photo of await photos.all()) {
      await photo.scrollIntoViewIfNeeded();
      const path = await photo.evaluate(async (img, preview) => {
        const expected = preview
          ? img.src.replace(".webp", "-preview.webp")
          : img.src;
        await img.decode();
        if (!img.alt || !img.naturalWidth || img.currentSrc !== expected)
          throw Error("Unexpected gallery image " + img.currentSrc);
        return new URL(img.currentSrc).pathname;
      }, mobile);
      sources.add(path);
    }
    assert.equal(sources.size, 15);
  };
  await checkPhotos(true);
  const mobilePhotos = galleryRequests.filter((path) =>
    path.startsWith("/bliss/gallery/"),
  );
  assert.equal(new Set(mobilePhotos).size, 15);
  assert(mobilePhotos.every((path) => path.endsWith("-preview.webp")));
  await button("Watch tour").click();
  await page.waitForSelector("#film[open]");
  await page.keyboard.press("Escape");
  await widthCheck(1366);
  await checkPhotos(false);
  await widthCheck(390);
  await page.click("#menu");
  await link("#drawer nav", "/contact");
  assert.equal(
    await page.locator('main a[href="tel:+919893280077"]').count(),
    1,
  );
  assert.equal(
    await page
      .locator('main a[href="mailto:blisssparaipur@gmail.com"]')
      .count(),
    1,
  );
  assert.equal(await page.locator("main iframe").count(), 1);
  await link("main + footer", "/privacy");
  await link("main", "/terms");
  await page.click("header .home-link");
  await page.waitForURL(local("/"));
  await page.waitForSelector("main .hero");
  assert.equal(await page.locator("main .hero").count(), 1);
  const homeService = page.locator('#appointment select[name="service"]');
  assert.equal(await homeService.inputValue(), "");
  assert.equal(await homeService.locator("option").count(), 22);
  assert.equal(await homeService.evaluate((el) => el.required), false);
  await homeService.selectOption("thai-massage");
  await page.click("#discover");
  await page.locator("#panel .serviceList .row").first().click();
  await page
    .locator("#panel")
    .getByRole("button", { name: "Request an appointment" })
    .click();
  assert.equal(await service.inputValue(), "swedish-massage");
  await page.keyboard.press("Escape");
  assert.equal(await homeService.inputValue(), "thai-massage");
  for (const route of [
    "/about",
    "/services",
    "/services/aromatherapy",
    "/services/bliss-ultimate-package",
    "/gallery",
    "/contact",
    "/privacy",
    "/terms",
  ]) {
    const result = await page.goto(local(route), {
      waitUntil: "domcontentloaded",
    });
    assert.equal(result.status(), 200);
    assert.equal(await page.locator("h1").count(), 1);
    assert.equal(await page.locator("main + footer").count(), 1);
    for (const width of [320, 390, 768, 1001, 1131, 1440])
      await widthCheck(width);
  }
  // Even a cached server page from a different day must start on today's date in Raipur.
  await page.clock.setFixedTime(new Date("2031-02-19T18:31:00Z"));
  await page.goto(local("/"), { waitUntil: "domcontentloaded" });
  await page.waitForSelector('#appointment input[type=date][min="2031-02-20"]');
  await page
    .locator("#appointment [aria-label='Quick date selection'] button")
    .first()
    .click();
  assert.equal(
    await page.locator("#appointment input[type=date]").inputValue(),
    "2031-02-20",
  );
  // A mistyped address answers 404 but keeps the site's chrome and offers the
  // menu, the rooms and the phone number rather than a dead end.
  for (const path of ["/no-such-page", "/services/no-such-treatment"]) {
    const missing = await page.goto(local(path));
    assert.equal(missing.status(), 404, path);
    await page.waitForSelector("main h1");
    assert.equal(await page.locator("main h1").innerText(), "Page not found.");
    assert.equal(await page.locator("header nav").count(), 1, path);
    for (const href of ["/", "/services", "/gallery", "/contact"])
      assert(
        await page.locator('main a[href="' + href + '"]').count(),
        path + " " + href,
      );
    const expected = errors.indexOf("404 " + local(path));
    assert(expected >= 0, path);
    errors.splice(expected, 1);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Desktop and drawer links, service categories and search, booking dialog, tour, responsive gallery images, contact, policies, page widths and the 404 passed.",
  );
} finally {
  await browser.close();
}
