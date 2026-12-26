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
    viewport, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  const game = page.frameLocator("#screen iframe");
  const action = async (el) => mobile ? el.tap() : el.click();
  const prefix = mobile ? "Touch" : "Desktop";
  const title = page.locator("#liveTitle");
  const next = page.locator("#liveNext");
  const exit = page.locator("#leave");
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
    await page.goto(base);
    await page.locator("#next").waitFor();
    assert.equal(await page.locator("iframe").count(), 0);
    if (mobile) await action(page.locator("#next"));
    else await page.keyboard.press("Tab");
    await verify("Roadster Thrust", mobile ? "#tFlip" : "#btnWing");
    if (mobile) {
      await action(game.locator("#tFlip"));
      await game.locator("#alt").filter({ hasNotText: /^0\.0$/ }).waitFor({ timeout: 6000 });
      await action(next);
    } else {
      await action(game.locator("#btnWing"));
      await game.locator('#btnWing[aria-pressed="true"]').waitFor();
      await page.keyboard.press("c");
      await game.locator("#btnCam").filter({ hasNotText: /chase/i }).waitFor();
      await page.keyboard.press("Tab");
    }
    await verify("Cargo Ship Crane Operator", mobile ? "#touchAct" : "#hud");
    if (mobile) {
      await action(game.locator("#touchAct"));
      await action(next);
    } else {
      await action(game.getByRole("button", { name: "C Planning" }));
      await game.getByRole("button", { name: "C Cab view" }).waitFor();
      await page.keyboard.press("Tab");
    }
    await verify("NEFU Campus Explorer", "#hud");
    if (mobile) {
      await action(game.getByRole("button", { name: "Jump", exact: true }));
      await action(next);
    } else {
      await action(game.getByLabel("东林漫游游戏画面"));
      await page.keyboard.press("t");
      await game.getByText("17:35", { exact: true }).waitFor();
      await page.keyboard.press("Tab");
    }
    await verify("Under the Street", 'canvas[aria-label="Excavator operator view"]');
    if (mobile) await action(next);
    else {
      await action(game.getByRole("button", { name: "Change camera" }));
      await page.keyboard.press("Tab");
    }
    await verify("Night Patrol", "#waveN");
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
