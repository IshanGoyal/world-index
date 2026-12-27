"use strict";
// Hold the verified game bytes and machine constant. Compare the opening
// shell and player together. Use a clean process for each launch to
// avoid reusing a compiled shader or a cached resource from the other build.
const { chromium } = require("playwright");
const { readFileSync, appendFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const { lineup, cargo } = require("../src/player.js");
const old = readFileSync(process.argv[3]);
const oldHTML = process.argv[4] ? readFileSync(process.argv[4]) :
  process.env.GITHUB_ACTIONS ? require("node:child_process").execFileSync("git", ["show","HEAD^1:index.html"]) : null;
const touch = process.argv[2] === "touch";
const base = "http://127.0.0.1:8023";
const visible = {
  madrid: touch ? "#tFlip" : "#btnWing",
  oakland: touch ? "#touchAct" : "#hud",
  harbin: "#hud",
  "san-francisco": 'canvas[aria-label="Excavator operator view"]',
  "hong-kong": "#waveN"
};

async function launch(game, build) {
  const browser = await chromium.launch({args:["--use-angle=swiftshader"]});
  try {
    const page = await browser.newPage({
      viewport: touch ? {width:390,height:844} : {width:960,height:600},
      isMobile:touch, hasTouch:touch, serviceWorkers:"block", acceptDownloads:false
    });
    page.setDefaultTimeout(125000);
    const errors = [], cargoRequests = [];
    page.on("pageerror", error => errors.push(error.name + " " + error.message.slice(0,140)));
    page.on("console", msg => {
      if (msg.type() === "error" && /shader error|program not valid|INVALID_OPERATION|failed to compile/i.test(msg.text()))
        errors.push(msg.text().slice(0,350));
    });
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin !== base) return route.abort();
      if (Object.values(cargo).some(hash => url.pathname === "/_worlds/"+hash+".bin"))
        cargoRequests.push(url.pathname);
      if (build === "base" && oldHTML && url.pathname === "/")
        return route.fulfill({contentType:"text/html; charset=utf-8", body:oldHTML});
      if (build === "base" && url.pathname === "/src/player.js")
        return route.fulfill({contentType:"text/javascript", body:old});
      return route.continue();
    });
    const begin = performance.now();
    await page.goto(base + "/#world=" + game.id, {waitUntil:"domcontentloaded"});
    await page.waitForFunction(id =>
      !document.querySelector("#retry").hidden ||
      (document.querySelector("#loading").hidden &&
       performance.getEntriesByName("world-ready").at(-1)?.detail?.id === id),
      game.id, {polling:50});
    assert(await page.locator("#retry").isHidden(), "failed startup for " + game.credit);
    const frame = page.frameLocator("#screen iframe");
    await frame.locator(visible[game.credit]).waitFor({state:"visible"});
    const controls = Math.round(performance.now()-begin);
    const data = await page.evaluate(() => {
      const {path,total,download,graphics,id} = performance.getEntriesByName("world-ready").at(-1).detail;
      return {path,player:Math.round(total),download:Math.round(download),graphics:Math.round(graphics),id};
    });
    assert.equal(data.path, "cold");
    assert.equal(data.id, game.id);
    assert(Number.isFinite(data.player) && data.player>0);
    // An optimistic signal without a visible game canvas is not a success.
    await frame.locator("canvas").first().waitFor({state:"attached"});
    assert(await frame.locator("canvas").evaluateAll(cs => cs.some(c =>
      c.clientWidth>180 && c.clientHeight>100 && c.width>0 && c.height>0)));
    const gameFrame = await (await page.locator("#screen iframe").elementHandle()).contentFrame();
    const phases = await gameFrame.evaluate(() => {
      const nav = performance.getEntriesByType("navigation")[0];
      return {parseMs:Math.round(nav?.domContentLoadedEventEnd||0), frameAge:Math.round(performance.now())};
    });
    console.log("COLD", game.credit, build, JSON.stringify({...data,controls,...phases}));
    // Reject blank output and shader errors even if the native HUD is present.
    // Sample only local, isolated game output after the timer has stopped.
    const shot = await page.screenshot({type:"png"});
    const colors = await page.evaluate(async bytes => {
      const bitmap = await createImageBitmap(new Blob([Uint8Array.from(atob(bytes),ch=>ch.charCodeAt(0))],{type:"image/png"}));
      const c = document.createElement("canvas"), ctx=c.getContext("2d");
      c.width=48; c.height=32;
      ctx.drawImage(bitmap,bitmap.width*.2,bitmap.height*.25,bitmap.width*.6,bitmap.height*.5,0,0,48,32);
      bitmap.close();
      const p=ctx.getImageData(0,0,48,32).data;
      const values=new Set();
      for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
      return values.size;
    }, shot.toString("base64"));
    console.log("SCENE",game.credit,build,colors,"sampled colors");
    if (game.credit === "oakland" && game.files[0][1] === cargo.original) {
      const expected=build==="base" ? cargo.original : touch ? cargo.phone : cargo.desktop;
      assert.deepEqual(cargoRequests,["/_worlds/"+expected+".bin"]);
      console.log("CARGO_BYTES",build,readFileSync("dist/_worlds/"+expected+".bin").length);
    }
    assert.deepEqual(errors.slice(0,3),[]);
    assert(colors>4,"empty central viewport");
    return {...data,controls};
  } finally { await browser.close(); }
}

