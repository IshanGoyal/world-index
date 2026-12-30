"use strict";

// Offline Playwright gate. No server, credentials or external downloads.
// The shell and frame relay are real. Every creator origin is intercepted.
// --mirror additionally uses previously built, hash-verified pinned files.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { performance } = require("node:perf_hooks");
const { lineup, matches } = require("../src/player.js");
const { approvals, validity, unavailable } = require("../src/hosted.js");

const root = join(__dirname, "..");
const origin = "http://127.0.0.1:8023";
const budget = 2000;
const pins = lineup.filter(game => !game.disabled);
// Test the checked-in release as of its newest review, even on a later CI
// run. This is a regression check, not a statement of current eligibility.
const snapshot = Math.max(...approvals.map(a => validity(a).checked))+23*3600000;
// Source-only browser fixtures do not publish standalone builds.
const hosted = approvals.filter(a => !a.mirrorOnly && validity(a).expires > snapshot && !unavailable(a.hostedUrl,snapshot));
const targets = new Map(hosted.map(a => [new URL(a.hostedUrl).href, a.id]));
const ids = [...pins, ...hosted].map(w => w.id);
const allIds=ids;
const catalog=require("../scripts/live-worlds.cjs").inputs().worlds;
const touchIds=pins.concat(hosted.filter(a=>(a.supplement||catalog.find(w=>w.id===a.id)).phone==="touch")).map(w=>w.id);
const creators = new Set(hosted.map(a => a.id));

function checkRoster() {
  assert(ids.length >= 100, "fewer than 100 worlds in the release snapshot");
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(targets.size, hosted.length);
  for (const id of ids) assert.match(id, /^[a-f0-9]{12}$/);
}

function checkLaps(first, second, ids = allIds) {
  for (const lap of [first, second]) {
    assert.equal(lap.length, ids.length);
    assert.deepEqual(new Set(lap), new Set(ids), "a forward lap omitted or repeated a world");
  }
  assert.notEqual(first.at(-1), second[0], "repeated at the shuffle boundary");
  // Rotating an unchanged list to a random starting point is not a shuffle.
  const index = first.indexOf(second[0]);
  assert.notDeepEqual(second, first.slice(index).concat(first.slice(0, index)), "fixed cycle");
}

function checkDuration({id, ms, evidence}) {
  assert(Number.isFinite(ms) && ms >= 0 && ms < budget,
    id + " " + evidence + " took " + ms + " ms, expected strictly less than " + budget);
}

// Keep the normal pin loader, file validation, sandbox and input relay.
// Only the fixture response bodies and their matching Git identifiers vary.
function fixturePins() {
  const files = new Map();
  function file(body) {
    const hash = createHash("sha1").update("blob " + Buffer.byteLength(body) + "\0" + body).digest("hex");
    files.set("/_worlds/" + hash + ".bin", body);
    return ["fixture", hash];
  }
  const manifest = {};
  for (const game of pins) {
    assert.match(game.start, /^[\w-]+$/);
    const doc = '<!doctype html><head></head><body><div id="start"><button data-action="free" id="' +
      game.start + '">Start</button></div><div id="hud" hidden>' + game.id + '</div><script>' +
      'document.querySelector("button").onclick = () => {' +
      'document.getElementById("start").hidden = true; document.getElementById("hud").hidden = false;' +
      'document.body.dataset.mode = "play"; window.__game = { screen:"game", state:"' +
      (game.start === "btn-start" ? "playing" : "play") + '" }; };</script>';
    manifest[game.id] = [file(doc), file("// fixture")];
  }
  return {files, manifest};
}

function creatorFixture(id, measurePaint) {
  // Only one focusable element, so a physical Tab after clicking it reaches
  // the boundary of the nested browsing context. A load event is insufficient.
  return '<!doctype html><meta name="viewport" content="width=device-width">' +
    '<button hidden style="margin:60px;padding:16px">Play</button><script>' +
    'const b = document.querySelector("button"); b.onclick = e => {if(e.isTrusted)b.textContent="Played"};' +
    'const ready=()=>{b.dataset.fixture="' + id + '";b.hidden=false};' +
    // Timed laps measure the first paint. Release laps require a trusted
    // input and visible response instead of relying on a child RAF signal.
    (measurePaint ? 'requestAnimationFrame(ready);' : 'ready();') + '</script>';
}

