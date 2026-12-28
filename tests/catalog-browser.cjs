"use strict";

// Against the local built site. The separate gameplay suite starts real
// games. This check needs only the catalog and the player's header.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { retired } = require("../scripts/world-export.cjs");
const worlds = require("../scripts/live-worlds.cjs").inputs().worlds.filter(w => !retired.has(w.id));
const models = require("../src/models.js");
const root = "http://127.0.0.1:8023";

async function check(browser, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const context = await browser.newContext({ viewport, isMobile:mobile, hasTouch:mobile, serviceWorkers:"block" });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const act = el => mobile ? el.tap() : el.click();
  const rows = page.locator("#results [data-row]");
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.origin === root && !url.pathname.startsWith("/_worlds/") ? route.continue() : route.abort();
  });
  async function layout(view) {
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    assert(width <= viewport.width + 1, view + " overflowed at " + viewport.width + "px");
    if (view !== "Player") {
      assert.equal(await page.locator("#more, #saved, #filters, #results .placeholder, #results .mapref, #results [data-icon=globe]").count(), 0);
    }
  }
  async function inventory(key = "", open = false) {
    const expected = worlds.filter(w => models.matches(w,key) && (!open || w.license)).map(w => w.id);
    const ids = await rows.evaluateAll(items => items.map(row => row.dataset.row));
    assert.deepEqual(ids.sort(),expected.sort(),"wrong worlds for model " + (key || "all") + ", open source " + open);
  }
  try {
    await page.goto(root + "/catalog.html", { waitUntil:"domcontentloaded" });
    await rows.first().waitFor();
    assert.equal(worlds.length,473);
    await inventory();
    await layout("List");
    assert.equal(await rows.locator(".worldLink[href]").count(),worlds.length);
    for (const field of ["name","place","model","visits"]) {
      const button = page.locator('th [data-sort="' + field + '"]');
      assert.equal(await button.count(),1);
      assert(await button.isVisible(), field + " sort was hidden");
      const aligned = await button.evaluate(el => {
        const range = document.createRange();
        range.selectNodeContents(el.firstChild);
        const text = range.getBoundingClientRect();
        const arrow = el.querySelector("svg").getBoundingClientRect();
        return arrow.left >= text.right - 1 && Math.abs(arrow.top + arrow.height/2 - text.top - text.height/2) < 4;
      });
      assert(aligned, field + " sort arrows do not sit beside the heading");
      const direction = () => button.evaluate(el => el.closest("th").getAttribute("aria-sort"));
      await act(button);
      const first = await direction();
      assert.match(first,/^(ascending|descending)$/);
      const top = await rows.first().getAttribute("data-row");
      await act(button);
      assert.equal(await direction(),first === "ascending" ? "descending" : "ascending");
      assert.notEqual(await rows.first().getAttribute("data-row"),top,field + " did not reorder the table");
    }
    const select = page.locator("select#model");
    const open = page.locator("#openSource");
    for (const key of ["claude","gpt","gemini","unknown","known"]) {
      await select.selectOption(key);
      await inventory(key);
    }
    await act(open);
    await inventory("known",true);
    await select.selectOption("");
    await inventory("",true);
    await act(open);
    await inventory();
    await act(page.locator("#grid"));
    await page.locator("#results .tile").first().waitFor();
    await layout("Gallery");
    await inventory();
    await act(page.locator("#list"));
    await page.locator("#results table").waitFor();
    await page.locator("#q").fill("Swingverse");
    await page.waitForFunction(() => document.querySelectorAll("#results [data-row]").length === 1);
    const result = rows.first();
    assert.equal((await result.locator(".worldLink").innerText()).trim(),"Swingverse");
    await act(result.locator(".creator"));
    await page.locator("#dialog[open]").waitFor();
    assert.match(await page.locator("#dialog").innerText(),/Swingverse/);
    assert.equal(context.pages().length,1);
    await layout("Details");
    await page.goto(root + "/#play", { waitUntil:"domcontentloaded" });
    const previous = page.locator("#livePrev");
    await previous.waitFor();
    const current = page.locator("#liveTitle");
    const opening = await current.textContent();
    assert(opening, "missing random opening world");
    assert.equal(await page.title(), "Tab Tourist");
    await act(page.locator("#liveNext"));
    assert.notEqual(await current.textContent(), opening);
    assert.equal(page.url(), root + "/");
    assert.equal(await page.title(), "Tab Tourist", "random trips should keep a stable tab title");
    await act(previous);
    assert.equal(await current.textContent(), opening);
    assert.equal(await page.title(), "Tab Tourist");
    assert.equal(await previous.getAttribute("aria-keyshortcuts"),"Shift+Tab");
    assert.match(await previous.getAttribute("title"), /Shift\+Tab/);
    assert.equal(await previous.locator("kbd").count(),0,"Back should be a single icon");
    const keycap = page.locator("#liveNext kbd");
    if (mobile) {
      assert(await keycap.isHidden());
    } else {
      await keycap.waitFor();
      assert.equal(await keycap.innerText(),"Tab");
      const box = await keycap.boundingBox();
      assert(box && box.x >= 0 && box.x + box.width <= viewport.width);
    }
    await layout("Player");
    // A plain static server redirects directory links to a trailing slash.
    // The first selection should canonicalize it before gameplay is ready.
    for (const [slug, tab, full = tab] of [
      ["night-patrol", "Night Patrol"],
      ["roadster-thrust", "Roadster Thrust"],
      ["nefu-campus", "NEFU Campus", "NEFU Campus Explorer"],
      ["cargo-crane", "Cargo Crane", "Cargo Ship Crane Operator"],
      ["under-the-street", "Under the Street"],
    ]) {
      await page.goto(root + "/" + slug + "/", { waitUntil:"domcontentloaded" });
      await page.waitForURL(root + "/" + slug);
      assert.equal(await page.title(), tab, "unexpected tab for " + slug);
      assert.equal(await current.textContent(), full, "shortened in-game title for " + slug);
      assert.equal(await page.locator("link[rel=canonical]").getAttribute("href"), "https://tabtourist.com/" + slug);
    }
    const { latest: day } = require("../scripts/capture.cjs").parseCatalog(
      require("node:fs").readFileSync(require.resolve("../data/catalog.js"),"utf8"));
    const hosted = require("../src/hosted-list.js");
    const { validity } = require("../src/hosted.js");
    const clock = Math.max(...hosted.map(a => validity(a).checked));
    const approved = new Set(hosted.filter(a => validity(a).expires > clock).map(a => a.id));
    // New includes the in-player supplements as well as the detailed catalog.
    const directory=worlds.slice();
    require("../src/hosted.js").extend(directory,clock);
    const picks = require("../src/tour-picks.js");
    const tour = new Set(mobile ? picks.touch : picks.desktop);
    const latest=directory.filter(w=>w.added===day && tour.has(w.id));
    await page.clock.setFixedTime(new Date(clock));
    await page.goto(root + "/#new", { waitUntil:"domcontentloaded" });
    await page.locator('#directory [data-scope="new"][aria-pressed="true"]').waitFor();
    const results = page.locator("#results [data-world]");
    const catalogIds = items => items.map(w => w.id).sort();
    const displayed = () => results.evaluateAll(els => els.map(e => e.dataset.world).sort());
    assert.deepEqual(await displayed(), catalogIds(latest));
    const links = await results.evaluateAll(nodes => nodes.map(el =>
      [el.dataset.world,el.tagName,el.getAttribute("href"),el.getAttribute("rel"),el.getAttribute("target")]));
    const byId = new Map(latest.map(w => [w.id,w]));
    for (const [id,tag,href,rel,target] of links) {
      if (approved.has(id)) assert.equal(tag,"BUTTON");
      else assert.deepEqual([tag,href,rel,target],["A",byId.get(id).url,"noopener noreferrer","_blank"]);
    }
    assert.equal(await page.locator("#results details:not([open])").count(),0);
    assert(await page.locator("#directory").evaluate(el=>el.scrollWidth<=el.clientWidth));
    await act(page.locator('[data-scope="live"]'));
    assert.deepEqual(await displayed(),catalogIds(latest.filter(w => approved.has(w.id))));
    await act(page.locator('[data-scope="touch"]'));
    const { touch } = require("../src/device-passes.js");
    assert.deepEqual(await displayed(),catalogIds(latest.filter(w => approved.has(w.id) && Object.hasOwn(touch,w.id))));
    await act(page.locator('[data-scope="new"]'));
    assert(!page.url().endsWith("#new"));
    assert(await results.count() > 0);

    // A shared original opens its exact listing without starting an unrelated game.
    // Intercept the external page so this regression has no live dependency.
    await context.route("https://patch.gg/**",route=>route.fulfill({contentType:"text/html",body:"Creator site"}));
    await page.goto("about:blank");
    await page.goto(root + "/#world=a3e543f8f832", {waitUntil:"domcontentloaded"});
    const original=page.locator('#results a[data-world="a3e543f8f832"]');
    await original.waitFor();
    assert.equal(await original.getAttribute("href"),"https://patch.gg/play/blendi/manhattan");
    assert.equal(await page.locator("#screen iframe,#hostedScreen iframe").count(),0);
    const onward=page.locator("#continueTour");
    assert(await onward.isVisible());
    assert(await page.locator("#close").isHidden());
    assert.equal((await page.locator("#tourView").innerText()).trim(),"Tab Tour");
    await layout("Player");
    const [popup]=await Promise.all([page.waitForEvent("popup"),act(original)]);
    await popup.waitForLoadState();
    assert.equal(popup.url(),"https://patch.gg/play/blendi/manhattan");
    assert(await popup.evaluate(()=>window.opener===null));
    await popup.close();
    await page.bringToFront();
    if(mobile)await act(onward);
    else await page.keyboard.press("Tab");
    await page.locator("#directory").waitFor({state:"hidden"});
    await page.locator("#player[data-world]").waitFor();
    assert(!page.url().includes("a3e543f8f832"));
    const selectedWorld=await page.locator("#player").getAttribute("data-world");
    assert(require("../src/device-passes.js")[mobile?"touch":"desktop"][selectedWorld]);

    // A link selected during play preserves the existing tour and the Resume action.
    await page.goto(root + "/#world=a3e543f8f832");
    await original.waitFor();
    assert.equal((await page.locator("#tourView").innerText()).trim(),"Resume tour");
    await act(page.locator("#tourView"));
    assert.equal(await page.locator("#player").getAttribute("data-world"),selectedWorld);
    assert(await page.locator("#directory").isHidden());
    assert.deepEqual(errors,[]);
    console.log(mobile ? "Touch" : "Desktop", "catalog and player header passed");
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch();
  try {
    const mode = process.argv[2];
    for (const mobile of mode === "desktop" ? [false] : mode === "touch" ? [true] : [false,true])
      await check(browser,mobile);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
