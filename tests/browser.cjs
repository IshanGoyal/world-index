"use strict";

// Use an isolated browser on a checkout or the fixed public site. No sign-in.
// Use the real game inputs. Dispatching a synthetic event in the parent would
// miss the most important regression, losing Tab after clicking the canvas.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { chromium } = require("playwright");
const { tourTarget, productionRequest, activeStops, rotation } = require("./tour-target.cjs");
const { base, production } = tourTarget(process.argv[3]);

class DeploymentMismatch extends Error {}
class Blocked extends Error {}

async function play(browser, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 960, height: 600 };
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  let collectorRequested = false;
  if (production) {
    await context.route("**/*", (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (/^\/_vercel\/(?:insights|speed-insights)\//.test(url.pathname)) collectorRequested = true;
      return productionRequest(req.url(), req.method()) ? route.continue() : route.abort();
    });
  }
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  let stage = "opening the map";
  let playerScript;
  page.on("response", (response) => {
    if (response.url() === base + "src/player.js") playerScript = response;
  });
  function checkResponse(response) {
    if (response?.headers()["x-vercel-mitigated"] || [401, 403, 429].includes(response?.status()))
      throw new Blocked("Possible firewall challenge or rate limit");
    assert.equal(response?.status(), 200, "Expected a successful response");
  }
  async function open(fragment = "") {
    const response = await page.goto(base + fragment, { waitUntil: "domcontentloaded" });
    checkResponse(response);
    const heading = await page.title();
    if (/security checkpoint|just a moment/i.test(heading)) throw new Blocked("Firewall checkpoint");
    assert.equal(heading, "Tab Tourist");
    assert.equal(page.url().split("#")[0], base, "Unexpected redirect");
    assert(await page.evaluate(() => navigator.webdriver), "Expected an automated browser");
    assert(!collectorRequested, "Automated visit attempted to load telemetry");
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
      },
    },
    { id: "573e980c10b0", name: "Night Patrol", control: "#waveN" },
  ];
  async function verify(name, control) {
    stage = "loading " + name;
    await page.getByText(name, { exact: true }).and(title).waitFor();
    console.log(prefix, "loading", name);
    const retry = page.locator("#retry");
    await Promise.race([
      page.locator("#loading").waitFor({ state: "hidden", timeout: 125000 }),
      retry.waitFor({ state: "visible", timeout: 125000 }),
    ]);
    assert(!(await retry.isVisible()), "game failed to start");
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

  try {
    // Test a real pointer on the canvas, then reach a second city without it.
    await open("#map");
    checkResponse(playerScript);
    // A promotion test must reach the newly published player. Daily and
    // manual checks deliberately support an older, rolled-back deployment.
    if (production && process.env.VERIFY_DEPLOYED_PLAYER === "true") {
      const expected = readFileSync(require.resolve("../src/player.js"));
      if (!(await playerScript.body()).equals(expected))
        throw new DeploymentMismatch("Published player differs from main. Check the production alias or a newer promotion.");
    }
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
    stage = "starting the tour";
    await page.goto("about:blank");
    await open();
    const roster = await page.evaluate(() => LiveTour.lineup.map(({ id, disabled }) => ({ id, disabled })));
    const stops = activeStops(roster, controlsByGame);
    assert.equal(await page.locator("iframe").count(), 0);
    const start = page.locator("#next");
    if (!stops.length) {
      assert(await start.isDisabled() || !(await start.isVisible()));
      await page.goto("about:blank");
      await open("#play");
      await page.locator("#results .worldLink").first().waitFor();
      assert.equal(new URL(page.url()).hash, "");
      assert.equal(await page.locator("#player").isVisible(), false);
      assert.equal(await page.locator("iframe").count(), 0);
      console.warn("::warning::All games are paused. Verified catalog fallback only.");
      return;
    }
    await start.waitFor();
    if (mobile) await action(start);
    else await page.keyboard.press("Tab");
    await title.waitFor();
    const opening = await title.textContent();
    for (const [i, stop] of rotation(stops, opening).entries()) {
      await verify(stop.name, stop.control);
      assert.equal(await count.textContent(), `${i + 1} / ${stops.length}`);
      await stop.play?.();
      if (stops.length === 1) break;
      if (mobile) await action(next);
      else await page.keyboard.press("Tab");
    }
    stage = "checking wraparound and exit";
    await page.getByText(opening, { exact: true }).and(title).waitFor();
    assert.equal(await count.textContent(), `1 / ${stops.length}`);
    if (mobile) await action(exit);
    else await page.keyboard.press("Escape");
    await page.locator("#player").waitFor({ state: "hidden" });
    assert.equal(await page.locator("iframe").count(), 0);

    // Force a fresh document in the same tab. A fragment-only navigation
    // would keep the previous player's in-memory history alive.
    stage = "opening the direct play link";
    await page.goto("about:blank");
    await open("#play");
    await title.waitFor();
    const direct = await title.textContent();
    if (stops.length > 1) assert.notEqual(direct, opening);
    const stop = stops.find((entry) => entry.name === direct);
    assert(stop, "unrecognized direct play world: " + direct);
    await verify(stop.name, stop.control);
    stage = "returning to the catalog";
    assert.equal(await count.textContent(), `1 / ${stops.length}`);
    assert.equal(new URL(page.url()).hash, "");
    if (mobile) await action(exit);
    else await page.keyboard.press("Escape");
    await page.locator("#player").waitFor({ state: "hidden" });
    assert.equal(await page.locator("iframe").count(), 0);
    assert.equal(context.pages().length, 1);
    assert(!collectorRequested, "Automated visit attempted to load telemetry");
    console.log(prefix, "returned to index");
  } catch (error) {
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

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader"] });
  try {
    const mode = process.argv[2];
    const devices = mode === "desktop" ? [false] : mode === "touch" ? [true] : [true, false];
    for (const mobile of devices) {
      try {
        await play(browser, mobile);
      } catch (error) {
        console.error(error);
        process.exitCode = 1;
      }
    }
  } finally {
    await browser.close();
  }
})();