async function isolate(context, mirror, fullRoster=true) {
  const {files, manifest} = fixturePins();
  const approved = new Set(pins.flatMap(p => p.files.map(f => "/_worlds/" + f[1] + ".bin")));
  await context.routeWebSocket("**/*", socket => socket.close());
  await context.route("**/*", route => {
    const request = route.request();
    const {href, origin:site, pathname} = new URL(request.url());
    if (request.method() !== "GET") return route.abort();
    if (targets.has(href))
      return route.fulfill({contentType:"text/html", body:creatorFixture(targets.get(href),fullRoster)});
    if (site !== origin) return route.abort();
    if (mirror && approved.has(pathname))
      return route.fulfill({path:join(root, "dist", pathname)});
    if (!mirror && files.has(pathname))
      return route.fulfill({contentType:"application/octet-stream", body:files.get(pathname)});
    // Full-list fixtures exercise every routing edge independently of which
    // real games passed. The live matrix uses the actual release gate.
    if(fullRoster && pathname==="/src/tour-picks.js"){
      return route.fulfill({contentType:"text/javascript",body:"const TourPicks="+JSON.stringify({desktop:ids,touch:touchIds,arcade:[]})+";"});
    }
    if(fullRoster && pathname==="/src/device-passes.js"){
      const roster=values=>Object.fromEntries(values.map(id=>[id,creators.has(id)?"creator":"pin"]));
      return route.fulfill({contentType:"text/javascript",body:"const DevicePasses="+JSON.stringify({desktop:roster(ids),touch:roster(touchIds)})+";"});
    }
    if (!mirror && pathname === "/src/player.js") {
      // The opener now reads its files while player.js is evaluating.
      // Install fixture IDs before that first fetch, just like subsequent draws.
      const script = readFileSync(join(root, pathname), "utf8").replace("let opening =",
        "for (const game of lineup) game.files = " + JSON.stringify(manifest) + "[game.id]; let opening =");
      return route.fulfill({contentType:"application/javascript", body:script});
    }
    if (pathname === "/" || /^\/(src|play|data|assets)\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(pathname))
      return route.fulfill({path:join(root, pathname === "/" ? "index.html" : pathname)});
    return route.abort();
  });
}

