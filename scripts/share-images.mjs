import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";

// Draws the 1200×630 pictures that WhatsApp and social media show for a shared
// link. Start the site first, then run this again after a treatment gets a new
// name or photo, or the opening hours change. Prices stay out, because they
// change without a new release.
const origin = process.env.SITE_ORIGIN || "http://127.0.0.1:3478";
const out = new URL("../public/bliss/share/", import.meta.url).pathname;
const font = (name) =>
  "data:font/woff2;base64," +
  readFileSync(
    new URL(`../app/(public)/fonts/${name}.woff2`, import.meta.url),
  ).toString("base64");

const css = `
  @font-face { font-family: Display; src: url(${font("cormorant")}); }
  @font-face { font-family: Display; font-style: italic; src: url(${font("cormorant-italic")}); }
  @font-face { font-family: Body; font-weight: 200 800; src: url(${font("modern")}); }
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; position: relative; overflow: hidden;
    background: linear-gradient(105deg, #22130c, #402110); color: #fffaef; }
  img { position: absolute; right: 0; top: 0; width: 720px; height: 630px; object-fit: cover;
    mask-image: linear-gradient(to right, transparent, #000 34%); }
  main { position: absolute; inset: 0 auto 0 66px; width: 590px; display: flex;
    flex-direction: column; justify-content: center; gap: 26px; text-shadow: 0 2px 18px #1a0d06; }
  small { font: 700 21px/1.3 Body; letter-spacing: .2em; text-transform: uppercase; color: #ffe5bd; }
  h1 { font: 500 100px/.98 Display; letter-spacing: -.045em; text-wrap: balance; }
  h1 em { color: #ffe5bd; }
  p { font: 550 27px/1.4 Body; letter-spacing: -.02em; color: #f4e7d8; }`;

const browser = await chromium.launch({ channel: "chrome" });
try {
  mkdirSync(out, { recursive: true });
  const reader = await browser.newPage({ javaScriptEnabled: false });
  await reader.goto(origin + "/services");
  const items = await reader
    .locator(
      'section[aria-label="Treatments and prices"] a[href^="/services/"]',
    )
    .evaluateAll((cards) =>
      cards.map((card) => {
        const img = card.querySelector("img");
        return {
          file: card.getAttribute("href").split("/").pop(),
          title: card.querySelector("h2").textContent,
          photo: new URL(img.src).searchParams.get("url"),
          position: img.style.objectPosition,
        };
      }),
    );
  items.unshift({
    file: "home",
    title: "Bliss Spa",
    photo: "/bliss/gallery/reception.webp",
    position: "50%",
    line: "Body massage & spa packages",
  });
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
  });
  await page.goto(origin + "/robots.txt");
  for (const { file, title, photo, position, line } of items) {
    await page.setContent(`<style>${css}</style><img alt=""><main>
      <small>${line ? "Raipur, Chhattisgarh" : "Bliss Spa · Raipur"}</small>
      <h1></h1><p></p></main>`);
    await page.evaluate(
      async ({ title, src, position, line }) => {
        const words = title.split(" ");
        const accent = document.createElement("em");
        accent.textContent = words.pop();
        document.querySelector("h1").append(words.join(" ") + " ", accent);
        document.querySelector("p").textContent =
          line ?? "Mahoba Bazar · Open daily, 11 AM – 10 PM";
        const img = document.querySelector("img");
        img.style.objectPosition = position;
        img.src = src;
        await Promise.all([img.decode(), document.fonts.ready]);
      },
      { title, src: origin + photo, position, line },
    );
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({
      path: out + file + ".jpg",
      type: "jpeg",
      quality: 82,
    });
  }
  console.log(items.length, "share pictures written to public/bliss/share");
} finally {
  await browser.close();
}
