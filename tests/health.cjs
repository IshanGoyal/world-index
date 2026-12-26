"use strict";

// Public production only. No accounts, cookies from users or protection bypasses.
const { chromium } = require("playwright");
const { setTimeout: delay } = require("node:timers/promises");
const origin = "https://tabtourist.com";
const www = "https://www.tabtourist.com/";
const requestOptions = { maxRedirects: 0, timeout: 12000 };

class CheckFailure extends Error {}
class Blocked extends CheckFailure {}

function checkStatus(response, expected, label) {
  const code = response.status();
  if (response.headers()["x-vercel-mitigated"] || [401, 403, 429].includes(code))
    throw new Blocked(`${label}: HTTP ${code}, possible firewall challenge or rate limit`);
  if (code !== expected) throw new CheckFailure(`${label}: expected ${expected}, got ${code}`);
}

async function probe(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  let stage = "www redirect";
  try {
    // Keep Chromium's real automation flag. Independently prevent analytics
    // ingestion, game downloads and third-party traffic during the smoke test.
    await context.route("**/*", (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const publicSite = url.origin === origin &&
        ["document", "stylesheet", "script"].includes(req.resourceType()) &&
        !url.pathname.startsWith("/_vercel/");
      const allowed = req.method() === "GET" &&
        (publicSite || (url.href === www && req.isNavigationRequest()));
      return allowed ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const assets = new Map();
    let pageError = false;
    page.on("pageerror", () => { pageError = true; });
    page.on("response", (r) => {
      const url = new URL(r.url());
      if (url.origin === origin || url.href === www) assets.set(url.origin + url.pathname, r);
    });
    // Follow the public redirect in stock Chromium, including its normal TLS
    // handshake. A firewall block is a monitor failure, never a reason to bypass.
    const home = await page.goto(www, { waitUntil: "domcontentloaded", timeout: 25000 });
    const title = await page.title();
    if (/security checkpoint|just a moment/i.test(title))
      throw new Blocked("A firewall checkpoint replaced the homepage");
    const redirect = assets.get(www);
    if (!redirect) throw new CheckFailure("Missing www response");
    checkStatus(redirect, 308, stage);
    if (redirect.headers().location !== origin + "/" ||
        home.request().redirectedFrom()?.url() !== www)
      throw new CheckFailure("www must redirect directly to the HTTPS root");
    stage = "homepage";
    checkStatus(home, 200, stage);
    if (home.url() !== origin + "/" || !/^(?:.+ · )?Tab Tourist$/.test(title))
      throw new CheckFailure("Unexpected homepage or title");
    const headers = home.headers();
    if (headers["x-content-type-options"] !== "nosniff" || headers["referrer-policy"] !== "no-referrer")
      throw new CheckFailure("Missing protection against content sniffing or referrer disclosure");
    stage = "live directory";
    const enabled = await page.evaluate(() => LiveTour.lineup.some(game=>!game.disabled));
    if (enabled) {
      await page.locator("#leave").click();
      await page.locator("#directory").waitFor();
      await page.locator("#query").fill("Boris Bikes");
      await page.locator("#results .tile strong").filter({hasText:/^Boris Bikes$/}).first().waitFor();
      await page.locator("#close").click();
      await page.locator("#liveNext").waitFor();
      checkStatus(await page.goto(origin + "/catalog.html", {waitUntil:"domcontentloaded"}), 200, "catalog");
    } else {
      await page.waitForURL(origin + "/catalog.html");
    }
    for (const path of [
      "/play/play.js", "/play/travel.js", "/play/art.js", "/play/play.css",
      "/src/app.js", "/src/style.css", "/data/catalog.js", "/src/player.js", "/src/telemetry.js",
      "/src/map.css", "/src/map.js", "/src/places.js", "/src/engine.js", "/src/search.js", "/src/tour.js",
    ]) {
      const asset = assets.get(origin + path);
      if (!asset) throw new CheckFailure(`Missing asset: ${path}`);
      checkStatus(asset, 200, path);
      if (path.endsWith(".js") && !/(?:java|ecma)script/i.test(asset.headers()["content-type"]))
        throw new CheckFailure(`Expected JavaScript: ${path}`);
      if (path.endsWith(".css") && !/^text\/css\b/i.test(asset.headers()["content-type"]))
        throw new CheckFailure(`Expected stylesheet: ${path}`);
    }

    stage = "catalog render";
    const links = page.locator("#results .worldLink");
    await links.first().waitFor();
    const total = await links.count();
    if (total < 2) throw new CheckFailure("Expected multiple worlds on the homepage");
    stage = "map directory";
    await page.locator("#mapToggle").click();
    await page.locator("#mapItems .mapCity").first().waitFor();
    await page.locator("#closeMap").click();
    stage = "local search";
    await page.locator("#q").fill("Boris Bikes");
    await links.filter({ hasText: /^Boris Bikes$/ }).first().waitFor();
    if ((await links.count()) >= total) throw new CheckFailure("Search failed to narrow results");
    if (pageError) throw new CheckFailure("Uncaught browser error during catalog, map or search");

    // Fetch the SDKs without executing them or sending synthetic visits.
    for (const path of ["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"]) {
      stage = path;
      const script = await context.request.get(origin + path, requestOptions);
      checkStatus(script, 200, path);
      if (!/(?:java|ecma)script/i.test(script.headers()["content-type"]) || !(await script.body()).length)
        throw new CheckFailure(`Expected a nonempty JavaScript response: ${path}`);
    }
    console.log("Passed HTTPS, www redirect, core assets, catalog, map, search and analytics scripts.");
  } catch (error) {
    if (error instanceof CheckFailure) throw error;
    // Never print remote response bodies, request headers, URLs or page text.
    const code = String(error.message).match(/\b(?:ERR_[A-Z_]+|EAI_AGAIN|ENOTFOUND|ETIMEDOUT|ECONNRESET)\b/)?.[0];
    throw new CheckFailure(`${stage}: ${code || "request or browser check failed"}`);
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    try {
      await probe(browser);
    } catch (error) {
      if (error instanceof Blocked || !(error instanceof CheckFailure)) throw error;
      console.warn(`Initial check failed (${error.message}). Retrying once in a clean context.`);
      await delay(12000);
      await probe(browser);
    }
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error("::error::" + (error instanceof CheckFailure ? error.message : "Health runner failed"));
  process.exitCode = 1;
});