// Replay production membership separately from the full-catalog stress
// fixture. Only game bytes are fake here, never picks or device passes.
async function checkRelease(browser,mobile){
  const device=mobile?"touch":"desktop";
  const picks=require("../src/tour-picks.js"), passes=require("../src/device-passes.js")[device];
  // This fixture serves source files. There are no locally built creator
  // mirrors, so an approval for a mirror never authorizes the remote URL.
  const approved=id=>allIds.includes(id) && passes[id]===(creators.has(id)?"creator":"pin");
  const expected=picks[device].filter(approved);
  const directory=allIds.filter(id=>approved(id) && !picks.arcade.includes(id)).sort();
  assert(expected.every(id=>directory.includes(id)));
  const arcade=picks.arcade.filter(approved);
  assert(expected.length>=5 && arcade.length>0);
  assert(expected.every(id=>!picks.arcade.includes(id)));
  const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",
    viewport:mobile?{width:390,height:844}:{width:1280,height:800}});
  try {
    await isolate(context,false,false);
    const page=await context.newPage();
    page.setDefaultTimeout(6000);
    // Full reloads re-read the entire intercepted script bundle on CI.
    // Keep interaction deadlines and the separate transition budget intact.
    page.setDefaultNavigationTimeout(20000);
    await page.addInitScript(now=>{if(self===top)Date.now=()=>now;},snapshot);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    const selected=page.locator("#player[data-world]"), next=page.locator("#liveNext");
    const act=el=>mobile?el.tap():el.click();
    const pressAt=({x,y})=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    async function checkCreator(id,stop){
      const matches=frame=>targets.get(frame.url())===id && frame.parentFrame()?.parentFrame()===page.mainFrame();
      let stage="load", frame, timer;
      async function exercise(){
        await page.locator('#hostedScreen[aria-busy="false"]').waitFor({state:"attached"});
        // Bind this stop to its own navigation. A previous frame can still
        // be detaching when the next world is already selected.
        stage="navigation";
        frame=page.frames().find(matches) ||
          await page.waitForEvent("framenavigated",{predicate:matches});
        const button=frame.locator('button[data-fixture="'+id+'"]');
        stage="target";
        await button.waitFor({state:"visible"});
        // Playwright's nested hover/scroll can stall during frame replacement.
        // The bounding box uses top-level viewport coordinates. Verify the
        // target is exposed after paint, then deliver exactly one real input.
        stage="bounds";
        const box=await button.boundingBox();
        assert(box && box.width>0 && box.height>0,"missing creator button");
        const point={x:box.x+box.width/2,y:box.y+box.height/2};
        stage="paint";
        const clear=await page.evaluate(({x,y})=>new Promise(resolve=>{
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const target=document.elementFromPoint(x,y);
            resolve(!!target && target===document.querySelector("#hostedScreen iframe"));
          }));
        }),point);
        assert(clear,"creator button is obstructed");
        stage="input";
        await pressAt(point);
        stage="response";
        await button.filter({hasText:/^Played$/}).waitFor({state:"visible"});
      }
      try{
        // Raw mouse and touchscreen commands have no locator timeout.
        await Promise.race([exercise(),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error("Creator response exceeded 6000 ms")),6000);
        })]);
      }catch(error){
        const current=await selected.getAttribute("data-world",{timeout:200}).catch(()=>null);
        const response=await frame?.locator('button[data-fixture="'+id+'"]').textContent({timeout:200}).catch(()=>null);
        console.error("Creator fixture failed",JSON.stringify({device,stop,id,stage,
          current:expected.includes(current)?current:null,attached:!!frame && !frame.isDetached(),
          ready:response==="Play" || response==="Played",played:response==="Played"}));
        throw error;
      }finally{clearTimeout(timer);}
    }
    async function nextStop(id){
      // Hit-test the visible control in the top page. The child frame can
      // take focus as it loads and is destroyed by the very next input.
      const point=await next.evaluate(button=>{
        const rect=button.getBoundingClientRect();
        const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
        return button.contains(document.elementFromPoint(x,y))?{x,y}:null;
      });
      assert(point,device+" Next world is obstructed after "+id);
      await pressAt(point);
    }
    const key="tab-tourist.shuffle.v1."+device;
    const lap=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    const list=()=>page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort());
    await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await page.locator("#planet canvas").waitFor();
    assert.equal(await page.locator("#atlas").getAttribute("aria-pressed"),"true");
    assert(await page.locator("#randomOriginal").isVisible());
    assert.equal(await page.locator("#worldCount").isVisible(),!mobile);
    const indexed=await page.locator("#worldTotal").textContent();
    assert(Number(indexed.replaceAll(",",""))>expected.length);
    assert.equal(await page.locator("#screen iframe, #hostedScreen iframe").count(),0);
    assert.equal(await lap(),null,"globe landing consumed a draw");
    const destinations=await page.locator("#cities option").allTextContents();
    assert(destinations.length>1);
    await act(page.locator("#listView"));
    await page.locator("#query").waitFor();
    const listings=await list();
    assert.equal(new Set(listings).size,Number(indexed.replaceAll(",","")));
    assert(expected.every(id=>listings.includes(id)));
    const local=await page.locator("#results button[data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
    assert.deepEqual(local.sort(),directory,"only approved games launch in the directory on this device");
    const logo=page.locator("#leave");
    assert.equal(await logo.locator("svg").count(),0);
    assert.equal(await logo.getAttribute("title"),null);
    await act(logo);
    await page.locator("#planet canvas").waitFor();
    await page.goto("about:blank");
    await page.goto(origin+"/#directory",{waitUntil:"domcontentloaded"});
    assert.deepEqual(await list(),listings);
    assert.equal(await page.locator("#results a[data-world]").count(),listings.length-local.length);
    assert.equal(await page.locator('[data-scope="arcade"]').count(),0);
    await page.goto("about:blank");
    await page.goto(origin+"/#arcade",{waitUntil:"domcontentloaded"});
    assert.deepEqual(await list(),listings,"retired links go to the world directory");
    assert.equal(new URL(page.url()).hash,"#directory");
    const filter=page.locator("#query");
    await filter.fill("no-match-xx-zz-784567");
    await page.locator("#results .empty").waitFor();
    await act(page.locator("#atlas"));
    const canvas=page.locator("#planet canvas");
    await canvas.press("ArrowRight");
    assert.deepEqual(await page.locator("#cities option").allTextContents(),destinations,
      "empty list filters must not hide globe destinations");
    assert(await page.locator("#pinLabel").isVisible());
    assert(!["","No mapped cities"].includes(await page.locator("#pinLabel").textContent()));
    await canvas.press("Enter");
    await page.locator("#cityRows [data-world]").first().waitFor();
    assert((await page.locator("#cityName").innerText()).trim());
    await act(page.locator("#dismissCity"));
    assert(await page.locator("#cityMenu").isHidden());
    await canvas.press("ArrowRight");
    await canvas.press("Enter");
    await page.locator("#cityMenu").waitFor();
    await act(logo);
    assert(await page.locator("#cityMenu").isHidden());
    assert(await canvas.isVisible());
    await act(page.locator("#listView"));
    assert.deepEqual(await list(),[],"globe changed the empty filtered result");
    assert.equal(await page.locator("#worldCount").isVisible(),!mobile);
    assert.equal(await page.locator("#worldTotal").textContent(),indexed);
    await filter.fill("");
    await page.locator("#results [data-world]").first().waitFor();
    assert.deepEqual(await list(),listings);
    assert.equal(await lap(),null,"browsing consumed a draw");
    const random=page.locator("button#randomOriginal");
    assert.equal(Number(await page.locator("#randomCount").textContent()),expected.length);
    if(mobile)await act(random);
    else {
      const query=page.locator("#query");
      assert.equal(await query.inputValue(),"");
      await query.press("Tab");
    }
    const seen=[];
    for(let i=0;i<expected.length*2;i++){
      if(i){
        // A full navigation must preserve the same incomplete lap.
        if(i===2){
          await page.goto("about:blank");
          await page.goto(origin+"/#play",{waitUntil:"domcontentloaded"});
        }else await nextStop(seen.at(-1));
        await page.waitForFunction(previous=>document.getElementById("player").dataset.world!==previous,seen.at(-1));
      }
      const id=await selected.getAttribute("data-world");
      assert(expected.includes(id),device+" automatic stop outside the device pool: "+id);
      // The router records a choice before its frame is ready. Verify each
      // fixture actually rendered before moving on to the next stop.
      if(creators.has(id)){
        await checkCreator(id,i+1);
      }else{
        await page.waitForFunction(id=>document.getElementById("loading").hidden &&
          performance.getEntriesByName("world-ready").at(-1)?.detail?.id===id,id);
        await page.locator("#screen iframe").waitFor();
      }
      assert.equal(await selected.getAttribute("data-world"),id);
      assert(await next.isVisible(),device+" missing Next world after "+id);
      seen.push(id);
      if(i===0 || i===2 || (i+1)%expected.length===0) {
        const start=i<expected.length?0:expected.length;
        assert.deepEqual(await lap(),{seen:seen.slice(start),last:id},"persist only arrivals on this device");
      }
    }
    checkLaps(seen.slice(0,expected.length),seen.slice(expected.length),expected);
    // Keeping an archived link reachable must not add it to the next lap.
    const archived=catalog.find(w=>!allIds.includes(w.id) && w.name==="Swingverse")
      || catalog.find(w=>!allIds.includes(w.id) && !w.status && !w.interstitial);
    assert(archived);
    await page.goto("about:blank");
    await page.goto(origin+"/#world="+archived.id,{waitUntil:"domcontentloaded"});
    assert.deepEqual(await list(),[archived.id]);
    assert.equal((await lap()).last,seen.at(-1));
    await act(page.locator("#continueTour"));
    const resumed=await selected.getAttribute("data-world");
    assert(expected.includes(resumed) && resumed!==seen.at(-1));
    assert.deepEqual(await lap(),{seen:[resumed],last:resumed});
    assert.equal(context.pages().length,1);
    assert.equal(await page.evaluate(other=>localStorage.getItem("tab-tourist.shuffle.v1."+other),
      mobile?"desktop":"touch"),null,"the other device's lap was changed");
    // Explicit sorting must not cause Enter to launch a higher-ranked partial match.
    await act(logo);
    await page.locator("#planet canvas").waitFor();
    await act(page.locator("#listView"));
    await act(page.locator("#trending"));
    await act(page.locator("#views"));
    await filter.fill("Under the Street");
    assert.equal(await page.locator('#results [aria-selected="true"]').getAttribute("data-world"),"fadf3be5590b");
    await filter.press("Enter");
    await page.locator('#player[data-world="fadf3be5590b"]:not(.browsing)').waitFor();
    assert.deepEqual(errors,[]);
    console.log(device,"two release navigation laps",expected.length,"destinations");
  } finally {await context.close();}
}

