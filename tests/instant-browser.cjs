"use strict";

// Run against the local release bundle with the real pinned worlds. The
// browser emulates hardware eligibility, not GPU speed. Timings are diagnostic.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { lineup } = require("../src/player.js");
const root = "http://127.0.0.1:8023/";
const worlds = lineup.filter(g => !g.disabled);
const controls = {
  madrid: "#btnWing",
  oakland: "#hud",
  harbin: "#hud",
  "san-francisco": 'canvas[aria-label="Excavator operator view"]',
  "hong-kong": "#waveN",
};
const timeout = 145000;

async function exercise(page, credit) {
  const game = page.frameLocator("#screen iframe");
  const control = game.locator(controls[credit]);
  await control.waitFor();
  switch (credit) {
    case "madrid":
      await control.click();
      await game.locator('#btnWing[aria-pressed="true"]').waitFor();
      break;
    case "oakland":
      await game.getByRole("button", {name:"C Planning"}).click();
      await game.getByRole("button", {name:"C Cab view"}).waitFor();
      break;
    case "harbin":
      await game.getByLabel("东林漫游游戏画面").click();
      await page.keyboard.press("t");
      await game.getByText("17:35", {exact:true}).waitFor();
      break;
    case "san-francisco":
      await game.getByRole("button", {name:"Change camera"}).click();
      const badge=game.locator("#pilot-badge strong");
      const current=await badge.textContent();
      assert.match(current,/^(Pro|Junior)$/);
      await game.locator('#shortcuts button[data-action="pilot"]').click();
      await badge.filter({hasText:current==="Pro"?/^Junior$/:/^Pro$/}).waitFor();
      break;
    case "hong-kong":
      await page.keyboard.press("n");
      await game.locator("#nvg.on").waitFor({state:"attached"});
      break;
  }
}

