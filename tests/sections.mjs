import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const origin = process.env.TEST_ORIGIN || "http://127.0.0.1:3478";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    hasTouch: true,
  });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (
      new URL(r.url()).origin === new URL(origin).origin &&
      !r.ok() &&
      r.status() >= 400
    )
      errors.push(r.url().split("?")[0]);
  });
  const response = await page.goto(origin);
  const markup = await response.text();
  assert(
    markup.includes('id="therapies-title"') &&
      markup.includes('id="packages-title"') &&
      markup.includes('id="difference-title"'),
  );
  assert.deepEqual(
    await page
      .locator("main > section")
      .evaluateAll((nodes) =>
        nodes.map((el) => el.getAttribute("aria-labelledby")),
      ),
    [
      "hero-title",
      "therapies-title",
      "packages-title",
      "difference-title",
      "faq-title",
      "appointment-title",
      "visit-title",

    ],
  );
  const difference = page.locator("#difference");
  const current = difference.locator("button[aria-pressed=true]");
  const detailPhotos = await difference
    .locator("img")
    .evaluateAll((images) =>
      images.map(
        (image) => new URL(image.src).searchParams.get("url") ?? image.src,
      ),
    );
  assert.equal(detailPhotos.length, 4);
  assert.equal(new Set(detailPhotos).size, 4);
  assert.equal(await difference.locator("button img").count(), 0);
  assert.equal(await difference.locator("button[aria-pressed] svg").count(), 4);
  await difference.scrollIntoViewIfNeeded();
  await difference.getByRole("button", { name: "Pause spa details" }).click();
  assert.equal(await current.innerText(), "Therapists");
  await difference.getByRole("button", { name: "Previous detail" }).click();
  assert.equal(await current.innerText(), "Ambience");
  await difference.getByRole("button", { name: "Next detail" }).click();
  assert.equal(await current.innerText(), "Therapists");
  await difference.getByRole("button", { name: "Oils" }).click();
  await page.keyboard.press("ArrowRight");
  assert.equal(await current.innerText(), "Hygiene");
  assert.equal(await difference.locator("img[data-current=true]").count(), 1);
  await difference.getByRole("button", { name: "Play spa details" }).click();
  await difference.locator("[data-running=true]").waitFor();
  const accordion = page.locator("#therapies h3 button");
  assert.equal(await accordion.count(), 4);
  for (const [i, name] of [
    "Swedish massage",
    "Potli massage",
    "Hot stone therapy",
    "Chocolate massage",
  ].entries()) {
    const choice = accordion.nth(i);
    if (i) await choice.click();
    assert.equal(await choice.getAttribute("aria-expanded"), "true");
    assert.equal(
      await page.locator("#therapies [aria-expanded=true]").count(),
      1,
    );
    if (i === 1)
      await page
        .locator("#therapies")
        .getByRole("button", { name: "90 min" })
        .click();
    await page
      .getByRole("button", { name: "Enquire now about " + name, exact: true })
      .click();
    const panel = page.locator("#panel[open]");
    await panel.waitFor();
    assert.equal(await panel.locator("h2").innerText(), name);
    const url = new URL(
      await panel.locator('a[href^="https://wa.me"]').getAttribute("href"),
    );
    if (i === 1) {
      assert(url.searchParams.get("text").includes("90 minutes"));
      assert((await panel.innerText()).includes("₹2,399"));
    }
    assert(url.searchParams.get("text").includes(name));
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
  }
  await accordion.last().click();
  assert.equal(await accordion.last().getAttribute("aria-expanded"), "false");
  await accordion.first().click();
  const therapies = page.locator("#therapies");
  const more = therapies.getByRole("button", { name: "View all treatments" });
  const extra = [
    "Deep tissue therapy",
    "Aromatherapy massage",
    "Relaxation massage",
    "Ayurvedic massage",
    "Balinese massage",
    "Thai massage",
    "Couple massage",
    "Four hand massage",
    "Body polishing",
    "Detox therapy",
  ];
  const largePhotos = therapies.locator("img:not(button img)");
  const beforeExpand = await largePhotos.count();
  assert(beforeExpand <= 2);
  const firstPosition = await more.evaluate((el) => el.offsetTop);
  await more.click();
  assert.equal(await accordion.count(), 9);
  assert.equal(await page.locator("#panel[open]").count(), 0);
  assert.deepEqual(
    (await accordion.allTextContents()).slice(4),
    extra.slice(0, 5),
  );
  const next = therapies.getByRole("button", { name: "View 5 more" });
  assert((await next.evaluate((el) => el.offsetTop)) > firstPosition);
  await next.click();
  assert.equal(await page.locator("#panel[open]").count(), 0);
  assert.equal(await accordion.count(), 14);
  assert.deepEqual((await accordion.allTextContents()).slice(4), extra);
  assert.equal(await therapies.locator("h3 img").count(), 14);
  assert.equal(await largePhotos.count(), beforeExpand);
  await accordion.nth(5).click();
  await therapies.getByRole("button", { name: "90 min" }).click();
  await therapies
    .getByRole("button", { name: "Enquire now about Aromatherapy massage" })
    .click();
  const enquiry = page.locator("#panel[open]");
  assert((await enquiry.innerText()).includes("₹2,199"));
  const booking = new URL(
    await enquiry.locator('a[href^="https://wa.me"]').getAttribute("href"),
  );
  assert(
    booking.searchParams
      .get("text")
      .includes("Aromatherapy massage (90 minutes)"),
  );
  await page.keyboard.press("Escape");
  await enquiry.waitFor({ state: "detached" });
  await accordion.last().click();
  assert.equal(await accordion.last().getAttribute("aria-expanded"), "true");
  await therapies.getByRole("button", { name: "Show fewer" }).click();
  assert.equal(await accordion.count(), 4);
  assert.equal(await accordion.first().getAttribute("aria-expanded"), "true");
  assert(await more.isVisible());
  await page.click("#light");
  assert.equal(await page.locator("#spaces").count(), 0);
  const images = await page
    .locator("#therapies img, #packages img")
    .evaluateAll((imgs) =>
      Array.from(
        new Set(
          imgs.map(
            (i) =>
              new URL(i.src).searchParams.get("url") || new URL(i.src).pathname,
          ),
        ),
      ),
    );
  assert.equal(images.length, 11);
  assert(images.every((src) => !/(flow|dhara|touch|rooms)\./.test(src)));
  const cards = page.locator("#packages article");
  assert.equal(await cards.count(), 7);
  for (const [width, height] of [
    [1838, 952],
    [1470, 764],
    [1024, 768],
    [768, 1024],
    [423, 691],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() =>
      document.fonts.ready.then(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      ),
    );
    assert(
      await difference.evaluate((el) => {
        const controls = el
          .querySelector('[role="group"]')
          .getBoundingClientRect();
        const image = el
          .querySelector('img[data-current="true"]')
          .parentElement.getBoundingClientRect();
        return innerWidth <= 760
          ? controls.bottom <= image.top
          : controls.right <= image.left;
      }),
      "Bliss Difference layout at " + width,
    );
    assert(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth === innerWidth &&
          [
            ...document.querySelectorAll(
              "#packages article,#therapies h3 button,#difference button,#faq,#reviews,#appointment,#visit,main + footer",
            ),
          ].every((el) => el.scrollWidth <= el.clientWidth + 1),
      ),
      "Overflow at " + width,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const faq = page.locator("#faq details");
  // Five printed booking notes, plus the price and the address.
  assert.equal(await faq.count(), 7);
  assert.match(
    await faq.filter({ hasText: "How much does a massage cost" }).textContent(),
    /Body massages start at ₹[\d,]+ for \d+ minutes\. Spa packages start at ₹/,
  );
  assert.match(
    await faq.filter({ hasText: "Where is Bliss Spa in Raipur" }).textContent(),
    /Shriram Tower.*492099\. Open daily/,
  );
  for (const slug of ["swedish-massage", "bliss-relax-package"])
    assert(
      await page.locator('main a[href="/services/' + slug + '"]').count(),
      "The home page links to " + slug,
    );
  assert.equal(await faq.first().getAttribute("open"), "");
  await faq.nth(1).locator("summary").click();
  assert.equal(await page.locator("#faq details[open]").count(), 1);
  assert.match(
    await page.locator("#faq details[open] p").innerText(),
    /10 minutes/,
  );
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#faq details[open]").count(), 0);

  const reviews = page.locator("#reviews");
  assert.equal(await reviews.locator("figure[aria-hidden=false]").count(), 2);
  const activeQuote = reviews.locator(
    "figure[aria-hidden=false][data-second=false]",
  );
  assert.equal(
    await reviews.getByRole("img", { name: "5 out of 5 stars" }).count(),
    2,
  );
  assert.match(
    await reviews
      .locator("figure")
      .filter({ hasText: "Daitya Og" })
      .locator('[role="img"]')
      .getAttribute("aria-label"),
    /^4 out of 5 stars/,
  );
  const total = await reviews.locator("figure").count();
  assert(total >= 10);
  await reviews.getByRole("button", { name: "Next review" }).click();
  const currentQuote = await activeQuote.textContent();
  await page.keyboard.press("ArrowLeft");
  assert.notEqual(await activeQuote.textContent(), currentQuote);
  const reviewBox = await reviews.boundingBox();
  for (let i = 0; i < total; i++) {
    await reviews.getByRole("button", { name: "Next review" }).click();
    assert.equal((await reviews.boundingBox()).height, reviewBox.height);
    assert(
      await reviews.evaluate((card) => {
        const first = card.querySelector(
          'figure[aria-hidden="false"][data-second="false"]',
        );
        const second = card.querySelector('figure[data-second="true"]');
        return (
          first.getBoundingClientRect().bottom <=
          second.getBoundingClientRect().top + 1
        );
      }),
      "Review rows must not overlap",
    );
  }
  const profile = await reviews.getByRole("link").getAttribute("href");
  assert.equal(new URL(profile).hostname, "share.google");
  const visit = page.locator("#visit");
  assert.match(
    await visit.locator("address").innerText(),
    /4th Floor, Shriram Tower/,
  );
  assert.match(
    await visit
      .getByRole("link", { name: "Get directions" })
      .getAttribute("href"),
    /^https:\/\/www\.google\.com\/maps\/place\//,
  );
  const map = visit.locator("iframe");
  assert.equal(await map.getAttribute("loading"), "lazy");
  const embed = new URL(await map.getAttribute("src"));
  assert.equal(
    embed.origin + embed.pathname,
    "https://www.google.com/maps/embed",
  );
  assert(
    embed.searchParams
      .get("pb")
      .includes("0x3a28dfbabe74ef73:0x9be8809b63c6f342"),
  );
  const footer = page.locator("main + footer");
  const printed = (await footer.locator("address").innerText()).replace(
    /\s+/g,
    " ",
  );
  assert(
    printed.includes(
      "4th Floor, Shriram Tower, Opposite Urban Biryani, Kabir Nagar Road",
    ),
    printed,
  );
  // The street comes from Website Management and overrides the environment.
  assert(
    printed.includes("Mahoba Bazar, Raipur, Chhattisgarh"),
    'Website Management still spells the area "Mohba Bazar". The Google listing uses "Mahoba Bazar", and local search matches the address across both. Correct it under Website Management → contact details.',
  );
  for (const email of ["blisssparaipur@gmail.com"])
    assert.equal(
      await footer.locator('a[href="mailto:' + email + '"]').count(),
      1,
    );
  assert.equal(
    await footer.locator('a[href^="tel:"]').getAttribute("href"),
    "tel:+919893280077",
  );
  assert.equal(
    new URL(
      await footer.locator('a[href^="https://wa.me"]').getAttribute("href"),
    ).pathname,
    "/919893280077",
  );
  const phoneBox = await visit.locator('a[href^="tel:"]').boundingBox();
  const mapBox = await map.boundingBox();
  assert(
    mapBox.y >= phoneBox.y + phoneBox.height &&
      mapBox.y < phoneBox.y + phoneBox.height + 40,
  );
  const bookingDraft = new URL(
    await visit
      .getByRole("link", { name: "Book on WhatsApp" })
      .getAttribute("href"),
  );

  assert.match(bookingDraft.searchParams.get("text"), /book a spa session/);
  assert.equal(
    await visit.locator('a[href^="tel:"]').getAttribute("href"),
    "tel:+" + bookingDraft.pathname.slice(1),
  );
  assert(
    await page
      .locator('main + footer a[href^="#"]')
      .evaluateAll(
        (links) =>
          links.length >= 6 &&
          links.every((link) => document.getElementById(link.hash.slice(1))),
      ),
  );
  for (const [i, [name, minutes, price]] of [
    ["Bliss Relax", 90, "₹2,199"],
    ["Bliss Rejuvenate", 120, "₹2,999"],
    ["Bliss Ultimate", 150, "₹3,999"],
  ].entries()) {
    const card = cards.nth(i);
    assert((await card.innerText()).includes(price));
    await card.getByRole("button").click();
    const panel = page.locator("#panel[open]");
    assert.equal(await panel.locator("h2").innerText(), name + " Package");
    const text = new URL(
      await panel.locator('a[href^="https://wa.me"]').getAttribute("href"),
    ).searchParams.get("text");
    assert(text.includes(name + " Package (" + minutes + " minutes)"));
    await page.keyboard.press("Escape");
  }
  // A prepaid package names its sessions and never a length in minutes.
  for (const [i, [name, sessions, price]] of [
    ["Silver", 4, "₹6,999"],
    ["Gold", 8, "₹9,999"],
    ["Platinum", 13, "₹14,999"],
    ["Diamond", 30, "₹34,999"],
  ].entries()) {
    const card = cards.nth(i + 3);
    const words = await card.innerText();
    assert(words.includes(price) && words.includes(sessions + " sessions"));
    assert(!/\bmin/.test(words));
    await card.getByRole("button").click();
    const text = new URL(
      await page
        .locator('#panel[open] a[href^="https://wa.me"]')
        .getAttribute("href"),
    ).searchParams.get("text");
    assert(text.includes(name + " Package (" + sessions + " sessions)"));
    await page.keyboard.press("Escape");
  }
  await page.click("#discover");
  const rows = page.locator("#panel .row");
  assert.equal(await page.locator("#panel h3").count(), 3);
  for (const [i, rates] of [
    [1499, 1999],
    [1599, 2199],
    [1599, 2199],
    [1399, 1899],
    [1499, 1999],
    [1699, 2399],
    [1699, 2399],
    [1699, 2399],
    [2499],
    [2499],
    [2999],
    [2999],
    [1999],
    [2499],
    [2199],
    [2999],
    [3999],
    [6999],
    [9999],
    [14999],
    [34999],
  ].entries()) {
    const row = rows.nth(i);
    for (const rate of rates)
      assert(
        (await row.innerText()).includes("₹" + rate.toLocaleString("en-IN")),
      );
    await row.click();
    if (rates.length > 1)
      await page
        .locator("#panel")
        .getByRole("button", { name: "90 min" })
        .click();
    const link = new URL(
      await page
        .locator('#panel a[href^="https://wa.me"]')
        .getAttribute("href"),
    );
    const duration =
      i < 10 || i === 13 || i === 14
        ? 90
        : i === 15
          ? 120
          : i === 16
            ? 150
            : 60;
    const length =
      i > 16 ? [4, 8, 13, 30][i - 17] + " sessions" : duration + " minutes";
    assert(link.searchParams.get("text").includes(length));
    await page.click("#more");
  }
  await page.keyboard.press("Escape");
  await page.click("#tour");
  await page.waitForSelector("#film[open]");
  await page.keyboard.press("Escape");
  const chat = page.locator('main a[aria-label*="on WhatsApp"][data-visible]');
  const top = page.getByRole("link", { name: "Back to top" });
  assert.equal(await chat.getAttribute("href"), bookingDraft.toString());
  assert.equal(
    await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollBehavior,
    ),
    "auto",
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.waitForFunction(
    () =>
      getComputedStyle(document.documentElement).scrollBehavior === "smooth",
  );
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await chat.waitFor({ state: "visible" });
    await therapies.evaluate((el) =>
      el.scrollIntoView({ behavior: "instant" }),
    );
    await chat.waitFor({ state: "visible" });
    const y = (await chat.boundingBox()).y;
    await page.evaluate(() =>
      window.scrollBy({ top: 120, behavior: "instant" }),
    );
    await page.waitForFunction(() => window.scrollY > 900);
    assert(
      Math.abs((await chat.boundingBox()).y - y) < 12,
      "WhatsApp stays in place on scroll",
    );
    await difference.evaluate((el) =>
      el.scrollIntoView({ behavior: "instant" }),
    );
    assert(Math.abs((await chat.boundingBox()).y - y) < 2);
    await top.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    assert(Math.abs((await chat.boundingBox()).y - y) < 2);
    await top.click();
    await page.waitForFunction(() => window.scrollY === 0);
  }
  assert.deepEqual(errors, []);
  console.log(
    "SSR, Bliss difference, 4/9/14 inline therapies, package layouts, 21 menu prices, alternate times, WhatsApp links, FAQ, review carousel, booking, footer and hero tour passed.",
  );
} finally {
  await browser.close();
}