// Keyboard commands have no locator timeout. A detached iframe can leave
// Chromium waiting for an input acknowledgement even after navigation.
// Bound the command itself and never send a second keystroke on failure.
async function keyboardInput(page, method, key, from) {
  let timer;
  try {
    await Promise.race([
      // Keep keyup out of the same instant as the outgoing frame's
      // keydown and removal. Include the key hold in the measured budget.
      method==="press" ? page.keyboard.press(key,{delay:35}) : page.keyboard[method](key),
      new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error("Keyboard acknowledgement timed out: "+method+" "+key+" from "+from)),6000);
      }),
    ]);
  } catch(error) {
    const current=await page.locator("#player").getAttribute("data-world",{timeout:250}).catch(()=>null);
    console.error("Keyboard input failed",{method,key,from,current});
    throw error;
  } finally { clearTimeout(timer); }
}

async function run(browser, mobile, mirror) {
  const ids=mobile?touchIds:allIds;
  const device = mobile ? "touch" : "desktop";
  const context = await browser.newContext({
    viewport:mobile ? {width:390, height:844} : {width:1280, height:800},
    isMobile:mobile, hasTouch:mobile, serviceWorkers:"block", acceptDownloads:false,
  });
  const errors = [], results = [];
  try {
    await isolate(context, mirror);
    const page = await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(mirror ? 120000 : 6000);
    // Override only the eligibility clock. A fake Performance API hides actual arrival measures.
    await page.addInitScript(now => { if (self === top) Date.now = () => now; },snapshot);
    const selected = page.locator("#player");
    const creator = page.frameLocator("#hostedScreen iframe").frameLocator("iframe");
    const forward = page.locator("#liveNext"), back = page.locator("#livePrev");
    let current;
    const press = (el, key) => mobile ? el.tap() : keyboardInput(page,"press",key,current);
    async function arrive(action, expected) {
      // Time the whole transition from input, not just the portion after the
      // outgoing frame lost focus. Cold page navigation is not a transition.
      await page.evaluate(() => performance.clearMeasures("world-ready"));
      const started = performance.now();
      if (action === "start") {
        await page.goto(origin + "/#world=" + expected, {waitUntil:"domcontentloaded"});
      } else if (action === "back") await press(back, "Shift+Tab");
      else await press(forward, "Tab");
      await page.waitForFunction(previous => {
        const id = document.getElementById("player")?.dataset.world;
        return !!id && id !== previous;
      }, current || "");
      const id = await selected.getAttribute("data-world");
      assert(ids.includes(id), "unapproved destination " + id);
      if (expected) assert.equal(id, expected, "wrong destination for " + action);
      const external = creators.has(id);
      if (external) {
        await creator.locator('button[data-fixture="' + id + '"]').waitFor();
        // A nested button can have a layout box while still covered.
        await page.locator("#hostedLoader").waitFor({state:"hidden"});
      } else {
        await page.waitForFunction(id => {
          const mark = performance.getEntriesByName("world-ready").at(-1);
          return mark?.detail?.id === id && document.getElementById("loading").hidden;
        }, id).catch(async err => {
          console.error("Missing pin readiness",id,await page.evaluate(()=>({
            loader:document.querySelector("#loadText")?.textContent,
            hidden:document.querySelector("#loading")?.hidden,
            marks:performance.getEntriesByName("world-ready").length,
            frames:document.querySelectorAll("#screen iframe").length
          })),errors);
          throw err;
        });
        await page.locator("#screen iframe").waitFor();
      }
      const ms = performance.now() - started;
      const evidence = external ? "creator-fixture-render" : mirror ? "pin-ready" : "pin-fixture-ready";
      if (action !== "start") {
        results.push({from:current, id, action, device, evidence, ms});
        console.log(JSON.stringify(results.at(-1)));
      }
      assert.equal(await selected.getAttribute("data-world"), id, "stale navigation");
      assert.equal(await page.locator("#hosted[open]").count(), Number(external));
      assert.equal(context.pages().length, 1);
      assert.deepEqual(errors, []);
      current = id;
      return id;
    }
    async function focusCreator() {
      if (!creators.has(current)) return;
      const button = creator.locator('button[data-fixture="' + current + '"]');
      if (mobile) await button.tap();
      else {
        await button.hover();
        await button.click();
      }
      await button.filter({hasText:/^Played$/}).waitFor({state:"visible",timeout:6000});
      if (!mobile) assert(await button.evaluate(b => document.activeElement === b && document.hasFocus()));
    }

    const first = [await arrive("start", pins[0].id)], second = [];
    assert.equal(await page.locator("#playHereCount").textContent(), String(ids.length));
    // The first lap never enters a creator frame. The second crosses the
    // real nested focus boundary. Neither lap explicitly refocuses the shell.
    while (first.length < ids.length) first.push(await arrive("next"));
    while (second.length < ids.length) {
      await focusCreator();
      second.push(await arrive("next"));
    }
    checkLaps(first, second, ids);
    // Include a backward jump across the shuffle boundary.
    for (const id of [first.at(-1), ...second.slice(0, -1)].reverse()) {
      await focusCreator();
      await arrive("back", id);
    }
    for (const evidence of new Set(results.map(r => r.evidence))) {
      const rows = results.filter(r => r.evidence === evidence);
      console.log(JSON.stringify({device, evidence, samples:rows.length,
        maxMs:Math.max(...rows.map(r => r.ms)), creatorGameplay:"unverified"}));
    }
    results.forEach(checkDuration);
    if(!mobile && !mirror) {
      const visited=[];
      const currentId=()=>selected.getAttribute("data-world");
      // Playwright marks additional down events without an up as repeats.
      // Let each new frame own focus, just like an actual held key.
      for(let i=0;i<6;i++) {
        const old=await currentId();
        await keyboardInput(page,"down","Tab",old);
        await page.waitForFunction(id=>document.querySelector("#player").dataset.world!==id,old,{timeout:2500});
        visited.push(await currentId());
        await page.waitForTimeout(240);
      }
      await keyboardInput(page,"up","Tab",visited.at(-1));
      await page.waitForTimeout(480);
      assert.equal(await currentId(),visited.at(-1));
      assert(new Set(visited).size>=3);
      console.log("HELD_TAB",JSON.stringify(visited));
    }
    // A fresh device lap can start with a creator. Keep the earlier real
    // reload test independent of this deliberately fixed sample.
    await page.evaluate(key=>localStorage.removeItem(key),"tab-tourist.shuffle.v1."+device);
    await page.addInitScript(()=>{ if(self===top)Math.random=()=>0.999999; });
    await page.goto("about:blank");
    await page.goto(origin+"/#play",{waitUntil:"domcontentloaded"});
    await creator.locator("button[data-fixture]").waitFor();
    const opener=await selected.getAttribute("data-world");
    assert(creators.has(opener) && ids.includes(opener));
    await page.locator("#leave").click();
    await page.locator("#planet canvas").waitFor();
    const random=page.locator("button#randomOriginal");
    assert(await random.isVisible());
    assert.equal(Number(await page.locator("#randomCount").textContent()),ids.length);
    assert(await page.locator("#tourView").evaluate(button=>{
      const rect=button.getBoundingClientRect();
      return rect.width>=44 && rect.height>=44 && rect.left>=0 && rect.right<=innerWidth;
    }));
    await (mobile?random.tap():random.click());
    await page.locator("#directory").waitFor({state:"hidden"});
    assert(await page.locator("#viewsNav").isHidden());
    assert(await page.locator("#worldCount").isHidden());
    const following=await selected.getAttribute("data-world");
    assert(ids.includes(following) && following!==opener,"Random did not advance the in-page tour");
    assert.equal(context.pages().length,1,"Random opened a separate tab");
    await (mobile?back.tap():back.click());
    await page.locator('#player[data-world="'+opener+'"]').waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

// Hold the first download, then release it through the normal frame relay.
// The landscape must never own input or delay the switch to a ready frame.
async function checkPassage(browser,mobile) {
  const context=await browser.newContext({
    isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",reducedMotion:"no-preference",
    viewport:mobile?{width:320,height:568}:{width:1280,height:800},
  });
  let release;
  const gate=new Promise(resolve=>{release=resolve;});
  try {
    await isolate(context,false);
    const page=await context.newPage();
    page.setDefaultTimeout(8000);
    // Fix the review date in the shell without replacing the frame's RAF.
    await page.addInitScript(now=>{if(self===top)Date.now=()=>now;},snapshot);
    await page.route("**/_worlds/*.bin",async route=>{await gate;await route.fallback();});
    const pin=pins[0], world=catalog.find(w=>w.id===pin.id);
    await page.goto(origin+"/#world="+pin.id,{waitUntil:"domcontentloaded"});
    const scene=page.locator("#journey");
    await scene.waitFor();
    assert.equal(await scene.getAttribute("data-title"),world.name);
    assert.equal(await scene.getAttribute("data-place"),world.place);
    assert.equal(await scene.evaluate(el=>getComputedStyle(el).pointerEvents),"none");
    assert(await scene.evaluate(el=>el.getAnimations({subtree:true}).some(a=>a.animationName==="stride")));
    await page.emulateMedia({reducedMotion:"reduce"});
    assert.equal(await scene.evaluate(el=>el.getAnimations({subtree:true}).length),0);
    assert(await scene.isVisible());
    await page.emulateMedia({reducedMotion:"no-preference"});
    release();
    await page.locator("#loading").waitFor({state:"hidden"});
    await scene.waitFor({state:"hidden"});
    assert(await page.locator("#screen iframe").isVisible());
    // Run an actual loop inside the pinned fixture. Opening the menu must
    // stop its callbacks and keep this same document alive for Resume.
    const pinFrame=await (await page.locator("#screen iframe").elementHandle()).contentFrame();
    await pinFrame.evaluate(()=>{
      window.draws=0;
      requestAnimationFrame(function tick(){
        window.draws++;
        requestAnimationFrame(tick);
      });
      addEventListener("message",e=>{
        if(e.source===parent && e.data?.action==="suspend")window.pausedAt=window.draws;
      });
    });
    await pinFrame.waitForFunction(()=>window.draws>=2);
    const press=selector=>mobile?page.tap(selector):page.click(selector);
    await press("#leave");
    await pinFrame.waitForFunction(()=>window.pausedAt>0,null,{polling:25});
    await press("#listView");
    await press("#atlas");
    assert(await pinFrame.evaluate(()=>window.draws===window.pausedAt));
    await press("#tourView");
    await pinFrame.waitForFunction(()=>window.draws>window.pausedAt);
  } finally {
    release();
    await context.close();
  }
}

// Hold back one subresource in an isolated creator fixture. The game can
// already accept input while load is pending. It must get the device first.
async function checkForeground(browser) {
  const context = await browser.newContext({
    viewport:{width:1280,height:800},serviceWorkers:"block",acceptDownloads:false
  });
  let release;
  const gate = new Promise(resolve=>{release=resolve;});
  try {
    await isolate(context,false);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.addInitScript(now=>{
      if(self!==top)return;
      Date.now=()=>now;
      Math.random=()=>0;
      Object.defineProperties(navigator,{
        hardwareConcurrency:{value:8},deviceMemory:{value:8},
        connection:{value:{saveData:false,effectiveType:"4g"}}
      });
    },snapshot);
    const guest=hosted[0], url=new URL(guest.hostedUrl).href;
    const delayed=new URL("/test-only-delayed-image",url).href;
    const files=[],guests=[];
    page.on("request",request=>{
      if(request.url().startsWith(origin+"/_worlds/"))files.push(request.url());
      if(targets.has(request.url()))guests.push(request.url());
    });
    await page.route(delayed,async route=>{
      await gate;
      await route.fulfill({status:204});
    });
    await page.route(url,route=>route.fulfill({contentType:"text/html",
      body:'<button>Play</button><img src="'+delayed+'"><script>'+
        'const play=document.querySelector("button");'+
        'play.onclick=e=>{if(e.isTrusted)play.textContent="Playing"};'+
        'document.onkeydown=e=>{if(e.key==="Tab" && play.textContent==="Playing"){e.preventDefault();play.textContent="Captured";}}</script>'}));
    await page.goto(origin+"/#world="+guest.id,{waitUntil:"domcontentloaded"});
    const button=page.frameLocator("#hostedScreen iframe").frameLocator("iframe").getByRole("button");
    const loader=page.locator("#hostedLoader");
    await loader.locator("img").waitFor({state:"attached"});
    await loader.locator("img").evaluate(img=>img.decode());
    // The creator is playable while the test image remains in flight.
    // A visitor should not have to dismiss the loading animation first.
    await loader.waitFor({state:"hidden",timeout:1500});
    assert.equal(await page.locator("#hostedScreen iframe").evaluate(frame=>getComputedStyle(frame).colorScheme),"light");
    assert(await page.locator("#journey").isVisible());
    // On a cold software renderer the button can have a layout box while
    // clicks still hit the enclosing iframe. Click the first painted content
    // with the unrelated image still blocked and require a trusted response.
    await button.waitFor();
    await page.frame({url}).waitForFunction(()=>
      performance.getEntriesByName("first-contentful-paint","paint").length>0);
    await button.click();
    await keyboardInput(page,"press","Tab",guest.id);
    await button.filter({hasText:"Captured"}).waitFor();
    const current=()=>page.locator("#player").getAttribute("data-world");
    assert.equal(await current(),guest.id);
    assert.equal(await page.locator("#hostedScreen").getAttribute("aria-busy"),"true");
    assert.deepEqual(files,[],"speculative pin competed with a loading creator");
    await page.locator("#leave").click();
    await page.locator("#planet canvas").waitFor();
    assert(await page.locator("#journey").evaluate(el=>
      el.getAnimations({subtree:true}).every(a=>a.playState!=="running")));
    release();
    await page.locator('#hostedScreen[aria-busy="false"]').waitFor({state:"attached"});
    assert.deepEqual(files,[],"directory opening caused preparation");
    const reserved=page.waitForRequest(req=>req.url().startsWith(origin+"/_worlds/"));
    await page.locator("#tourView").click();
    await reserved;
    const standby=await page.locator("#standby[data-primed] iframe").elementHandle();
    assert(await standby.evaluate(el=>el.parentElement.inert));
    assert.deepEqual(guests,[url],"unexpected creator navigation");
    // In-game Tab capture cannot prevent the visible Next control from working.
    await page.locator("#liveNext").click();
    await page.waitForFunction(id=>{
      const timing=performance.getEntriesByName("world-ready").at(-1)?.detail;
      return timing?.id===id && document.getElementById("player").dataset.world===id;
    },pins[0].id);
    assert.equal(await page.evaluate(()=>performance.getEntriesByName("world-ready").at(-1).detail.path),"primed");
    assert(await standby.evaluate(el=>el===document.querySelector("#screen iframe")),"discarded a primed game");
    assert(await page.locator("#journey").isHidden(),"covered a promoted game");
    await standby.dispose();
    assert.equal(await page.locator("#hostedScreen iframe").count(),0);
    await page.locator("#livePrev").click();
    await button.waitFor();
    assert.equal(await current(),guest.id);
    assert(await page.locator("#journey").evaluate(el=>el.classList.contains("backward")));
    assert.equal(await page.locator("#hostedScreen iframe").count(),1);
    console.log("Foreground priority, resume, captured Tab, promotion and Back passed");
  } finally {
    release();
    await context.close();
  }
}

async function main() {
  checkRoster();
  const mode = process.argv[2];
  if (mode === "--self-test") {
    const shuffled = [ids[0], ids[2], ids[1], ...ids.slice(3)];
    checkLaps(ids, shuffled);
    assert.throws(() => checkLaps(ids, ids.slice(1).concat(ids[0])), /fixed cycle/);
    assert.throws(() => checkLaps(ids, [ids[0], ...ids.slice(0,-1)]), /repeated/);
    assert.throws(() => checkLaps(ids, ids.slice().reverse()), /boundary/);
    checkDuration({ms:1999.999});
    for (const ms of [2000, 2000.1, NaN, -1, undefined]) assert.throws(() => checkDuration({ms}));
    const {files, manifest} = fixturePins();
    for (const pin of pins) for (const [,hash] of manifest[pin.id]) {
      const data = Buffer.from(files.get("/_worlds/" + hash + ".bin"));
      assert(await matches(data, hash));
    }
    console.log("Gate logic and fixture hashes passed for", ids.length, "worlds. Browser not run.");
    return;
  }
  assert(!mode || mode === "--mirror", "expected --self-test, --mirror or no arguments");
  const {chromium} = require(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? "playwright-core" : "playwright");
  const options={executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,headless:true};
  // These laps use the 2D atlas and HTML fixtures. Keep their canvas work
  // out of the shared SwiftShader process used for timed switches and WebGL.
  if(!mode)for(const mobile of [false,true]){
    const browser=await chromium.launch({...options,args:["--disable-accelerated-2d-canvas"]});
    try{await checkPassage(browser,mobile);await checkRelease(browser,mobile);}
    finally{await browser.close();}
  }
  const browser = await chromium.launch({...options,args:["--use-angle=swiftshader"]});
  try {
    await checkForeground(browser);
    for (const mobile of [false, true]) {
      await run(browser, mobile, mode === "--mirror");
    }
  } finally { await browser.close(); }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