async function check(browser, budget) {
  const context = await browser.newContext({
    viewport: {width:960, height:600}, serviceWorkers:"block", acceptDownloads:false,
  });
  const large = budget === 8;
  await context.addInitScript(value => {
    if (self !== top) return;
    Object.defineProperties(navigator, {
      hardwareConcurrency: {get: () => value},
      deviceMemory: {get: () => value},
      connection: {get: () => ({saveData:false, effectiveType:"4g"})},
    });
    const sample = window.tourTest = {peak:0, stoleFocus:false, swaps:[]};
    new MutationObserver(records => {
      sample.peak = Math.max(sample.peak, document.querySelectorAll("iframe").length);
      // Sample the first committed state before the next paint. A later
      // ready message must not hide a stale frame or a transition delay.
      for (const {attributeName, target} of records) {
        if (attributeName !== "id" || target.id !== "retiring") continue;
        const loading = getComputedStyle(document.getElementById("loading"));
        sample.swaps.push({
          outgoing:getComputedStyle(target).opacity,
          incoming:getComputedStyle(document.getElementById("screen")).opacity,
          cover:loading.backgroundColor,
          animation:loading.animationName,
        });
      }
    }).observe(document, {childList:true, subtree:true, attributeFilter:["id"]});
    window.addEventListener("blur", () => {
      if (document.activeElement?.closest("#standby")) sample.stoleFocus = true;
    });
  }, budget);
  // Isolate the pin performance benchmark. The separate random-tour gate
  // uses the complete release list, real shuffling and both focus directions.
  const policy=Object.fromEntries(worlds.map(g=>[g.id,"pin"]));
  await context.route(/\/src\/[0-9a-f]{32}\/roster\.js$/,route=>route.fulfill({
    contentType:"text/javascript",body:"const HostedList="+"[]"+", TourPicks="+
      JSON.stringify({desktop:Object.keys(policy),touch:Object.keys(policy),arcade:[]})+", DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"
  }));
  await context.route("**/src/tour-picks.js",route=>route.fulfill({
    contentType:"text/javascript",body:"const TourPicks="+JSON.stringify({desktop:Object.keys(policy),touch:Object.keys(policy),arcade:[]})+";"
  }));
  await context.route("**/src/device-passes.js",route=>route.fulfill({
    contentType:"text/javascript",body:"const DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"
  }));
  await context.route("**/src/hosted-list.js",route=>route.fulfill({
    contentType:"text/javascript",body:"const HostedList=[];"
  }));
  await context.addInitScript(()=>{if(self===top)Math.random=()=>0;});
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const passport = () => page.evaluate(() => JSON.parse(localStorage.getItem("tabtourist.passport.v1") || "[]"));
  const lap = () => page.evaluate(() => JSON.parse(localStorage.getItem("tab-tourist.shuffle.v1.desktop")));
  let phase = "navigation";
  try {
    assert(worlds.length >= 3, "Need two consecutive switches to verify staging");
    // Include the wraparound. The opener must work both cold and as a
    // prepared destination.
    const stops = large ? [...worlds, worlds[0]] : worlds.slice(0, 1);
    let keyAt = performance.now(), wall = Date.now();
    await page.goto(root + "#world=" + stops[0].id, {waitUntil:"domcontentloaded"});
    const screen = page.locator("#screen iframe");
    const report = [], observed = [];
    page.on("pageerror",e=>console.log("Browser error",e.name,e.message.slice(0,100)));
    page.on("console",msg=>{
      if (msg.type()==="error")console.log("Render error",msg.text().slice(0,115));
    });
    for (const [i, world] of stops.entries()) {
      let staged, doc;
      if (i) {
        phase = "priming " + world.credit;
        const standby = page.locator("#standby[data-primed] iframe");
        await standby.waitFor({state:"attached", timeout});
        staged = await standby.elementHandle();
        const child = await staged.contentFrame();
        assert(child, "primed frame has no window");
        doc = await child.evaluateHandle(() => document);
        assert(await staged.evaluate(el => el.parentElement.inert &&
          el.parentElement.getAttribute("aria-hidden") === "true"),
        "a background game entered the keyboard or accessibility tree");
        // Queue a harmless callback in the paused renderer. It must survive
        // promotion but cannot run in the background.
        await child.evaluate(() => {
          window.tourTestFrames = 0;
          requestAnimationFrame(() => window.tourTestFrames++);
        });
        assert.equal(await page.locator("iframe").count(), 2);
        assert(await screen.evaluate(el => document.activeElement === el), "standby stole game focus");
        assert.equal(await child.evaluate(() => document.hasFocus()), false);
        assert.equal(await page.locator("#player").getAttribute("data-world"), stops[i-1].id, "standby replaced the active world");
        assert.equal(await child.evaluate(() => window.tourTestFrames), 0);
        phase = "Tab to " + world.credit;
        keyAt = performance.now();
        wall = Date.now();
        await page.keyboard.press("Tab");
      }
      // Wait for the new world's own mark, never the preceding visible frame.
      await page.waitForFunction(id => !document.querySelector("#retry").hidden ||
        (document.querySelector("#loading").hidden &&
         performance.getEntriesByName("world-ready").at(-1)?.detail?.id === id),
      world.id, {timeout, polling:"raf"});
      assert(await page.locator("#retry").isHidden(), "game failed to start");
      const observedMs = Math.round(performance.now() - keyAt);
      const result = await page.evaluate(() => {
        const mark = performance.getEntriesByName("world-ready").at(-1);
        return {browserMs: mark.duration, readyWall:performance.timeOrigin + mark.startTime + mark.duration, ...mark.detail};
      });
      // Same host clock. Keep protocol round trips visible alongside the
      // game mark, including the pre-dispatch delay in both measurements.
      const dispatchToMark = Math.round(result.readyWall - wall);
      delete result.readyWall;
      result.dispatchToMark = dispatchToMark;
      result.beforePlayer = Math.round(dispatchToMark - result.total);
      result.afterPlayer = observedMs - dispatchToMark;
      assert.equal(result.id, world.id);
      console.log("Arrival",world.credit,Math.round(result.handoff),Math.round(result.download),Math.round(result.graphics));
      assert.equal(result.path, i ? "primed" : "cold");
      assert(Number.isFinite(result.download) && result.download >= 0);
      assert(Number.isFinite(result.graphics) && result.graphics >= 0);
      assert.equal(await screen.count(), 1);
      if (staged) {
        assert(await staged.evaluate(el => el === document.querySelector("#screen iframe")),
          "Tab rebuilt the prepared iframe");
        assert(await doc.evaluate(old => old === document), "Tab reloaded the prepared document");
        assert.equal(await doc.evaluate(() => window.tourTestFrames), 1, "staged rAF failed to resume");
        await doc.dispose();
        await staged.dispose();
      }
      assert.deepEqual(await passport(), [], "playback wrote a retired passport stamp");
      const seen = stops.slice(i===worlds.length ? i : 0, i+1).map(stop=>stop.id);
      assert.deepEqual(await lap(),{seen,last:world.id},"a primed frame consumed a future stop");
      phase = "using controls in " + world.credit;
      if(staged) {
        // Readback happens after the switch timer stops. Give software
        // WebGL the same capture window as the device audit. Keep the
        // nonblank assertion, interaction checks and timing budget intact.
        const colors=await require("./matrix-browser.cjs").colors(page,24000);
        console.log("Promoted scene",world.credit,colors);
        assert(colors>4,"empty promoted scene");
      }
      await exercise(page, world.credit);
      report.push(result.browserMs);
      if(i) observed.push(observedMs);
      console.log("World", world.credit, budget + "GB", JSON.stringify({...result, observedMs,
        peakFrames: await page.evaluate(() => tourTest.peak), control: controls[world.credit]}));
    }
    if (large) {
      phase = "directory resume";
      const last = stops.at(-1);
      assert.equal(await page.evaluate(() => !!document.pointerLockElement), false,
        "arriving by keyboard captured the mouse");
      await page.locator("#leave").click();
      await page.locator("#planet canvas").waitFor();
      await page.locator("#listView").click();
      await page.locator("#directory").waitFor({state:"visible",timeout:10000});
      const entries = await page.locator("#results [data-world]").count();
      const indexed = Number((await page.locator("#worldTotal").textContent()).replaceAll(",",""));
      assert.equal(entries,indexed,"the full directory must remain visible in the pin benchmark");
      const available = await page.locator("#results button[data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
      assert.deepEqual(available.sort(),Object.keys(policy).sort(),"only the benchmark pins may launch in-page");
      const current = page.locator('#results [aria-current="true"]');
      await current.waitFor();
      assert.equal(await current.getAttribute("data-world"), last.id);
      assert.equal(await current.locator(".resumeLabel").innerText(), "Resume");
      const activeFrame = await screen.elementHandle();
      await current.click();
      await screen.waitFor();
      assert(await activeFrame.evaluate(el => el === document.querySelector("#screen iframe")),
        "resuming from the list replaced the active game");
      assert.deepEqual(await lap(),{seen:[last.id],last:last.id},"Resume changed the new lap");
      const warm = report.slice(1).sort((a,b) => a-b);
      observed.sort((a,b)=>a-b);
      const median = values=>(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
      const summary = {n:warm.length, playerMedian:Math.round(median(warm)),
        observedMedian:median(observed),observedUnder200:observed.filter(t=>t<=200).length,
        observedMax:observed.at(-1), observed};
      console.log("PREPARED_BUDGET",JSON.stringify(summary));
      if(summary.observedMedian>200)console.log("::warning::Prepared switch median exceeds 200 ms");
      console.log("Original four switches (ms)", report.slice(1,5).join(", "));
      console.log("SwiftShader warm switches", warm.length, "under 2s", warm.filter(ms => ms < 2000).length,
        "times (ms)", warm.join(", "));
      assert(warm.every(ms=>ms<2000), "a preloaded pinned jump missed the 2s target");
    } else {
      phase = "low memory guard";
      // Also observe the idle window following first play. A byte-only
      // prefetch is allowed, but no speculative game may mount.
      await page.waitForTimeout(3000);
    }
    const sample = await page.evaluate(() => window.tourTest);
    assert.equal(sample.peak, large ? 2 : 1, "unexpected number of simultaneous frames");
    assert(!sample.stoleFocus, "standby stole focus");
    assert.equal(sample.swaps.length, large ? worlds.length : 0);
    for (const swap of sample.swaps) assert.deepEqual(swap, {
      outgoing:"0", incoming:"1", cover:"rgba(0, 0, 0, 0)", animation:"none",
    }, "prepared promotion must show the incoming scene immediately");
    assert.equal(context.pages().length, 1);
    console.log("Hardware profile", budget, "cores and GB", JSON.stringify(sample));
  } catch (error) {
    for(const child of page.frames().slice(1)){
      console.log("Frame",await child.evaluate(()=>({
        focus: document.hasFocus(), mode: document.body?.dataset?.mode, hud:document.querySelector("#hud")?.hidden,
        viewport:[innerWidth,innerHeight], game:window.__game?.screen, camera:typeof window.__game?.camera==="string"?window.__game.camera:undefined,
        state:typeof window.__game?.state==="string"?window.__game.state:undefined,
        touch:document.documentElement.classList.contains("touch"),
        canvas:document.querySelectorAll("canvas").length
      })).catch(()=>"unloaded"));
    }
    console.error("Failed while", phase, await page.evaluate(() => ({
      world: document.getElementById("liveTitle")?.textContent,
      directory: !document.getElementById("directory")?.hidden,
      locked: !!document.pointerLockElement,
      status: document.getElementById("loadText")?.textContent,
      sample:window.tourTest,
    })).catch(() => null));
    throw error;
  } finally {
    await context.close();
  }
}

(async () => {
  // Exercise the shipped shell with isolated creator fixtures before checking real pins.
  for (const suite of ["random-tour-browser", "hosted-browser"]) {
    try {require("node:child_process").execFileSync(process.execPath,
      [require.resolve("./" + suite + ".cjs")], {stdio:"inherit"});}
    catch(error){console.error(error);process.exitCode=1;}
  }
  const browser = await chromium.launch({args:["--use-angle=swiftshader"]});
  try {
    for (const budget of [8,4]) {
      try { await check(browser,budget); }
      catch (error) { console.error(error); process.exitCode=1; }
    }
  } finally { await browser.close(); }
})().catch(error => {console.error(error);process.exitCode=1;});
