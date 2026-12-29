import { startFixture } from "./fixture.mjs";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { get } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

// Exercise a production build over loopback without publishing or touching Supabase.
const origin = "http://127.0.0.1:43879";
const canonical = "https://blisssparaipur.com";
const env = {
  ...process.env,
  MAINTENANCE_MODE: "false",
  PUBLISH_SITE: "true",
  MENU_SOURCE: "printed",
  SITE_URL: canonical,
  SUPABASE_URL: "",
  SUPABASE_PUBLISHABLE_KEY: "",
  STREET_ADDRESS:
    "4th Floor, Shriram Tower, Opposite Urban Biryani, Kabir Nagar Road, Mahoba Bazar",
  PHONE_E164: "+919893280077",
  CONTACT_EMAIL: "blisssparaipur@gmail.com",
  GOOGLE_SITE_VERIFICATION: "test-verification",
  GA4_MEASUREMENT_ID: "G-LOCALTEST",
};
const server = await startFixture(43879, env);
const startedAt = Date.now();
async function request(host, path) {
  return new Promise((resolve, reject) => {
    const req = get(origin + path, { headers: { host } }, (res) => {
      res.resume();
      resolve(res);
    });
    req.on("error", reject);
  });
}
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    assert.equal(server.exitCode, null);
    try {
      if ((await fetch(origin + "/robots.txt")).ok) break;
    } catch {}
    await delay(150);
  }
  for (const alias of [
    "blisssparaipur.in",
    "www.blisssparaipur.in",
    "www.blisssparaipur.com",
  ]) {
    for (const path of [
      "/",
      "/services/swedish-massage?utm_source=maps",
      "/sitemap.xml",
    ]) {
      const result = await request(alias, path);
      assert.equal(result.statusCode, 308, alias + path);
      assert.equal(new URL(result.headers.location).href, canonical + path);
    }
  }
  assert.equal((await request("blisssparaipur.com", "/")).statusCode, 200);
  const html = await (await fetch(origin + "/")).text();
  assert(html.includes("test-verification") && html.includes("G-LOCALTEST"));
  assert(!html.includes('id="maintenance-title"'));
  const xml = await (await fetch(origin + "/sitemap.xml")).text();
  assert.equal((xml.match(/<loc>/g) || []).length, 28);
  const menu = await (await fetch(origin + "/services")).text();
  assert.equal(new Set(menu.match(/href="\/services\/[^"]+"/g)).size, 21);
  const seo = spawn(process.execPath, ["tests/seo.mjs"], {
    stdio: "inherit",
    env: {
      ...env,
      TEST_ORIGIN: origin,
      TEST_CANONICAL_ORIGIN: canonical,
      TEST_PRINTED_MENU: "true",
      TEST_STARTED_AT: String(startedAt),
    },
  });
  const [code] = await once(seo, "exit");
  assert.equal(code, 0);
  console.log(
    "All three aliases, deep links, tracking parameters, Google configuration and the printed menu passed.",
  );
} finally {
  server.kill("SIGTERM");
}
