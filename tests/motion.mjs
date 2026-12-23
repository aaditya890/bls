import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "chrome" });
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3478";
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 850 },
    hasTouch: true,
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  const requests = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().slice(0, 160));
  });
  page.on("request", (request) => requests.push(request.url()));
  await page.goto(origin);
  await page.waitForFunction(
    () => document.querySelector("#visual video").currentTime > 0.1,
  );
  assert.deepEqual(
    await page
      .locator("header nav a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
    ["/", "/about", "/services", "/gallery", "/contact"],
  );
  assert.equal(
    requests.some((url) =>
      /\/(inside\.mp4|reception\.mp4|suite\.webp|garden\.webp|hallway\.webp)$/.test(
        url,
      ),
    ),
    false,
  );
  assert.equal(await page.locator("h1").count(), 1);
  for (const name of ["description", "twitter:card", "robots"])
    assert(
      await page.locator('meta[name="' + name + '"]').getAttribute("content"),
    );
  assert(
    await page.locator('meta[property="og:title"]').getAttribute("content"),
  );
  assert.equal(await page.locator("link[rel=canonical]").count(), 0);
  assert.equal(
    await page.locator('script[type="application/ld+json"]').count(),
    0,
  );
  const palette = () => page.locator(".bliss").getAttribute("data-theme");
  const original = await palette();
  await page.click("#light");
  const switched = await palette();
  assert.notEqual(original, switched);
  await page.reload();
  await page.waitForFunction(
    (t) => document.querySelector(".bliss").dataset.theme === t,
    switched,
  );
  for (const index of [1, 2, 0]) {
    await page.locator(".scenes button").nth(index).click();
    await page.waitForFunction(
      (i) => document.querySelectorAll("#visual video")[i].currentTime > 0.05,
      index,
    );
    assert.equal(await page.locator("#visual video.current").count(), 1);
  }
  await page.click("#motion");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("video")].every((v) => v.paused),
  );
  const track = page.locator(".hero audio");
  assert.equal(await track.getAttribute("preload"), "none");
  assert(!requests.some((url) => url.endsWith("/bliss/welcome.m4a")));
  for (const state of ["true", "false"]) {
    await page.click("#sound");
    if (state === "true") {
      await page.waitForFunction(
        () => document.querySelector(".hero audio").currentTime > 0.1,
      );
      assert(
        await track.evaluate(
          (el) => el.loop && el.duration > 39 && el.duration < 40,
        ),
      );
    } else assert(await track.evaluate((el) => el.paused));
    assert.equal(
      await page.locator("#sound").getAttribute("aria-pressed"),
      state,
    );
  }
  await page.click("#discover");
  await page.waitForSelector("#panel[open] .row");
  assert.equal(await page.locator("#panel .row").count(), 17);
  await page.locator("#panel .row").first().click();
  const tel = await page.locator('#panel a[href^="tel:"]').getAttribute("href");
  const message = new URL(
    await page.locator('#panel a[href^="https://wa.me"]').getAttribute("href"),
  );
  assert.equal(message.pathname, "/" + tel.slice(5));
  assert(message.searchParams.get("text").includes("Swedish massage"));
  await page.click("#more");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#menu");
  await page.click("#drawer-book");
  await page.waitForSelector("#reservation[open]");
  assert.equal(await page.locator("#reservation input").count(), 4);
  const quickDates = page.locator(
    '#reservation [aria-label="Quick date selection"] button',
  );
  assert.equal(await quickDates.count(), 7);
  await quickDates.nth(2).click();
  const date = page.locator('#reservation input[name="date"]');
  const today = await date.getAttribute("min");
  const expected = new Date(today);
  expected.setUTCDate(expected.getUTCDate() + 2);
  assert.equal(await date.inputValue(), expected.toISOString().slice(0, 10));
  await date.fill(today);
  assert.equal(await quickDates.first().getAttribute("aria-pressed"), "true");
  await page.click("#reservation .close");
  await page.click("#menu");
  await page.click("#drawer-tour");
  await page.waitForFunction(
    () => document.querySelector("#film video")?.currentTime > 0.05,
  );
  await page.click("#hold");
  assert.equal(
    await page.locator("#film .time span").last().textContent(),
    "0:24",
  );
  assert.equal(await page.locator("#film .shot").count(), 4);
  await page
    .locator("#film")
    .evaluate((el) =>
      Promise.all([...el.querySelectorAll("img")].map((i) => i.decode())),
    );
  assert.deepEqual(
    await page
      .locator("#film .shot img")
      .evaluateAll((images) => images.map((i) => new URL(i.src).pathname)),
    [
      "/bliss/reception.jpg",
      "/bliss/hallway.webp",
      "/bliss/suite.webp",
      "/bliss/garden.webp",
    ],
  );
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator("#film h2").innerText(), "The corridor");
  await page.click("#prev");
  await page.click("#next");
  await page.locator("#clips button").last().click();
  assert.equal(await page.locator("#film h2").innerText(), "The green room");
  assert(await page.locator("#film video").evaluate((v) => v.paused));
  for (const [width, height] of [
    [320, 568],
    [375, 631],
    [375, 667],
    [430, 932],
    [701, 780],
    [390, 844],
    [768, 1024],
    [1440, 850],
    [844, 390],
    [480, 320],
  ]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const film = document.querySelector("#film"),
        video = film.querySelector("video");
      const box = video.getBoundingClientRect();
      return (
        getComputedStyle(video).objectFit === "contain" &&
        Math.abs(box.width / box.height - 0.45) < 0.01 &&
        film.scrollWidth <= film.clientWidth + 1 &&
        film.scrollHeight <= film.clientHeight + 1 &&
        [...film.querySelectorAll(".shot img,#clips img")].every((img) => {
          const r = img.getBoundingClientRect(),
            parent = img.parentElement.getBoundingClientRect();
          return (
            getComputedStyle(img).objectFit === "contain" &&
            r.left >= parent.left - 1 &&
            r.right <= parent.right + 1 &&
            r.bottom <= parent.bottom + 1 &&
            r.top >= parent.top - 1
          );
        }) &&
        document.documentElement.scrollWidth <= innerWidth
      );
    });
    assert(fits, "Tour layout " + width + "x" + height);
  }
  await page.click("#hold");
  await page.waitForFunction(
    () => document.querySelector("#elapsed").textContent === "0:18",
  );
  await page.click("#next");
  await page.waitForFunction(
    () =>
      document.querySelector("#film video").currentTime > 0.05 &&
      !document.querySelector("#film video").paused,
  );
  await page.waitForFunction(
    () => document.querySelector("#film h2").textContent === "The corridor",
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector("#film", { state: "detached" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#menu");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForSelector("#drawer[open]", { state: "detached" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.waitForSelector('#motion[aria-label="Play animation"]');
  assert(await page.locator("#visual video.current").evaluate((v) => v.paused));
  assert.deepEqual(errors, []);
  console.log(
    "Themes, film playback, sound, treatment enquiry links, drawer, room tour, reduced motion and metadata passed.",
  );
} finally {
  await browser.close();
}