(async()=>{
  const table = ["### Cold launches · " + (touch?"touch":"desktop"),"",
    "One fresh Chromium process per cell, local verified files, software WebGL. All times in ms.",
    "Player measures launch to the in-game readiness signal. Controls includes navigation and the external visibility check.",
    "", "| World | Base player | PR player | Base controls | PR controls |",
    "| --- | ---: | ---: | ---: | ---: |"];
  const samples = {base:[], pr:[]};
  const failures = [];
  for (const [index,game] of lineup.filter(g => !g.disabled && visible[g.credit]).entries()) {
    // Alternate order to limit systematic bias from the runner warming up.
    const pair = {};
    for (const build of (index + Number(touch)) % 2 ? ["base","pr"] : ["pr","base"]) {
      try {
        pair[build] = await launch(game,build);
        samples[build].push(pair[build].controls);
      } catch (error) {
        failures.push(game.credit+" "+build);
        console.error("FAILED",game.credit,build,error);
      }
    }
    table.push("| " + [game.credit, pair.base?.player, pair.pr?.player, pair.base?.controls, pair.pr?.controls]
      .map(v=>v??"failed").join(" | ") + " |");
  }
  if (!failures.length && samples.pr.length) {
    function median(values) {
      const a=values.slice().sort((x,y)=>x-y);
      return (a[Math.floor((a.length-1)/2)] + a[Math.floor(a.length/2)])/2;
    }
    const result = "Median to controls in ms, base " + median(samples.base) + ", PR " + median(samples.pr);
    table.push("",result);
    console.log(result);
  }
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY,table.join("\n")+"\n");
  // Keep transient external host availability separate from the pinned
  // cold-start regression gate. Bound each read-only diagnostics lap.
  if (process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_HEAD_REF === "perf/subsecond-start") {
    const {spawnSync}=require("node:child_process");
    const audit=spawnSync(process.execPath,[require.resolve("./matrix-browser.cjs"),touch?"touch":"desktop"],
      {stdio:"inherit",timeout:515000,killSignal:"SIGKILL"});
    if (audit.status!==0) {
      console.log("::warning::Real-destination audit incomplete. Inspect MATRIX_ROW entries before reporting coverage.");
    }
  }
  assert.deepEqual(failures,[]);
  assert(samples.pr.length>0);
})().catch(error=>{console.error(error);process.exitCode=1});
