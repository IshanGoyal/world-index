"use strict";

// Run with `node tests/council-browser.cjs touch` or `desktop`. The shell
// can select an opening world without downloading it. tests/browser.cjs
// separately verifies a real interaction with each of these five games.
const assert = require("node:assert/strict");
const { join } = require("node:path");
const { chromium } = require("playwright");
const { pages } = require("../scripts/link-cards.cjs");
const { worlds, lineup } = require("../scripts/live-worlds.cjs").inputs();
const Hosted = require("../src/hosted.js");
const Travel = require("../play/travel.js");
const WorldSearch = require("../src/search.js");
const origin = "http://127.0.0.1:8023";
const documents = new Map(pages().map(({ file, html }) => ["/" + file, html]));
const tour = lineup.filter(g => !g.disabled).map(g => worlds.find(w => w.id === g.id));
// Check the end of the latest review day, including same-day launch holds.
const reviewTime = Math.max(...Hosted.approvals.map(a => Hosted.validity(a).checked))+23*3600000;
const candidates=tour.concat(Hosted.approvals.filter(a=>Hosted.validity(a).expires>reviewTime && !Hosted.unavailable(a.hostedUrl,reviewTime)));
const openings=candidates.map(w=>w.name).sort();
const decisions=require("../src/device-passes.js");
// These routes serve an offline checkout. A mirror has no local bytes
// here, so the full release lap in matrix-browser checks those routes.
const allowed=touch=>{
  const pass=touch?decisions.touch:decisions.desktop;
  return candidates.filter(w=>["pin","creator"].includes(pass[w.id]));
};
const featured=touch=>allowed(touch).filter(w=>Travel.featured[touch?"touch":"desktop"].includes(w.id));
const arcade=candidates.filter(w=>Travel.isArcade(w.id));
const worldNames=candidates.filter(w=>!Travel.isArcade(w.id)).map(w=>w.name).sort();
const directory = worlds.slice();
Hosted.extend(directory, reviewTime);
const campus = Travel.search(directory, WorldSearch)("campus").map(w => w.id).sort();
const nefu = tour.find(w => w.name === "NEFU Campus Explorer");
assert.equal(tour.length, 5);
assert(campus.includes(nefu.id) && campus.length > 1, "Campus must match multiple worlds including NEFU");

// Serve the built HTML and public files from this checkout, including clean
// links. No HTTP request leaves the context, even for the local mirror.
async function offline(route) {
  const url = new URL(route.request().url());
  if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
  const path = url.pathname;
  const body = documents.get(path) ?? documents.get(path.replace(/\/?$/, "/index.html"));
  if (body) return route.fulfill({ contentType: "text/html; charset=utf-8", body });
  if (/^\/(?:src|data|play|assets)\/(?:[\w-]+\/)*[\w-]+\.(?:js|css|png|webp|svg|woff2)$/.test(path))
    return route.fulfill({ path: join(__dirname, "..", path) });
  return route.abort();
}

async function arrival(context, path = "/#play") {
  const page = await context.newPage();
  try {
    await page.clock.setFixedTime(new Date(reviewTime));
    await page.goto(origin + path);
    const title = await page.locator("#liveTitle").textContent();
    assert(openings.includes(title), "Unrecognized arrival at " + path + " " + title);
    return title;
  } finally {
    await page.close();
  }
}

async function checkOpeners(context,touch) {
  const pool=featured(touch);
  assert(pool.every(w=>!Travel.isArcade(w.id)),"Arcade titles leaked into the automatic tour");
  const expected=pool.filter(w=>pool.length===1 || w.id!==nefu.id).map(w=>w.name).sort();
  assert(expected.length);
  // Each new page gets fresh sessionStorage. Only shared browser storage
  // can prevent repeats across these independent opens.
  let previous;
  for (let round = 1; round <= 2; round++) {
    const cycle = [];
    for (let i = 0; i < expected.length; i++) {
      const name = await arrival(context);
      if(expected.length>1)assert.notEqual(name, previous, "Consecutive opening " + name);
      cycle.push(name);
      previous = name;
    }
    assert.deepEqual(cycle.sort(), expected, "Repeated or missing opener in round " + round);
  }
  for (const w of tour) assert.equal(await arrival(context, "/" + Travel.slugs[w.id]), w.name);
  assert.equal(await arrival(context, "/#world=" + nefu.id), nefu.name);
}

