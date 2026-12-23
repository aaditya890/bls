// Test the built site against a loopback stand-in. Never send a real appointment.
import assert from "node:assert/strict";
import { startFixture } from "./fixture.mjs";
import { once } from "node:events";
import { createServer } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "playwright-core";

const calls = [];
const failures = [];
let reads = 0;
let delay = 0;
let offline = false;
const menu = ["Swedish massage", "Potli massage"].map((title, i) => ({
  title,
  slug: i ? "potli-massage" : "swedish-massage",
  description: "Test treatment",
  minutes: 60,
  price: 1499,
  extended_minutes: 90,
  extended_price: 1999,
  category: "Body massage",
}));
const api = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.setHeader("Content-Type", "application/json");
  if (
    url.pathname === "/rest/v1/services" &&
    url.searchParams.get("published") === "eq.true"
  ) {
    reads++;
    await wait(delay);
    if (offline) return res.writeHead(503).end();
    return res.end(JSON.stringify(menu));
  }
  if (
    req.method === "POST" &&
    url.pathname === "/rest/v1/rpc/request_appointment"
  ) {
    let body = "";
    for await (const piece of req) body += piece;
    calls.push(JSON.parse(body));
    const failure = failures.shift();
    if (failure) {
      res.writeHead(failure).end(
        JSON.stringify({
          code: failure === 400 ? "P0001" : "TEMP",
          message: failure === 400 ? "Request limit reached" : "Unavailable",
        }),
      );
      return;
    }
    res.writeHead(204).end();
    return;
  }
  res.writeHead(404).end();
});
api.listen(0, "127.0.0.1");
await once(api, "listening");
const origin = "http://127.0.0.1:3486";
let browser, app;
try {
  app = await startFixture(3486, {
    ...process.env,
    MAINTENANCE_MODE: "false",
    PUBLISH_SITE: "false",
    MENU_SOURCE: "supabase",
    SUPABASE_URL: "http://127.0.0.1:" + api.address().port,
    SUPABASE_PUBLISHABLE_KEY: "offline-test-only",
    PHONE_E164: "+919893280077",
  });
  const built = Date.now();
  for (let i = 0; i < 50; i++) {
    assert.equal(app.exitCode, null);
    try {
      if ((await fetch(origin + "/robots.txt")).ok) break;
    } catch {}
    await wait(150);
  }
  assert(reads > 0, "Build should read the published menu");
  reads = 0;
  delay = 2200;
  for (const path of ["/", "/services", "/services/swedish-massage"]) {
    const start = performance.now();
    const response = await fetch(origin + path);
    const html = (await response.text()).replaceAll("<!-- -->", "");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-nextjs-cache"), "HIT");
    assert(html.includes("Swedish massage") && html.includes("1,499"), path);
    console.log(path, "HTML", Math.round(performance.now() - start), "ms");
  }
  assert.equal(reads, 0, "First page requests should not need the database");
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8500);
  await page.route("https://**/*", (route) => route.abort());
  const submit = async (scope, expected) => {
    await scope.locator("[name=name]").fill("Test Guest");
    await scope
      .locator("[name=phone]")
      .fill(expected ? "9000000000" : "91 90000-00000");
    await scope
      .locator('[aria-label="Quick date selection"] button')
      .nth(2)
      .click();
    const time = scope.locator("[name=time]");
    for (const [value, allowed] of [
      ["22:00", false],
      ["23:59", false],
      ["00:00", false],
      ["21:59", true],
    ]) {
      await time.fill(value);
      assert.equal(
        await time.evaluate((el) => el.checkValidity()),
        allowed,
        value,
      );
    }
    const count = calls.length;
    await scope.locator("form").evaluate((form) => {
      for (let i = 0; i < 6; i++) form.requestSubmit();
    });
    await scope.getByText("Request received").waitFor();
    await scope
      .getByText("We’ll call you to confirm this time.", { exact: true })
      .waitFor();
    assert.equal(await scope.getByText("Make another request").count(), 0);
    assert.doesNotMatch(await scope.innerText(), /still pending/i);
    assert.equal(calls.length, count + 1, "one request per submit burst");
    assert.equal(calls.at(-1).requested_service, expected);
    assert.equal(calls.at(-1).mobile, "9000000000");
  };
  await page.goto(origin + "/services/swedish-massage");
  menu[1].title = "Updated Potli";
  await page
    .locator("main")
    .getByRole("button", { name: "Book an appointment" })
    .click();
  const dialog = page.locator("#reservation");
  const choice = dialog.locator("select");
  assert.equal(await choice.inputValue(), "swedish-massage");
  await choice
    .locator("option", { hasText: "Updated Potli" })
    .waitFor({ state: "attached" });
  delay = 0;
  const menuReads = reads;
  const again = await fetch(origin + "/api/service-options");
  assert(again.ok);
  assert.equal((await again.json())[1].title, "Updated Potli");
  assert.equal(reads, menuReads, "second dropdown should reuse public choices");
  await choice.selectOption("potli-massage");
  await submit(dialog, "potli-massage");
  assert.match(await dialog.innerText(), /Updated Potli/);
  await page.keyboard.press("Escape");
  await page.goto(origin);
  const home = page.locator("#appointment");
  assert.equal(await home.locator("select").inputValue(), "");
  await submit(home, null);
  assert.equal(calls.length, 2);

  await page.locator("#menu").click();
  await page.locator("#drawer-book").click();
  await dialog.locator("[name=name]").fill("Repeat Guest");
  await dialog.locator("[name=phone]").fill("09000000000");
  await dialog
    .locator('[aria-label="Quick date selection"] button')
    .nth(3)
    .click();
  await dialog.locator("[name=time]").fill("15:00");
  const request = dialog.getByRole("button", { name: "Request appointment" });
  const message = dialog.getByRole("alert");

  failures.push(400);
  await request.click();
  await message.filter({ hasText: "Request limit reached" }).waitFor();
  assert.equal(calls.length, 3, "Do not retry validation errors");
  assert.equal(calls.at(-1).mobile, "9000000000");
  failures.push(503, 503);
  await request.click();
  await message.filter({ hasText: "couldn’t verify" }).waitFor();
  assert.equal(calls.length, 5);
  assert.deepEqual(calls.at(-1), calls.at(-2));
  assert.equal(
    await dialog.locator("[name=phone]").inputValue(),
    "09000000000",
  );
  await dialog.getByRole("link", { name: "Continue on WhatsApp" }).waitFor();
  await dialog.getByRole("link", { name: "Call the spa" }).waitFor();
  assert.equal(await dialog.getByText("Request received").count(), 0);

  failures.push(502);
  await request.click();
  await dialog.getByText("Request received").waitFor();
  assert.equal(calls.length, 7);
  assert.deepEqual(calls.at(-1), calls.at(-2));
  await page.keyboard.press("Escape");
  if (process.env.TEST_REVALIDATION === "1") {
    await wait(Math.max(0, built + 62000 - Date.now()));
    delay = 2200;
    offline = true;
    const start = performance.now();
    const stale = await fetch(origin + "/services");
    assert.equal(stale.headers.get("x-nextjs-cache"), "STALE");
    assert((await stale.text()).includes("Potli massage"));
    console.log(
      "During outage, cached menu returned in",
      Math.round(performance.now() - start),
      "ms",
    );
    await wait(delay + 700);
    offline = false;
    delay = 0;
    const refreshed = await fetch(origin + "/services/swedish-massage");
    assert((await refreshed.text()).includes("Swedish massage"));
    for (let i = 0; i < 25; i++) {
      await wait(250);
      const page = await fetch(origin + "/services/swedish-massage");
      if ((await page.text()).includes("Updated Potli")) break;
      assert(
        i < 24,
        "A successful background refresh should use the new service name",
      );
    }
    console.log(
      "Updated menu reached the public HTML after background refresh.",
    );
  }
  console.log(
    "Fresh published choices, editable preselection, changed service and no-preference submissions passed.",
  );
} finally {
  await browser?.close();
  app?.kill("SIGTERM");
  api.close();
}
