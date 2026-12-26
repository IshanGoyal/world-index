"use strict";

// Run on an isolated CI worker with a loopback server. No cookies or sign-in.
// Use the real game inputs. Dispatching a synthetic event in the parent would
// miss the most important regression, losing Tab after clicking the canvas.
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = "http://127.0.0.1:8023/";

async function play(browser, mobile) {
  const viewport = mobile ? { width: 390, height: 844 } : { width: 960, height: 600 };
  const context = await browser.newContext({
    viewport,
    isMobile: mobile,
    hasTouch: mobile,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const game = page.frameLocator("#screen iframe");
  const action = async (el) => (mobile ? el.tap() : el.click());
  const prefix = mobile ? "Touch" : "Desktop";
  const title = page.locator("#liveTitle");
  const count = page.locator("#liveCount");
  const next = page.locator("#liveNext");
  const exit = page.locator("#leave");
  const stops = [
    {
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
      name: "Under the Street",
      control: 'canvas[aria-label="Excavator operator view"]',
      async play() {
        if (!mobile) await action(game.getByRole("button", { name: "Change camera" }));
      },
    },
    { name: "Night Patrol", control: "#waveN" },
  ];
  async function verify(name, control) {
    await page.getByText(name, { exact: true }).and(title).waitFor();
    console.log(prefix, "loading", name);
    const retry = page.locator("#retry");
    await Promise.race([
      page.locator("#loading").waitFor({ state: "hidden", timeout: 125000 }),
      retry.waitFor({ state: "visible", timeout: 125000 }),
    ]);
    assert(!(await retry.isVisible()), "game failed to start");
    assert.equal(await page.locator("#screen iframe").count(), 1);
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
    console.log(prefix, "playing", name);
  }

  try {
    // Test a real pointer on the canvas, then reach a second city without it.
    await page.goto(base + "#map");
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
    if (mobile) await planet.tap({ position });
    else await planet.click({ position });
    assert.equal(new URL(page.url()).hash, "#map=san-francisco");
    assert.equal(await page.locator(".mapWorld").count(), 14);
    await action(page.locator("#zoomIn"));
    await page.waitForSelector("#planet.zoomed");
    await action(page.locator("#zoomHome"));
    await page.waitForSelector("#planet:not(.zoomed)");
    await action(page.locator("#mapBack"));
    await action(page.locator('[data-place="new-york-city"]'));
    await page.reload();
    assert.equal(await page.locator(".mapWorld").count(), 9);
    assert.equal(await page.locator("html").evaluate((el) => el.scrollWidth), viewport.width);
    await action(page.locator("#closeMap"));
    assert.equal(new URL(page.url()).hash, "");
    console.log(prefix, "map selection, zoom, reset and city link passed");
    await page.goto("about:blank");
    await page.goto(base);
    await page.locator("#next").waitFor();
    assert.equal(await page.locator("iframe").count(), 0);
    if (mobile) await action(page.locator("#next"));
    else await page.keyboard.press("Tab");
    await title.waitFor();
    const opening = await title.textContent();
    const first = stops.findIndex((stop) => stop.name === opening);
    assert(first >= 0, "unrecognized opening world: " + opening);
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[(first + i) % stops.length];
      await verify(stop.name, stop.control);
      assert.equal(await count.textContent(), `${i + 1} / ${stops.length}`);
      await stop.play?.();
      if (mobile) await action(next);
      else await page.keyboard.press("Tab");
    }
    await page.getByText(opening, { exact: true }).and(title).waitFor();
    assert.equal(await count.textContent(), `1 / ${stops.length}`);
    if (mobile) await action(exit);
    else await page.keyboard.press("Escape");
    await page.locator("#player").waitFor({ state: "hidden" });
    assert.equal(await page.locator("iframe").count(), 0);

    // Force a fresh document in the same tab. A fragment-only navigation
    // would keep the previous player's in-memory history alive.
    await page.goto("about:blank");
    await page.goto(base + "#play");
    await title.waitFor();
    const direct = await title.textContent();
    assert.notEqual(direct, opening);
    const stop = stops.find((entry) => entry.name === direct);
    assert(stop, "unrecognized direct play world: " + direct);
    await verify(stop.name, stop.control);
    assert.equal(await count.textContent(), `1 / ${stops.length}`);
    assert.equal(new URL(page.url()).hash, "");
    if (mobile) await action(exit);
    else await page.keyboard.press("Escape");
    await page.locator("#player").waitFor({ state: "hidden" });
    assert.equal(await page.locator("iframe").count(), 0);
    assert.equal(context.pages().length, 1);
    console.log(prefix, "returned to index");
  } catch (error) {
    console.error(prefix, await title.textContent(), await page.locator("#loadText").innerText());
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