async function header(page, touch, browsing) {
  const { width, height } = page.viewportSize();
  const label = [width, height, browsing ? "browse" : "play"].join(" ");
  const controls = await page.locator("#player header :is(button, a[role=button]):visible").evaluateAll(buttons =>
    buttons.map(b => {
      const { left, top, right, bottom, width, height } = b.getBoundingClientRect();
      return { id: b.id, text: b.innerText, left, top, right, bottom, width, height };
    }));
  const byId = new Map(controls.map(c => [c.id, c]));
  for (const id of browsing ? ["leave", "atlas", "listView", "tourView", "randomOriginal"] : ["leave", "share", "livePrev", "liveNext"])
    assert(byId.has(id), label + " missing " + id);
  if (!browsing) {
    assert.match(byId.get("liveNext").text, /Next\s+world/i, label + " Next world label");
    assert.equal(controls.length,4,label+" unexpected header actions");
  }
  for (const [i, c] of controls.entries()) {
    const key = label + " #" + c.id;
    assert(c.left >= 0 && c.top >= 0 && c.right <= width && c.bottom <= height, key + " outside viewport " + JSON.stringify(c));
    if (touch) assert(c.width >= 44 && c.height >= 44, key + " target " + c.width + "×" + c.height);
    for (const other of controls.slice(0, i)) {
      assert(c.left >= other.right || c.right <= other.left || c.top >= other.bottom || c.bottom <= other.top,
        key + " overlaps #" + other.id);
    }
  }
}

async function directoryTools(page, act) {
  const current=await page.locator("#player").getAttribute("data-world");
  assert(current);
  await act("#atlas");
  await page.locator("#planet canvas").waitFor();
  assert.equal(await page.locator("#player").getAttribute("data-world"),current,"Globe replaced the running tour");
  await act("#listView");
  await page.locator("#query").waitFor();
  assert.equal(await page.locator("#player").getAttribute("data-world"),current,"List replaced the running tour");
  const targets=await page.locator("#viewsNav :is(button,a)").evaluateAll(controls=>
    controls.length===3 && controls.every(button=>{
      const { left,top,width,height,right }=button.getBoundingClientRect();
      return width>=44 && height>=44 && left>=0 && right<=innerWidth &&
        button.contains(document.elementFromPoint(left+width/2,top+height/2));
    }));
  assert(targets,"Directory navigation inaccessible at "+JSON.stringify(page.viewportSize()));
  // A Playwright tap auto-scrolls. Check the actual hit target at the top
  // of the full directory before tapping anything.
  const reachable = await page.locator("#info").evaluate(button => {
    const { left, top, width, height } = button.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return document.getElementById("scroll").scrollTop === 0 && hit && button.contains(hit);
  });
  assert(reachable, "Credits require scrolling at " + JSON.stringify(page.viewportSize()));
}

