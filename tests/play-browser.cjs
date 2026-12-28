"use strict";

// Isolated CI worker only. Real keyboard/touch input exercises the sandbox
// relay. Synthetic events from the host page cannot test game focus.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const madrid = "Roadster Thrust";
const oakland = "Cargo Ship Crane Operator";
const street = "Under the Street";
const tabNames = new Map([[madrid, "Roadster Thrust"], [oakland, "Cargo Crane"], [street, street]]);
const firstId = "578a079f09ec";
const url = "http://127.0.0.1:8023/#world=" + firstId;

async function check(browser, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const context = await browser.newContext({
    viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
  });
  // Deterministically pick the first unseen title for the pin fixtures.
  await context.addInitScript(()=>{if(self===top)Math.random=()=>0;});
  const policy=Object.fromEntries(require("../src/player.js").lineup.filter(g=>!g.disabled).map(g=>[g.id,"pin"]));
  // Madrid is an explicit link outside the automatic tour. Fix just the
  // eligible sequence for this focus/transition test. The council sweep
  // exercises production scores, shelf membership and real opener cycles.
  const {arcade}=require("../src/tour-picks.js");
  const creator=require("../src/hosted-list.js").find(w=>!arcade.includes(w.id));
  policy[creator.id]="creator";
  const picks=["5c0c18eb5431","fadf3be5590b",creator.id];
  await context.route(/\/src\/[0-9a-f]{32}\/roster\.js$/,route=>route.fulfill({
    contentType:"text/javascript",body:"const HostedList="+JSON.stringify(require("../src/hosted-list.js"))+", TourPicks="+
      JSON.stringify({desktop:picks,touch:picks,arcade:arcade})+", DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"
  }));
  await context.route(new URL("/src/tour-picks.js",url).href,route=>route.fulfill({
    contentType:"text/javascript",body:"const TourPicks="+JSON.stringify({desktop:picks,touch:picks,arcade})+";"
  }));
  await context.route(new URL("/src/device-passes.js",url).href,route=>route.fulfill({
    contentType:"text/javascript",body:"const DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  // Keep the native share sheet closed, even when the test host supports it.
  if (mobile) await page.addInitScript(() => {
    if (window !== window.top) return;
    const shares = window.testShares = [];
    Object.defineProperty(navigator, "share", {
      value: async data => { shares.push(structuredClone(data)); },
    });
  });
  const label = mobile ? "Touch" : "Desktop";
  const title = page.locator("#liveTitle");
  const next = page.locator("#liveNext");
  const previous = page.locator("#livePrev");
  const logo = page.locator("#leave");
  async function openList(){
    await act(logo);
    await act(page.locator("#listView"));
  }
  const panel = page.locator("#directory");
  const query = page.locator("#query");
  const screen = page.locator("#screen iframe");
  const game = page.frameLocator("#screen iframe");
  const act = (element) => mobile ? element.tap() : element.click();
  const clock = () => Math.round(performance.now());
  let step = "initial navigation";

  // Small visual evidence for the preview's CI review. Only capture this test
  // page in a fresh context on the isolated runner. No user data or cookies.
  async function proof(name) {
    if (process.env.REVIEW_IMAGES !== "1" || (!mobile && !["directory","search"].includes(name))) return;
    await page.evaluate(async () => {
      await document.fonts.ready;
      const images = document.querySelectorAll('#results img');
      await Promise.all([...images].map(img => img.decode()));
    });
    const img = await page.screenshot({ type: "jpeg", quality: 91, animations: "disabled", timeout: 90000 });
    console.log("::group::" + label + " " + name + " screenshot (JPEG)");
    const data = img.toString("base64");
    for (let i = 0; i < data.length; i += 6000) console.log("proof-" + name + " " + data.slice(i, i+6000));
    console.log("::endgroup::");
  }

  // Hold the third stop, including any prefetch. The rapid-skip check
  // therefore never depends on the latency of either download mirror.
  let release;
  const hold = new Promise((resolve) => { release = resolve; });
  await page.route(/\/snowmaker\/under-the-street[\/@]/, async (route) => {
    await hold;
    // The player normally already cancelled this request on previous().
    await route.abort("aborted").catch(() => {});
  });

  async function selected(name) {
    await title.filter({ hasText: name }).waitFor({ state: "attached" });
    assert.equal(await title.textContent(), name, "incorrect selected world");
    assert.equal(await page.title(), tabNames.get(name), "unexpected tab for " + name);
  }
  async function share(path) {
    if (!mobile) return;
    step = "share " + path;
    await act(page.locator("#share"));
    const calls = await page.evaluate(() => window.testShares.splice(0));
    assert.deepEqual(calls, [{ url: new URL(path, url).href }], "expected just the selected world URL");
  }
  async function withinViewport(locator, description) {
    const r = await locator.boundingBox();
    assert(r && r.width > 0 && r.height > 0 && r.x >= -1 && r.y >= -1 &&
      r.x + r.width <= viewport.width + 1 && r.y + r.height <= viewport.height + 1,
      description + " is missing or outside the viewport");
  }
  async function playing(name, started) {
    step = "start " + name;
    await selected(name);
    // The player has separate download and GPU initialization deadlines.
    await page.waitForFunction(() => document.querySelector("#loading").hidden ||
      !document.querySelector("#retry").hidden, null, { timeout: 130000 });
    assert(await page.locator("#retry").isHidden(), name + " displayed Retry");
    assert.equal(await screen.count(), 1, name + " must have exactly one frame");
    assert.equal(await screen.getAttribute("title"), name, "stale game won the load race");
    assert.equal(context.pages().length, 1, "travel opened another tab");
    const control = name === madrid ? (mobile ? "#tFlip" : "#btnWing") : (mobile ? "#touchAct" : "#hud");
    await game.locator(control).waitFor();
    for (const [el, what] of [[logo, "logo"], [next, "next"], [previous, "previous"]])
      await withinViewport(el, what);
    console.log(label, name, clock() - started + "ms");
  }
  async function closePanel(frame) {
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "hidden" });
    assert(await frame.evaluate((el) => el === document.querySelector("#screen iframe")),
      "closing the directory restarted the game");
    assert.equal(await screen.count(), 1, "closing the directory duplicated a world");
    await selected(madrid);
  }

  try {
    let started = clock();
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.locator("#player[open]").waitFor();
    await playing(madrid, started);
    await share("/roadster-thrust");

    step = "directory, autocomplete and passport";
    const original = await screen.elementHandle();
    await openList();
    await panel.waitFor();
    await withinViewport(query, "directory search");
    await withinViewport(page.locator("#tourView"),"return to game");
    assert(await screen.isHidden(),"game should have its own view");
    assert(await next.isHidden(),"travel controls should leave with the game");
    const inspectCollection=arcade=>{
      const entries=Array.from(document.querySelectorAll('#results [data-world]'));
      const images=Array.from(document.querySelectorAll('#results img'));
      const current=HostedList.filter(a=>{
        const {checked,expires}=HostedPlayer.validity(a);
        return Date.now()>=checked && Date.now()<expires;
      });
      const inSection=w=>Travel.isArcade(w.id)===arcade;
      const hosted=new Set(current.filter(a=>inSection(a) && !HostedPlayer.unavailable(a.hostedUrl)).map(a=>a.id));
      const inventory=[...catalog.worlds,...current.filter(a=>a.supplement).map(a=>a.supplement)].filter(inSection);
      const byId=new Map(inventory.map(w=>[w.id,w]));
      const mismatched=entries.filter(node=>{
        const w=byId.get(node.dataset.world);
        const path=TourArt.path(w,catalog.featured);
        const image=node.querySelector("img");
        if(!path)return image || !node.closest(".links");
        return !image || (!image.hasAttribute("data-session") && image.getAttribute("src")!=="/"+path);
      }).map(n=>n.dataset.world);
      const expected=inventory.filter(w=>TourArt.path(w,catalog.featured)).length;
      return {
        mismatched,count:entries.length, unique:new Set(entries.map(n=>n.dataset.world)).size,
        expected:inventory.length,
        hostedIds:[...hosted].sort(),
        hostedPhotos:inventory.filter(w=>hosted.has(w.id) && TourArt.path(w,catalog.featured)).length,
        photos:images.length, required:expected,
        empty:images.filter(i=>!i.complete||i.naturalWidth<200).length,
        placeholders:document.querySelectorAll(".placeholder, .thumb:empty, #shade").length,
        fits:document.getElementById("scroll").scrollWidth<=innerWidth
      };
    };
    async function auditCollection(arcade) {
      await page.waitForFunction(()=>!document.querySelector(".gallery .tile:not(.card)"));
      return page.evaluate(inspectCollection,arcade);
    }
    const audit=await auditCollection(false);
    await withinViewport(page.locator("#arcadeTab"),"Arcade tab");
    await act(page.locator("#arcadeTab"));
    const arcadeAudit=await auditCollection(true);
    assert(arcadeAudit.count>0);
    assert(await page.locator("#randomOriginal").isHidden());
    await act(page.locator("#worldsTab"));
    for(const pane of [audit,arcadeAudit]){
      assert.deepEqual(pane.mismatched,[]);
      assert.equal(pane.count,pane.expected);
      assert.equal(pane.unique,pane.expected);
      assert.equal(pane.photos,pane.required);
      assert(pane.fits && !pane.empty && !pane.placeholders);
    }
    console.log(label,"verified",audit.photos,"decoded covers across",audit.count,"results");
    await proof("directory");
    await act(page.locator('#results [aria-current="true"]'));
    assert(await original.evaluate(el=>el===document.querySelector("#screen iframe")),"active tile reloaded Madrid");
    await openList();
    await act(query);
    await query.fill("san f");
    assert(await page.locator("#results .card img").count()>=14);
    assert(await page.locator("#results [data-world]").count()>=14);
    await proof("search");
    await page.keyboard.press("Tab");
    assert.equal(await query.inputValue(), "San Francisco", "Tab did not accept autocomplete");
    assert(await panel.isVisible(), "search Tab closed the directory");
    await selected(madrid);
    await act(page.locator("#tourView"));
    await panel.waitFor({state:"hidden"});
    assert(await screen.isVisible());
    await openList();
    assert.equal(await query.inputValue(),"San Francisco");
    await query.fill("");
    await closePanel(original);
    await openList();
    await panel.waitFor();
    await act(page.locator("#passportTab"));
    await page.locator('#results [data-world="' + firstId + '"]').waitFor();
    await closePanel(original);
    console.log(label, "autocomplete and passport preserved Madrid");

    step = "focus Madrid, then go to Oakland";
    if (mobile) {
      await act(game.locator("#tFlip"));
    } else {
      await act(game.locator("#btnWing"));
      await game.locator('#btnWing[aria-pressed="true"]').waitFor();
      assert(await screen.evaluate((el) => document.activeElement === el), "Madrid lost game focus");
      await page.keyboard.press("Escape");
      await panel.waitFor();
      await closePanel(original);
      await game.locator('#btnWing[aria-pressed="true"]').waitFor();
      assert(await screen.evaluate((el) => document.activeElement === el), "Escape did not restore focus");
    }
    started = clock();
    if (mobile) await act(next);
    else await page.keyboard.press("Tab");
    await playing(oakland, started);
    assert.equal(new URL(page.url()).pathname, "/cargo-crane");
    await share("/cargo-crane");

    step = "return to Madrid from the focused crane";
    if (mobile) {
      await act(game.locator("#touchAct"));
    } else {
      await act(game.getByRole("button", { name: "C Planning" }));
      await game.getByRole("button", { name: "C Cab view" }).waitFor();
      assert(await screen.evaluate((el) => document.activeElement === el), "Oakland lost game focus");
    }
    started = clock();
    if (mobile) await act(previous);
    else await page.keyboard.press("Shift+Tab");
    await playing(madrid, started);
    assert.equal(new URL(page.url()).pathname, "/roadster-thrust");
    await share("/roadster-thrust");

    step = "rapid skips through a pending download";
    started = clock();
    // Back did not reset the shuffle. The next featured pin is Under the Street.
    await act(next);
    await selected(street);
    assert.equal(await screen.count(), 0, "previous frame survived a pending switch");
    await act(previous);
    await selected(madrid);
    release();
    await playing(madrid, started);
    await openList();
    await query.fill(oakland);
    await act(page.locator('#results button[data-world="5c0c18eb5431"]'));
    await playing(oakland,clock());
    await openList();
    await query.fill("");
    await act(page.locator("#tourView"));

    console.log(label, "rapid skips retained a single Oakland frame");
    await openList();
    await act(page.locator("#tune"));
    await act(page.locator('[data-scope="live"]'));
    await page.locator('#results [data-world]').first().waitFor();
    assert.equal(await page.locator('#results [data-world]').count(), 5 + audit.hostedIds.length);
    assert.equal(await page.locator('#results .card img').count(), 5 + audit.hostedPhotos);
    const creators=page.locator('#results button[data-world]:has(.route.creator)');
    assert.deepEqual(await creators.evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort()),audit.hostedIds);
    assert.equal(await page.locator("#hostedScreen iframe").count(),0);
    await proof("filters");
    await act(page.locator('#passportTab'));
    assert.equal(await page.locator('#results [data-world]').count(), 2);
    await proof("passport");
    step = "broken artwork recovery";
    const failure = await browser.newPage({viewport, isMobile:mobile, hasTouch:mobile,serviceWorkers:"block"});
    try {
      await failure.route("**/*",route=>{
        const uri = new URL(route.request().url());
        if(uri.origin!==new URL(url).origin)return route.abort();
        if(uri.pathname.endsWith(firstId+".webp"))return route.fulfill({status:404,body:""});
        return route.continue();
      });
      await failure.goto(url);
      await act(failure.locator("#leave"));
      await act(failure.locator("#listView"));
      const recovered=failure.locator('.gallery .noCover[data-world="'+firstId+'"]');
      await recovered.waitFor();
      assert.equal(await recovered.locator("img, .thumb, .placeholder").count(),0);
      assert.equal(await failure.locator('#results [data-world]').count(),audit.count);
      assert.equal(await recovered.locator("strong").textContent(),madrid);
      assert(await recovered.isEnabled());
      console.log(label,"recovered a missing cover without dropping the world");
      await failure.goto("about:blank");
      const base=new URL(url).origin;
      await failure.goto(base+"/#q=Boris+Bikes",{waitUntil:"commit"});
      await failure.waitForURL(base+"/catalog.html#q=Boris+Bikes");
      await failure.locator("#results .worldLink").filter({hasText:/^Boris Bikes$/}).first().waitFor();
      assert.equal(await failure.locator("iframe").count(),0);
      await failure.goto(base+"/play/#world="+firstId,{waitUntil:"commit"});
      await failure.waitForURL(url);
      await failure.locator("#liveTitle").filter({hasText:madrid}).waitFor({state:"attached"});
      assert.equal(await failure.title(), "Roadster Thrust");
      console.log(label,"catalog queries and direct play URLs preserved");
    } finally { await failure.close(); }
  } catch (error) {
    const status = await page.evaluate(() => ["liveTitle", "loadText"].map((id) =>
      document.getElementById(id)?.textContent ?? "missing").join(" | ")).catch(() => "page unavailable");
    console.error(label, step, status);
    throw error;
  } finally {
    release();
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader"] });
  try {
    const mode = process.argv[2];
    for (const mobile of mode === "desktop" ? [false] : mode === "touch" ? [true] : [true, false]) {
      try {
        await check(browser, mobile);
      } catch (error) {
        console.error(error);
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})();
