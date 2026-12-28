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

// Optional acceleration only. Inspect metadata, never download or execute
// game files here. A missing mirror falls back to the verified upstreams.
async function checkMirror(context, page) {
  const options = { maxRedirects: 0, timeout: 5000 };
  try {
    const response = await context.request.get(origin + "/_worlds/manifest.json", options);
    checkStatus(response, 200, "Mirror manifest");
    const body = await response.body();
    if (body.length > 65536 || !/^application\/json\b/i.test(response.headers()["content-type"]))
      throw new Error();
    const { worlds } = JSON.parse(body);
    if (!worlds || typeof worlds !== "object" || Array.isArray(worlds)) throw new Error();
    const roster = await page.evaluate(() => LiveTour.lineup.filter(g => !g.disabled)
      .map(g => [g.id, g.files.map(file => file[1])]));
    const expected = new Map(roster);
    const files = new Map();
    const ids = Object.keys(worlds);
    for (const id of ids) {
      if (!/^[0-9a-f]{12}$/.test(id) || !expected.has(id) || !Array.isArray(worlds[id])) throw new Error();
      const missing = new Set(expected.get(id));
      for (const { hash, bytes } of worlds[id]) {
        if (typeof hash !== "string" || !/^[0-9a-f]{40}$/.test(hash) || !missing.delete(hash) ||
            !Number.isSafeInteger(bytes) || bytes < 1 || bytes > 24 * 1024 * 1024 ||
            (files.has(hash) && files.get(hash) !== bytes)) throw new Error();
        files.set(hash, bytes);
      }
      if (missing.size || !worlds[id].length) throw new Error();
    }
    const total = [...files.values()].reduce((sum, size) => sum + size, 0);
    console.log(`CDN manifest: ${ids.length}/${expected.size} worlds, ${files.size} files, ${total} bytes.`);
    if (ids.length < expected.size) console.warn("::warning::Incomplete CDN mirror. Some games need upstream downloads.");
    // Bound the request count as the catalog grows. Never use a URL from
    // the manifest. Each hash must also occur in the deployed player.
    const checks = await Promise.allSettled([...files].slice(0, 12).map(async ([hash, bytes]) => {
      const head = await context.request.head(origin + "/_worlds/" + hash + ".bin", options);
      checkStatus(head, 200, "Mirror file");
      const h = head.headers();
      if (!/^application\/octet-stream\b/i.test(h["content-type"]) ||
          !/^attachment\b/i.test(h["content-disposition"]) ||
          h["x-content-type-options"] !== "nosniff" || h["cross-origin-resource-policy"] !== "same-origin" ||
          !/\bsandbox\s*(?:$|[;,])/i.test(h["content-security-policy"]) ||
          !/\bimmutable\b/i.test(h["cache-control"]) ||
          (!h["content-encoding"] && h["content-length"] != null && Number(h["content-length"]) !== bytes))
        throw new Error();
    }));
    const failures = checks.filter(check => check.status === "rejected").length;
    if (failures) console.warn(`::warning::${failures}/${checks.length} CDN files missing or serving unexpected headers.`);
    else console.log(`CDN headers verified for ${checks.length} files.`);
  } catch {
    console.warn("::warning::CDN manifest unavailable or invalid. Check the mirror build and upstream fallback.");
  }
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
        (["document", "stylesheet", "script"].includes(req.resourceType()) ||
         url.pathname === "/api/world-health" || url.pathname === "/api/trending" || url.pathname === "/api/x-views" || url.pathname === "/api/renewals") &&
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
    if (home.url() !== origin + "/" || title !== "Tab Tourist")
      throw new CheckFailure("Unexpected homepage or title");
    const headers = home.headers();
    if (headers["x-content-type-options"] !== "nosniff" || headers["referrer-policy"] !== "no-referrer")
      throw new CheckFailure("Missing protection against content sniffing or referrer disclosure");
    const bundled=[...assets.keys()].filter(path=>
      /^\/src\/[a-f0-9]{32}\/(?:roster|runtime|directory)\.js$/.test(new URL(path).pathname));
    if(bundled.length){
      for(const name of ["roster","runtime","directory"]){
        const url=bundled.find(path=>path.endsWith("/"+name+".js"));
        if(!url)throw new CheckFailure("Missing "+name+" bundle");
        const response=assets.get(url);
        checkStatus(response,200,url);
        if(!/(?:java|ecma)script/i.test(response.headers()["content-type"]) ||
          !/immutable/.test(response.headers()["cache-control"]))
          throw new CheckFailure("Invalid script or cache header for "+name);
      }
      if(!await page.evaluate(()=>typeof WorldGlobe==="object" && typeof WorldRanking==="object" &&
        typeof Travel==="object" && typeof HostedPlayer==="object"))
        throw new CheckFailure("Launch dependencies missing");
    }
    stage = "live directory";
    const status = await context.request.get(origin + "/api/world-health", requestOptions);
    checkStatus(status, 200, "world health");
    const { paused, manual } = await status.json();
    if (![paused,manual].every(ids => Array.isArray(ids) && ids.every(id => /^[0-9a-f]{12}$/.test(id))) ||
        !manual.every(id=>paused.includes(id))) throw new CheckFailure("Invalid world health response");
    const enabled = await page.evaluate(ids => LiveTour.lineup.some(game=>!game.disabled && !ids.includes(game.id)), paused);
    if (enabled) {
      await page.locator("#planet canvas").waitFor();
      if (await page.locator("#atlas").getAttribute("aria-pressed") !== "true" ||
          await page.locator("#screen iframe, #hostedScreen iframe").count())
        throw new CheckFailure("Homepage must open on the globe without starting a game");
      await page.locator("#listView").click();
      await page.locator("#query").waitFor();
      // The release embeds play.css in the document. Check its effect before
      // navigating to the catalog, which loads separate stylesheets.
      const styled = await page.locator("#results .entry").first().evaluate(el =>
        getComputedStyle(el).display === "grid" && el.getBoundingClientRect().height > 0);
      if (!styled) throw new CheckFailure("Missing ranked directory layout");
      const rankings = await context.request.get(origin + "/api/x-views", requestOptions);
      checkStatus(rankings, 200, "X views");
      const rows = Object.values(await rankings.json());
      if (!rows.length || !rows.some(row => row.at > Date.now() - 26*3600000))
        throw new CheckFailure("No recent X views");
      await page.locator("#results .metric").filter({hasText:/[0-9]/}).first().waitFor();
      await page.locator("#trending").click();
      if (await page.locator("#trending").getAttribute("aria-pressed") !== "true")
        throw new CheckFailure("Trending unavailable");
      await page.locator("#views").click();
      // An archived catalog title may have no playable route on this device.
      // Search for a real, currently available game below the first result.
      const games=page.locator("#results button[data-world]");
      const countBefore=await games.count();
      const target=games.last();
      const id=await target.getAttribute("data-world");
      const name=await target.locator("strong").textContent();
      if(!name || !/^[0-9a-f]{12}$/.test(id))throw new CheckFailure("Missing playable result");
      await page.locator("#query").fill(name);
      if(!await page.locator('#results button[data-world="'+id+'"]').isVisible() ||
          countBefore>1 && await games.count()>=countBefore)
        throw new CheckFailure("An exact search did not find the selected world");
      const selected=await page.locator('#results button[aria-selected="true"] strong').textContent();
      if(selected!==name)throw new CheckFailure("Enter would open a different title");
      await page.locator("#query").fill("");
      if(await games.count()!==countBefore)throw new CheckFailure("Clearing search did not restore the list");
      await page.locator("#leave").click();
      await page.locator("#planet canvas").waitFor();
      checkStatus(await page.goto(origin + "/catalog.html", {waitUntil:"domcontentloaded"}), 200, "catalog");
    } else {
      await page.waitForURL(origin + "/catalog.html");
    }
    for (const path of [
      "/play/play.js", "/play/travel.js", ...(bundled.length?[]:["/src/ranking.js", "/src/globe.js"]),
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
    await checkMirror(context, page);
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