async function checkDirectory(context, touch) {
  const page = await context.newPage();
  let panoramas=0;
  page.on("request",req=>{if(req.url().endsWith("/play/art/bay-evening.webp"))panoramas++;});
  await page.clock.setFixedTime(new Date(reviewTime));
  await page.goto(origin + "/#world=" + nefu.id);
  // Offline routes reject every game source. The visitor must have a way
  // to reach that specific creator directly from the failed loading state.
  await page.locator("#retry").waitFor({ state: "visible" });
  assert.equal(panoramas,0,"Directory artwork must stay off the player startup path");
  const original = page.locator("#loadOriginal");
  await original.waitFor({ state: "visible" });
  const selected = await page.locator("#liveTitle").textContent();
  assert.equal(await original.getAttribute("href"), tour.find(w => w.name === selected).url);
  const act = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const sizes = touch ? [[320,568],[360,780],[375,667],[430,932],[667,375],[768,1024],[320,568],[844,390],[390,844]] : [[1024,768],[1280,800],[1440,900],[1536,768],[2048,1029]];
  const top=()=>page.locator(".shelf").first().locator(".gallery button")
    .evaluateAll(nodes=>nodes.slice(0,5).map(n=>n.dataset.world));
  let originalTop;
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await header(page, touch, false);
    const frame=await page.locator("main").boundingBox();
    await act("#leave");
    await act("#listView");
    await page.locator("#directory").waitFor();
    await header(page, touch, true);
    await directoryTools(page, act);
    const currentTop=await top();
    assert.equal(currentTop.length,5);
    if(!touch || featured(true).length>5)assert(!currentTop.includes(nefu.id));
    const shelf=await page.locator(".shelf").first().locator("button").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort());
    assert.deepEqual(shelf,featured(touch).map(w=>w.id).sort(),"The featured shelf and shuffle disagree");
    const outbound=await page.locator("#randomOriginal").getAttribute("href");
    assert(featured(touch).some(w=>new URL(w.url).href===outbound),"Random offered a title outside the featured tour");
    originalTop??=currentTop;
    assert.deepEqual(currentTop,originalTop,"opening the directory or resizing reshuffled it");
    assert.deepEqual(await page.locator("main").evaluate(e=>{
      const {x,y,width,height}=e.getBoundingClientRect();
      return {x,y,width,height};
    }),frame,"Browsing resized the running game");
    // Capture only the isolated directory, with all creator requests blocked.
    if(process.env.REVIEW_IMAGES==="1" && width===(touch?390:1280)){
      await page.waitForFunction(()=>!document.querySelector(".gallery .tile:not(.card)"));
      await page.locator(".gallery img").evaluateAll(imgs=>Promise.all(imgs.slice(0,18).map(img=>{
        img.loading="eager";
        return img.decode();
      })));
      const data=(await page.screenshot({type:"jpeg",quality:72})).toString("base64");
      console.log("::group::Directory "+width);
      for(let i=0;i<data.length;i+=6000)console.log("directory-proof "+data.slice(i,i+6000));
      console.log("::endgroup::");
    }
    assert(await page.locator("#scroll").evaluate(s=>s.scrollWidth<=s.clientWidth),"Horizontal scroll at "+width);
    const games=await page.locator(".gallery button.withCover, .links button").evaluateAll(
      nodes=>nodes.map(n=>n.querySelector("strong").textContent).sort());
    assert.deepEqual(games,worldNames,"The Worlds directory must keep all non-Arcade titles");
    assert.equal(await page.locator(".links img, .gallery img[src*='postcard-']").count(),0);
    assert(await page.locator(".gallery button").evaluateAll(nodes=>nodes.every(n=>{
      const b=n.getBoundingClientRect();
      const label=n.querySelector(".meta").getBoundingClientRect();
      return b.width>100 && label.y-b.y>=b.width*0.55 && label.right<=b.right+1;
    })), "Play cards must reserve a complete cover at "+width);
    assert(await page.locator("#directory").evaluate(d=>d.scrollWidth<=d.clientWidth), "Directory overflow at " + width);
    await act("#tourView");
    await page.locator("#directory").waitFor({ state: "hidden" });
  }
  assert(panoramas>0,"Directory did not request the panorama");
  await page.reload();
  await page.locator("#retry").waitFor({state:"visible"});
  await act("#leave");
  await act("#listView");
  const next=await top();
  assert.notEqual(next[0],originalTop[0],"the first game repeated");
  const available=await page.locator(".shelf").first().locator(".gallery button").count();
  const deferred=available>5 && featured(touch).some(w=>w.id===nefu.id);
  assert.equal(next.filter(id=>originalTop.includes(id)).length,Math.max(0,10-(deferred?available-1:available)));
  await act("#tourView");
  await act("#leave");
  await act("#listView");
  const query = page.locator("#query");
  const results = page.locator("#results [data-world]");
  const ids = () => results.evaluateAll(nodes => nodes.map(n => n.dataset.world).sort());
  // Held creator URLs stay discoverable as labelled links. Every title,
  // including a compact listing, belongs to exactly one collection.
  const checkPane=async games=>{
    const expected=directory.filter(w=>Travel.isArcade(w.id)===games);
    const visible=await ids();
    assert.deepEqual(visible,expected.map(w=>w.id).sort(),"collection membership");
    for(const w of expected.filter(w=>Hosted.unavailable(w.url,reviewTime))){
      const item=page.locator('#results a[data-world="'+w.id+'"]');
      assert((await item.textContent()).includes("Temporarily unavailable"),w.name);
      assert.equal(await item.getAttribute("href"),w.url);
    }
    assert(await results.evaluateAll(nodes=>nodes.every((n,i)=>n.id==="result-"+i && n.getClientRects().length)),
      "hidden listing or keyboard order differs from the directory");
    return visible;
  };
  const worldIds=await checkPane(false);
  assert(arcade.length);
  await act("#arcadeTab");
  const arcadeIds=await checkPane(true);
  assert.deepEqual([...worldIds,...arcadeIds].sort(),directory.map(w=>w.id).sort(),"every listing must appear exactly once");
  assert.equal(new Set([...worldIds,...arcadeIds]).size,directory.length);
  assert(await page.locator("#randomOriginal").isHidden());
  await query.fill(arcade[0].name);
  assert((await ids()).includes(arcade[0].id));
  assert((await ids()).every(id=>Travel.isArcade(id)));
  await act("#passportTab");
  await act("#arcadeTab");
  assert.equal(await query.inputValue(),arcade[0].name,"Passport must preserve the Arcade query");
  await act("#worldsTab");
  assert.equal(await query.inputValue(),"");
  await query.fill(arcade[0].name);
  assert.equal(await results.first().getAttribute("data-world"),arcade[0].id,"Global search hid an Arcade title");
  await query.fill("campus");
  assert.deepEqual(await ids(), campus, "A prefix match hid other campus results");
  await query.fill("ro");
  await query.press("Tab");
  assert.equal(await query.inputValue(), "Roadster Thrust");
  assert(await page.locator("#directory").isVisible(), "Completing a name left the directory");
  await query.fill("");
  if (await page.locator("#filters").isHidden()) await act("#tune");
  await act('[data-scope="external"]');
  const external=directory.filter(w=>!Travel.isArcade(w.id) && !candidates.some(c=>c.id===w.id));
  assert.deepEqual(await ids(),external.map(w=>w.id).sort());
  await page.selectOption("#activity","Driving");
  const driving=external.filter(w=>w.modes.some(mode=>mode==="Drive" || mode==="Race")).map(w=>w.id).sort();
  assert.deepEqual(await ids(),driving);
  assert.equal(await page.locator("#activity option:checked").textContent(),"Driving ("+driving.length+")");
  assert(await page.locator("#filters").evaluate(n=>n.scrollWidth<=n.clientWidth),"filters overflow");
  if(touch)assert(await page.locator("#filters").evaluate(n=>n.offsetHeight<=104),"phone filters need more than two rows");
  const compact=page.locator(".links .tile").first();
  if(await compact.count()){
    await compact.evaluate(n=>n.scrollIntoView({block:"center"}));
    assert(await compact.isVisible(),"compact listing inaccessible");
    if(process.env.REVIEW_IMAGES==="1"){
      const data=(await page.screenshot({type:"jpeg",quality:74})).toString("base64");
      console.log("::group::Creator sites by activity");
      for(let i=0;i<data.length;i+=6000)console.log("filtered-proof "+data.slice(i,i+6000));
      console.log("::endgroup::");
    }
  }
  await act("#passportTab");
  await act("#worldsTab");
  assert.deepEqual(await ids(),driving);
  await act("#arcadeTab");
  assert.equal(await page.locator("#activity").inputValue(),"","A Worlds filter hid Arcade games");
  assert.deepEqual(await ids(),arcadeIds);
  await act('[data-scope="external"]');
  assert.deepEqual(await ids(),arcadeIds.filter(id=>!candidates.some(w=>w.id===id)));
  await act("#worldsTab");
  await act('[data-scope="external"]');
  await act('[data-scope="live"]');
  assert.equal(await page.locator('[data-scope="external"]').getAttribute("aria-pressed"),"false");
  await act('[data-scope="touch"]');
  const matches = await ids();
  assert.deepEqual(matches,allowed(true).filter(w=>!Travel.isArcade(w.id)).map(w=>w.id).sort(),"Touch filter must match verified world routes");
  assert.equal(await page.locator("#results a[data-world]").count(), 0, "Play here exposed an external link");
  await act("#arcadeTab");
  await act('[data-scope="live"]');
  await act('[data-scope="touch"]');
  assert.deepEqual(await ids(),allowed(true).filter(w=>Travel.isArcade(w.id)).map(w=>w.id).sort(),"Touch filter must match verified Arcade routes");
  await act("#tourView");
  await page.goto(origin+"/#arcade");
  await page.locator('#arcadeTab[aria-pressed="true"]').waitFor();
  assert.deepEqual(await ids(),arcadeIds,"Arcade deep link missed a title");
  await query.fill(arcade[0].name);
  await act('#results button[data-world="'+arcade[0].id+'"]');
  assert.equal(await page.locator("#player").getAttribute("data-world"),arcade[0].id);
  await act("#liveNext");
  const nextId=await page.locator("#player").getAttribute("data-world");
  assert(featured(touch).some(w=>w.id===nextId),"Leaving Arcade must return to the curated tour");
  assert.equal(await arrival(context,"/#world="+arcade[0].id),arcade[0].name);
}

async function check(mode) {
  assert(["touch", "desktop"].includes(mode), "Expected touch or desktop");
  const touch = mode === "touch";
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH });
  try {
    const context = await browser.newContext({
      isMobile: touch, hasTouch: touch, serviceWorkers: "block", reducedMotion: "reduce",
      viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    });
    context.setDefaultTimeout(7500);
    const errors = [];
    context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
    await context.route("**/*", offline);
    await checkOpeners(context,touch);
    await checkDirectory(context, touch);
    assert.deepEqual(errors, []);
    console.log(mode, "header, opening cycles, shared links,", campus.length, "campus results, completion and touch filter passed");
  } finally {
    await browser.close();
  }
}

check(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
