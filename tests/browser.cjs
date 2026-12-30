"use strict";

// Use an isolated browser on a checkout or the fixed public site. No sign-in.
// Use the real game inputs. Dispatching a synthetic event in the parent would
// miss the most important regression, losing Tab after clicking the canvas.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { chromium } = require("playwright");
const { tourTarget, productionRequest, tourPlan, recoveryState, rotation } = require("./tour-target.cjs");
// Production checks only pull tests/ and src/. Keep expectations independent of the player.
const tabTitle = stop => stop.shortTitle ?? stop.name;
const { sample, publish } = require("./monitor.cjs");
const { base, production } = tourTarget(require.main === module ? process.argv[3] : undefined);
const promoting = production && process.env.VERIFY_DEPLOYED_PLAYER === "true";

class DeploymentMismatch extends Error {}
class Blocked extends Error {}
class LaunchFailure extends Error {}

async function play(browser, mobile, results, probe = null) {
  const comparison = results.comparison;
  if (comparison) {
    assert(!production && !probe && process.env.MIRROR_ONLY === "1");
    comparison.wallMs ??= [];
  }
  // Optional local checks use the reviewed single-tap probes for the two
  // touch controls where the normal tour only checks tap delivery.
  const verifyTouch = comparison && mobile && process.env.VERIFY_SWITCH_TOUCH === "1";
  const viewport = mobile ? { width: 390, height: 844 } : { width: 960, height: 600 };
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  // This incident check covers only pinned builds. Select the first
  // eligible unvisited pin in this test context, never a creator origin.
  // Real entropy and creator boundaries are tested in random-tour-browser.
  await context.addInitScript(()=>{ if(self===top)Math.random=()=>0; });
  let collectorRequested = false;
  let isolatedHealth;
  // Routing disables the HTTP cache. Check a fresh player response on both
  // pages, including when the local server would otherwise return a 304.
  await context.route("**/*", (route) => {
    const req = route.request();
    const url = new URL(req.url());
    // The health monitor must exercise every pin, even one quarantined
    // from shuffle. The separate release lap uses the real device policy.
    if (url.origin===new URL(base).origin && /^\/src\/[0-9a-f]{32}\/roster\.js$/.test(url.pathname)) {
      const ids=require("../src/player.js").lineup.filter(p=>!p.disabled).map(p=>p.id);
      const policy=Object.fromEntries(ids.map(id=>[id,"pin"]));
      return route.fulfill({contentType:"text/javascript",body:"const HostedList=[], TourPicks="+
        JSON.stringify({desktop:ids,touch:ids,arcade:[]})+", DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"});
    }
    if (url.origin===new URL(base).origin && url.pathname==="/src/tour-picks.js") {
      const ids=require("../src/player.js").lineup.filter(p=>!p.disabled).map(p=>p.id);
      return route.fulfill({contentType:"text/javascript",body:"const TourPicks="+JSON.stringify({desktop:ids,touch:ids,arcade:[]})+";"});
    }
    if (url.origin===new URL(base).origin && url.pathname==="/src/device-passes.js") {
      const policy=Object.fromEntries(require("../src/player.js").lineup.filter(p=>!p.disabled).map(p=>[p.id,"pin"]));
      return route.fulfill({contentType:"text/javascript",body:"const DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";"});
    }
    // Isolate the five pinned builds just as in the transition benchmark.
    // A zero draw in the full deck can now select a creator before NEFU.
    if (url.href === base + "src/hosted-list.js" && req.method()==="GET")
      return route.fulfill({contentType:"text/javascript",body:"const HostedList=[];"});
    if (!production) {
      if (process.env.MIRROR_ONLY === "1" && url.origin !== new URL(base).origin) return route.abort();
      // Only the isolated comparison substitutes the previous pin player.
      // Hold the controller, game bytes and stop order constant in both arms.
      if (comparison?.player && url.pathname === "/src/player.js")
        return route.fulfill({contentType:"text/javascript",body:comparison.player});
      return route.continue();
    }
    if (/^\/_vercel\/(?:insights|speed-insights)\//.test(url.pathname)) collectorRequested = true;
    if (!productionRequest(req.url(), req.method())) return route.abort();
    // Override only the selected automatic pause in an isolated recovery
    // session. Requests for game files still use the real public network.
    if (isolatedHealth && url.href === base + "api/world-health") return route.fulfill({ json: isolatedHealth });
    return route.continue();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);
  let stage = "opening the map";
  let playerScript, legacy = false;
  page.on("response", (response) => {
    if (response.url() === base + "src/player.js") playerScript = response;
  });
  function checkResponse(response) {
    if (response?.headers()["x-vercel-mitigated"] || [401, 403, 429].includes(response?.status()))
      throw new Blocked("Possible firewall challenge or rate limit");
    assert.equal(response?.status(), 200, "Expected a successful response");
  }
  async function open(fragment = "", disabled = false) {
    const map = fragment === "#map";
    const fallback = !map && disabled && !legacy;
    playerScript = null;
    let response = await page.goto(base + (map ? "catalog.html" : "") + fragment, {
      waitUntil: fallback ? "commit" : "domcontentloaded",
    });
    // Only a manual or scheduled check of a rollback may use the former
    // root catalog. Never accept a missing catalog in a new release.
    if (map && production && !promoting && response?.status() === 404 &&
        !response.headers()["x-vercel-mitigated"]) {
      legacy = true;
      response = await page.goto(base + fragment, { waitUntil: "domcontentloaded" });
    }
    checkResponse(response);
    const expectedPage = base + (!legacy && (map || fallback) ? "catalog.html" : "");
    if (fallback) await page.waitForURL(expectedPage, { waitUntil: "domcontentloaded" });
    if (production && !legacy) await page.evaluate(async () => { await LiveTour.healthReady; });
    const heading = await page.title();
    if (/security checkpoint|just a moment/i.test(heading)) throw new Blocked("Firewall checkpoint");
    const direct = fragment.startsWith("#world=") && controlsByGame.find(g => fragment === "#world=" + g.id);
    const expected = map || fallback ? "Worlds" : direct ? tabTitle(direct) : "Tab Tourist";
    assert.equal(heading, legacy ? "Tab Tourist" : expected);
    assert.equal(page.url().split("#")[0], expectedPage, "Unexpected redirect");
    assert(await page.evaluate(() => navigator.webdriver), "Expected an automated browser");
    assert(!collectorRequested, "Automated visit attempted to load telemetry");
    checkResponse(playerScript);
    if (production) {
      const expected = readFileSync(require.resolve("../src/player.js"));
      const current = (await playerScript.body()).equals(expected);
      results.current = results.current !== false && current;
      if (promoting && !current)
        throw new DeploymentMismatch("Published player differs from main. Check the production alias or a newer promotion.");
    }
  }
  const game = page.frameLocator("#screen iframe");
  // SwiftShader on shared runners can take several frames to dispatch a tap
  // while tearing down a large scene. Keep the original input timeout for
  // real interactions only. Do not retry taps or change player deadlines.
  const action = async (el) => (mobile ? el.tap({ timeout: 60000 }) : el.click({ timeout: 60000 }));
  const prefix = mobile ? "Touch" : "Desktop";
  const title = page.locator("#liveTitle");
  const count = page.locator("#liveCount");
  const next = page.locator("#liveNext");
  const exit = page.locator("#leave");
  const shuffleKey = "tab-tourist.shuffle.v1." + (mobile ? "touch" : "desktop");
  const lap = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), shuffleKey);
  // A scheduled monitor may also encounter a rolled-back deployment.
  let persistent = false;
  async function checkDirectory(){
    const ids = await page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
    if(!persistent) return assert(ids.length>0);
    const local = await page.locator("#results button[data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
    assert.deepEqual(local.sort(),results.active.slice().sort());
    assert.equal(Number(await page.locator("#randomCount").textContent()),local.length);
    if(!production || promoting){
      assert.equal(ids.length,Number((await page.locator("#worldTotal").textContent()).replaceAll(",","")));
      assert.equal(await page.locator("#results a[data-world]").count(),ids.length-local.length);
    }
  }
  const controlsByGame = [
    {
      id: "578a079f09ec",
      name: "Roadster Thrust",
      control: mobile ? "#tFlip" : "#btnWing",
      async play() {
        if (mobile) {
          await action(game.locator("#tFlip"));
          await game
            .locator("#alt")
            .filter({ hasNotText: /^0\.0$/ })
            .waitFor({ timeout: 6000 });
        } else {
          await action(game.locator("#btnWing"));
          await game.locator('#btnWing[aria-pressed="true"]').waitFor();
          await page.keyboard.press("c");
          await game.locator("#btnCam").filter({ hasNotText: /chase/i }).waitFor();
        }
      },
    },
    {
      id: "5c0c18eb5431",
      name: "Cargo Ship Crane Operator",
      shortTitle: "Cargo Crane",
      control: mobile ? "#touchAct" : "#hud",
      async play() {
        if (mobile) await action(game.locator("#touchAct"));
        else {
          await action(game.getByRole("button", { name: "C Planning" }));
          await game.getByRole("button", { name: "C Cab view" }).waitFor();
        }
      },
    },
    {
      id: "d732d04c8f02",
      name: "NEFU Campus Explorer",
      shortTitle: "NEFU Campus",
      control: "#hud",
      async play() {
        if (mobile) await action(game.getByRole("button", { name: "Jump", exact: true }));
        else {
          await action(game.getByLabel("东林漫游游戏画面"));
          await page.keyboard.press("t");
          await game.getByText("17:35", { exact: true }).waitFor();
        }
      },
    },
    {
      id: "fadf3be5590b",
      name: "Under the Street",
      control: 'canvas[aria-label="Excavator operator view"]',
      async play() {
        if (!mobile) await action(game.getByRole("button", { name: "Change camera" }));
        // The live badge reflects the machine's control mode. Respect either
        // starting preference and require a real change after the tap/click.
        const badge = game.locator("#pilot-badge strong");
        await badge.filter({ hasText: /^(Pro|Junior)$/ }).waitFor({ timeout: 6000 });
        const expected = (await badge.textContent()) === "Pro" ? /^Junior$/ : /^Pro$/;
        await action(game.locator('#shortcuts button[data-action="pilot"]'));
        await badge.filter({ hasText: expected }).waitFor({ timeout: 6000 });
      },
    },
    {
      id: "573e980c10b0",
      name: "Night Patrol",
      control: "#waveN",
      async play() {
        // The overlay class changes synchronously. Its opacity and the
        // animated status tag depend on frames from the software renderer.
        const goggles = game.locator("#nvg.on");
        assert.equal(await goggles.count(), 0);
        if (mobile) await action(game.locator("#tNvg"));
        else await game.locator("#app canvas").press("n", { timeout: 6000 });
        await goggles.waitFor({ state: "attached", timeout: 6000 });
      },
    },
  ];
  async function verify(name, control) {
    stage = "loading " + name;
    await page.getByText(name, { exact: true }).and(title).waitFor({ state: "attached" });
    if (!legacy) assert.equal(await page.title(), probe ? tabTitle(controlsByGame.find(g => g.id === probe.id)) : "Tab Tourist");
    console.log(prefix, "loading", name);
    const retry = page.locator("#retry");
    await Promise.race([
      page.locator("#loading").waitFor({ state: "hidden", timeout: 125000 }),
      retry.waitFor({ state: "visible", timeout: 125000 }),
    ]);
    if (await retry.isVisible()) throw new LaunchFailure("game failed to start");
    assert.equal(await page.locator("#screen iframe").count(), 1);
    assert.equal(await page.locator("#screen iframe").getAttribute("title"), name);
    assert.equal(context.pages().length, 1);
    await game.locator(control).waitFor();
    const screen = await page.locator("#screen iframe").boundingBox();
    assert.equal(screen.width, viewport.width);
    assert(screen.height > viewport.height - 90);
    assert.equal(await game.locator("html").evaluate((el) => el.clientWidth), viewport.width);
    for (const target of [next, exit]) {
      const rect = await target.boundingBox();
      assert(rect && rect.x >= 0 && rect.x + rect.width <= viewport.width);
    }
    stage = "playing " + name;
    console.log(prefix, "playing", name);
  }

  async function observe(stop, entry, started, position, wallStart) {
    let controlsMs, timing, outcome = "probe_failed";
    try {
      await verify(stop.name, stop.control);
      controlsMs = performance.now() - started;
      // Older deployments may not emit the player measurement yet.
      timing = await page.evaluate(measureWall => {
        const mark = performance.getEntriesByName("world-ready", "measure").at(-1);
        if (!mark?.detail) return null;
        const {id, path, total, handoff, download, graphics} = mark.detail;
        const timing = {id, path, total, handoff, download, graphics};
        if (measureWall) timing.readyAt = performance.timeOrigin + mark.startTime + mark.duration;
        return timing;
      }, wallStart != null);
      if (comparison && entry === "next") {
        assert.equal(timing?.id, stop.id, "Missing or stale world-ready measurement");
        const elapsed = Math.round(timing.readyAt - wallStart);
        assert(Number.isFinite(elapsed) && elapsed >= 0, "Invalid input-to-ready time");
        comparison.wallMs.push(elapsed);
      }
      if (position) assert.equal(await count.textContent(), position);
      outcome = "input_failed";
      const pin = verifyTouch && entry === "next" &&
        require("../src/player.js").lineup.find(g => g.id === stop.id);
      if (pin && (pin.credit === "oakland" || pin.credit === "harbin")) {
        const frame = await (await page.locator("#screen iframe").elementHandle()).contentFrame();
        const response = await require("./device-probes.cjs").probe(frame, pin, true, error => { throw error; });
        assert.equal(response, "confirmed", stop.name + " did not respond to touch");
      } else if (entry !== "direct") await stop.play?.();
      if (comparison && entry === "next")
        comparison.exercises.push(Math.round(performance.now() - started));
      outcome = "passed";
    } catch (error) {
      // Only a visible game retry message or failed game input is a world
      // fault. Navigation, selectors, counters and deployment checks are not.
      if (error instanceof LaunchFailure) outcome = "launch_failed";
      throw error;
    } finally {
      results.rows.push(sample(stop, entry, controlsMs, timing, outcome));
    }
  }

  async function browse(resume) {
    const frame = page.locator("#screen iframe");
    const mounted = resume && !legacy ? await frame.elementHandle() : null;
    if (mobile) await action(exit);
    else await page.keyboard.press("Escape");
    if (legacy) {
      await page.locator("#player").waitFor({ state: "hidden" });
      assert.equal(await page.locator("iframe").count(), 0);
      return;
    }
    await page.locator("#directory").waitFor();
    if (mobile && await page.locator("#planet").isVisible()) await action(page.locator("#listView"));
    await page.locator("#query").waitFor();
    assert(await next.isHidden() && await frame.isHidden());
    await checkDirectory();
    if (resume) {
      const resumeControl = production && !promoting && !await page.locator("#tourView").count()
        ? "#close" : "#tourView";
      await action(page.locator(resumeControl));
      await page.locator("#directory").waitFor({ state: "hidden" });
      await frame.waitFor();
      assert.equal(await frame.count(), 1);
      assert(await mounted.evaluate((el) => el === document.querySelector("#screen iframe")),
        "resuming the world replaced its game");
    }
  }

  try {
    if (probe) {
      const stop = controlsByGame.find(candidate => candidate.id === probe.id);
      assert(stop, "Unknown probe target");
      stage = "rechecking " + stop.name;
      const state = await context.request.get(base + "api/world-health", { maxRedirects: 0, timeout: 5000 });
      checkResponse(state);
      const health = await state.json();
      if (probe.entry === "recovery") isolatedHealth = recoveryState(health, stop.id);
      else assert(!health.paused.includes(stop.id));
      const started = performance.now();
      await open("#world=" + stop.id);
      await observe(stop, probe.entry, started);
      assert(!collectorRequested, "Probe attempted to load telemetry");
      return;
    }
    if (!production && !comparison) {
      stage = "checking first-visit globe controls";
      await open();
      const globe = page.locator("#planet canvas");
      const tip = page.locator("#firstStop");
      await globe.waitFor();
      assert(await page.locator("#listView svg").isVisible());
      assert.equal((await page.locator("#tourView").innerText()).trim(), "Tab");
      assert(await tip.isVisible());
      assert.equal((await page.locator("#globeTip").innerText()).replace(/\s+/g, " ").trim(), mobile
        ? "Drag to rotate. Pinch to zoom. Tap a city to play."
        : "Drag to rotate. Scroll to zoom. Click a city to play.");
      for (let visit = 2; visit <= 3; visit++) {
        await page.reload({ waitUntil: "domcontentloaded" });
        await globe.waitFor();
        assert(await tip.isHidden(), "globe tip returned on visit " + visit);
      }
      await globe.press("ArrowRight");
      assert(await page.locator("#pinLabel").isVisible());
      assert.equal(await globe.evaluate(el => getComputedStyle(el).outlineStyle), "none");
    }
    // Test a real pointer on the canvas, then reach a second city without it.
    await open("#map");
    if (comparison) console.log("Runner profile",await page.evaluate(()=>({
      cores:navigator.hardwareConcurrency, memoryGB:navigator.deviceMemory,
      connection:navigator.connection?.effectiveType, finePointer:matchMedia("(pointer: fine)").matches
    })));
    stage = "checking the map";
    const planet = page.locator("#planet");
    await page.waitForFunction(() => {
      const el = document.getElementById("planet");
      return el && el.width >= el.clientWidth && !el.closest("[hidden]");
    });
    const bounds = await planet.boundingBox();
    const container = await page.locator("#worldMap").boundingBox();
    const controls = await page.locator("#mapControls").boundingBox();
    const panel = await page.locator(".mapSide").boundingBox();
    const edge = panel.y >= bounds.y + bounds.height ? container.x + container.width : panel.x;
    assert(bounds.x >= container.x && bounds.x + bounds.width <= edge + 1, "map clipped");
    assert(controls.x + controls.width <= edge + 1, "zoom controls clipped");
    const position = {
      x: (bounds.width * (180 - 122.416)) / 360,
      y: (bounds.height * (84 - 37.778)) / 146,
    };
    const cityCount = async (id) => {
      const total = Number(await page.locator(`[data-place="${id}"] b`).textContent());
      assert(total > 0, "Missing mapped worlds");
      return total;
    };
    const sf = await cityCount("san-francisco");
    const nyc = await cityCount("new-york-city");
    if (mobile) await planet.tap({ position });
    else await planet.click({ position });
    assert.equal(new URL(page.url()).hash, "#map=san-francisco");
    assert.equal(await page.locator(".mapWorld").count(), sf);
    await action(page.locator("#zoomIn"));
    await page.waitForSelector("#planet.zoomed");
    await action(page.locator("#zoomHome"));
    await page.waitForSelector("#planet:not(.zoomed)");
    await action(page.locator("#mapBack"));
    await action(page.locator('[data-place="new-york-city"]'));
    assert.equal(new URL(page.url()).hash, "#map=new-york-city");
    checkResponse(await page.reload({ waitUntil: "domcontentloaded" }));
    assert.equal(await page.locator(".mapWorld").count(), nyc);
    assert.equal(await page.locator("html").evaluate((el) => el.scrollWidth), viewport.width);
    await action(page.locator("#closeMap"));
    assert.equal(new URL(page.url()).hash, "");
    console.log(prefix, "map selection, zoom, reset and city link passed");
    // Read the deployed inventory before going to the root, since the root
    // can send users straight back to the catalog during a full pause.
    const { roster, paused, manual } = await page.evaluate(async () => {
      await LiveTour.healthReady;
      return {
        roster: LiveTour.lineup.map(({ id, disabled }) => ({ id, disabled })),
        paused: LiveTour.paused?.() ?? [],
        manual: LiveTour.manual?.() ?? [],
      };
    });
    const { reviewed, stops, excluded, recovery } = tourPlan(roster, controlsByGame, paused, manual);
    results.paused = excluded;
    results.recovery = recovery;
    results.active = stops.map(stop => stop.id);
    const total = reviewed.length;
    const start = page.locator("#next");
    if (!stops.length) {
      assert(await start.isDisabled() || !(await start.isVisible()));
      for (const fragment of ["", "#play"]) {
        await page.goto("about:blank");
        await open(fragment, true);
        await page.locator("#results .worldLink").first().waitFor();
        assert.equal(new URL(page.url()).hash, "");
        assert.equal(await page.locator("#player").isVisible(), false);
        assert.equal(await page.locator("iframe").count(), 0);
      }
      assert(!collectorRequested, "Automated visit attempted to load telemetry");
      console.warn("::warning::All games are paused. Verified catalog fallback only.");
      return;
    }
    if (!production && !comparison) {
      stage = "checking a creator-only shared link";
      await page.goto(base + "#world=13fe8cd55dbd", { waitUntil:"domcontentloaded" });
      const garua = page.locator('#results a[data-world="13fe8cd55dbd"]');
      await garua.waitFor({state:"visible"});
      assert.equal(await garua.locator("strong").innerText(), "GARÚA");
      assert.equal(await garua.getAttribute("href"), "https://garua-lima.pages.dev/");
      assert.equal(await garua.getAttribute("target"), "_blank");
      assert.match(await garua.getAttribute("rel"), /noopener/);
      assert.equal(await page.locator('iframe[src*="garua-lima"]').count(), 0);
      console.log(prefix, "GARÚA offers a new tab and keeps the tour open");
    }
    stage = "starting the tour";
    await page.goto("about:blank");
    if (!production && !comparison) {
      // Seed only this local page, independent of the published snapshot's age.
      const fixture = Object.fromEntries(stops.map(({id},i)=>[id,{
        at:Date.now()-60000, total:10000-i, day:i===0?0:i===1?42:null
      }]));
      await page.route("**/data/x-views.json", r=>r.fulfill({json:fixture}), {times:1});
      await page.route("**/data/trending.json", r=>r.fulfill({json:{at:Date.now()-1000,counts:{[stops[0].id]:17}}}), {times:1});
    }
    let started = performance.now();
    await open(legacy ? "" : "#directory");
    if (!legacy && await page.locator("#directory").isVisible()) {
      await page.locator("#query").waitFor();
      persistent=await page.locator("button#randomOriginal").isVisible();
      if(!production || promoting)assert(persistent,"missing in-page Random control");
      await checkDirectory();
      if(persistent)assert.equal(await lap(),null,"home consumed a shuffle draw");
      assert.equal(await page.locator("#screen iframe").count(), 0);
      if (!production && !comparison) {
        stage = "checking directory controls";
        const picker=page.locator("#model"), menu=page.locator("#modelMenu");
        const total=await page.locator("#results [data-world]").count();
        await action(picker);
        assert.equal(await menu.locator('[value=""]').getAttribute("data-count"),String(total));
        const gpt=menu.locator('[value="gpt"]');
        const matches=Number(await gpt.getAttribute("data-count"));
        assert(matches>0);
        await action(gpt);
        assert.equal(await page.locator("#modelLabel").textContent(),"GPT");
        assert.equal(await page.locator("#results [data-world]").count(),matches);
        assert(await menu.isHidden());
        await action(picker);
        assert.equal(await menu.locator('[aria-checked="true"]').innerText(),"GPT");
        assert.equal(await menu.locator('[value=""]').getAttribute("data-count"),String(total));
        await page.keyboard.press("Escape");
        assert(await menu.isHidden() && await page.locator("#directory").isVisible());
        await picker.press("ArrowDown");
        await page.keyboard.press("Home");
        await page.keyboard.press("Enter");
        assert.equal(await page.locator("#modelLabel").textContent(),"Built with");
        await action(page.locator("#trending"));
        await page.locator("#results .metric").first().filter({hasText:"17"}).waitFor();
        await page.locator("#viewWindow").selectOption("day");
        await page.locator("#results .metric").first().filter({hasText:"42"}).waitFor();
        const changes=await page.locator("#results .metric").allTextContents();
        const visible=await page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
        assert.equal(visible.length,total);
        assert.deepEqual(visible.slice(0,stops.length).sort(),stops.map(w=>w.id).sort());
        assert.deepEqual(changes.slice(0,2),["42","0"]);
        assert(changes.slice(2,stops.length).every(text=>/^[\d.]+K total$/.test(text)));
        assert(changes.slice(stops.length).every(text=>text==="—"));
        assert.equal(await page.locator("#results .metric.lifetime").count(),stops.length-2);
        await action(picker);
        assert.equal(await menu.locator('[value=""]').getAttribute("data-count"),String(changes.length));
        await page.keyboard.press("Escape");
        await action(page.locator("#views"));
        assert(await page.locator("#results [data-world]").count()>1);
        console.log(prefix,"model selection, reset, Escape and 24h ranking passed");
      }
      await page.goto("about:blank");
      started = performance.now();
      await open("#play");
    }
    if (legacy) {
      assert.equal(await page.locator("iframe").count(), 0);
      await start.waitFor();
      if (mobile) await action(start);
      else await page.keyboard.press("Tab");
    }
    await page.locator("#player[open]").waitFor();
    await title.waitFor({ state: "attached" });
    const opening = await title.textContent();
    // The counter preserves the original position of each reviewed title
    // during temporary pauses. The actual tour must skip those positions.
    const order = rotation(reviewed, opening);
    const visited = rotation(stops, opening);
    let wallStart;
    for (const [i, stop] of visited.entries()) {
      await observe(stop, i ? "next" : "first", started,
        excluded.length ? undefined : `${order.indexOf(stop) + 1} / ${total}`, wallStart);
      if (!legacy && i === stops.length-1) break;
      if (stops.length === 1) break;
      started = performance.now();
      // Node and Chromium share the host clock. Include dispatch and the
      // iframe-to-parent hop, but exclude the later visibility checks.
      if (comparison) wallStart = Date.now();
      if (mobile) await action(next);
      else await page.keyboard.press("Tab");
    }
    if (comparison) return;
    if(persistent)assert.deepEqual(await lap(),{seen:visited.map(s=>s.id),last:visited.at(-1).id});
    stage = "checking return and exit";
    if(!legacy && stops.length>1){
      // Return without launching any third-party game on the live watch.
      for(let i=stops.length-2;i>=0;i--){
        await action(page.locator("#livePrev"));
        await title.filter({hasText:visited[i].name}).waitFor({state:"attached"});
      }
    }
    await page.getByText(opening, { exact: true }).and(title).waitFor({ state: "attached" });
    if(!excluded.length)assert.equal(await count.textContent(), `1 / ${total}`);
    await browse(false);

    // Force a fresh document in the same tab. A fragment-only navigation
    // would keep the previous player's in-memory history alive.
    stage = "opening the direct play link";
    await page.goto("about:blank");
    started = performance.now();
    await open("#play");
    await page.locator("#player[open]").waitFor();
    await title.waitFor({ state: "attached" });
    const direct = await title.textContent();
    if (stops.length > 1 && (persistent || !excluded.length)) assert.notEqual(direct, opening);
    const stop = stops.find((entry) => entry.name === direct);
    assert(stop, "unrecognized direct play world: " + direct);
    await observe(stop, "direct", started, `1 / ${total}`);
    stage = "returning to the catalog";
    if(persistent)assert.deepEqual(await lap(),{seen:[stop.id],last:stop.id},"fresh lap after Back and reload");
    assert.equal(new URL(page.url()).hash, "");
    await browse(true);
    assert.equal(context.pages().length, 1);
    assert(!collectorRequested, "Automated visit attempted to load telemetry");
    console.log(prefix, legacy ? "returned to index" : "opened the directory and resumed the same game");
  } catch (error) {
    if (error instanceof DeploymentMismatch || error instanceof Blocked || collectorRequested)
      results.current = false;
    // Never include remote text or headers in public logs. A missing page
    // should fail immediately instead of timing out again in the reporter.
    if (production && !(error instanceof DeploymentMismatch)) {
      const reason = error instanceof Blocked ? "Possible firewall block" :
        collectorRequested ? "Unexpected analytics request" : "Live tour failed";
      throw new Error(reason + " while " + stage + ". Check the site in a normal browser.");
    }
    throw error;
  } finally {
    await context.close();
  }
}

if (require.main === module) (async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader"] });
  try {
    const mode = process.argv[2];
    const devices = mode === "desktop" ? [false] : mode === "touch" ? [true] : [true, false];
    for (const mobile of devices) {
      const results = { rows: [], paused: [], recovery: [], active: [] };
      let passed = false;
      try {
        await play(browser, mobile, results);
        passed = true;
      } catch (error) {
        console.error(error);
        process.exitCode = 1;
      }
      if (!production) continue;
      // Isolate remaining titles after an interrupted run. Never replace
      // a failed sample with a retry. The primary job still fails above.
      const missing = results.active.filter(id => !results.rows.some(row => row.id === id));
      for (const id of [...missing, ...results.recovery]) {
        if (!results.current) break;
        const entry = results.paused.includes(id) ? "recovery" : "check";
        try {
          await play(browser, mobile, results, { id, entry });
        } catch {
          const existing = results.rows.find(row => row.id === id && row.entry === entry);
          if (!existing) results.rows.push(sample({ id, name: id }, entry, null, null, "probe_failed"));
          else if (existing.outcome === "passed") existing.outcome = "probe_failed";
          console.warn("Isolated probe did not pass for " + id);
        }
      }
      publish(mobile ? "touch" : "desktop", results.rows, passed, results.paused, results.current);
    }
  } finally {
    await browser.close();
  }
  // Run the destination audits once, outside timed head-to-head runs.
  if (!production && process.env.GITHUB_ACTIONS==="true" &&
      (process.env.GITHUB_HEAD_REF==="perf/subsecond-start" || process.env.GITHUB_REF==="refs/heads/main") && ["desktop","touch"].includes(process.argv[2])) {
    const audit=require("node:child_process").spawnSync(process.execPath,
      [require.resolve("./matrix-browser.cjs"),process.argv[2]],
      {stdio:"inherit",timeout:590000,killSignal:"SIGKILL"});
    assert.equal(audit.status,0,"device coverage audit incomplete");
  }
})();
else module.exports = { play };
