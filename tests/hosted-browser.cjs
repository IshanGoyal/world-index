"use strict";

// Playwright smoke, independent of live game availability. Every request is
// either a checked-in site file, a local fake creator response, or aborted.
// This confirms the integration, never a creator's actual input review.
const assert=require("node:assert/strict");
const {join}=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? "playwright-core" : "playwright");
const {approvals,validity,unavailable}=require("../src/hosted.js");
const {lineup}=require("../src/player.js");
const Travel=require("../play/travel.js");
const {worlds}=require("../scripts/live-worlds.cjs").inputs();
const origin="https://tour.test";
const pins=lineup.filter(g=>!g.disabled);
const now=Math.max(0,...approvals.map(a=>validity(a).checked))+23*3600000;
const active=approvals.filter(a=>validity(a).expires>now && !unavailable(a.hostedUrl,now));
const available=[...worlds,...active.map(a=>a.supplement).filter(Boolean)];
const phone=id=>available.find(w=>w.id===id)?.phone;
const touchIds=pins.concat(active.filter(a=>phone(a.id)==="touch")).map(a=>a.id).sort();
const worldIds=pins.concat(active).map(a=>a.id).filter(id=>!Travel.isArcade(id));
const targets=new Set(active.map(a=>new URL(a.hostedUrl).href));
const fixture='<!doctype html><button onclick="this.textContent=1;window.open(location.href)">Play</button>';
async function smoke(browser,mobile) {
  const context=await browser.newContext({
    viewport:mobile?{width:360,height:780}:{width:1280,height:800},
    hasTouch:mobile,isMobile:mobile,serviceWorkers:"block",acceptDownloads:false,
  });
  const calls=[],errors=[];
  await context.route("**/*",async route=>{
    const uri=new URL(route.request().url());
    if(uri.origin===origin && uri.pathname==="/src/device-passes.js"){
      const desktop=Object.fromEntries([...pins,...active].map(g=>[g.id,g.credit?"pin":"creator"]));
      const touch=Object.fromEntries(touchIds.map(id=>[id,desktop[id]]));
      return route.fulfill({contentType:"text/javascript",body:"const DevicePasses="+JSON.stringify({desktop,touch})+";"});
    }
    if(targets.has(uri.href)) {
      calls.push(uri.href);
      return route.fulfill({contentType:"text/html",body:fixture});
    }
    if(uri.origin===origin && /^\/(?:(?:play|src|data|assets)\/[\w./-]+)?$/.test(uri.pathname)){
      return route.fulfill({
        path:join(__dirname,"..",uri.pathname==="/"?"index.html":uri.pathname),
        headers:{"Content-Security-Policy":"base-uri 'none'; object-src 'none'"},
      });
    }
    return route.abort();
  });
  const page=await context.newPage();
  page.on("pageerror",err=>errors.push(err.message));
  const act=l=>mobile?l.tap():l.click();
  page.setDefaultTimeout(7500);
  try {
    await page.clock.setFixedTime(new Date(now));
    await page.goto(origin+"/#world="+pins[0].id,{waitUntil:"domcontentloaded"});
    assert.equal(await page.locator("#playHereCount").textContent(),String(pins.length+active.length));
    assert(await page.locator("#liveNext").evaluate(e=>e.getBoundingClientRect().right<=innerWidth));
    await act(page.locator("#leave"));
    assert.equal(await page.locator(".shelf").first().locator("a").count(),0);
    const picks=Travel.featured[mobile?"touch":"desktop"].filter(id=>worldIds.includes(id) && (!mobile || touchIds.includes(id)));
    assert.deepEqual(await page.locator(".shelf").first().locator("button").evaluateAll(el=>el.map(n=>n.dataset.world).sort()),picks.sort());
    assert.equal(await page.locator(".links button img, .gallery button[title]").count(),0);
    const withImages=await page.locator(".gallery button.withCover").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort());
    const reviewed=available.filter(w=>worldIds.includes(w.id) && require("../play/art.js").path(w,[]));
    assert.deepEqual(withImages,reviewed.map(w=>w.id).sort());
    assert.equal(await page.locator(".links button").count(),worldIds.length-reviewed.length);
    await act(page.locator("#tune"));
    await act(page.locator('[data-scope="live"]'));
    await page.locator('[data-scope="live"][aria-pressed="true"]').waitFor();
    const shownCount=page.locator("#playHereMatches");
    const checkCount=async expected=>{
      assert.equal(await shownCount.textContent(),"("+expected+")");
      assert(await shownCount.evaluate(e=>{
        const r=e.getBoundingClientRect();
        return r.width>0 && r.height>0 && r.x>=0 && r.y>=0 && r.right<=innerWidth && r.bottom<=innerHeight;
      }),"The filtered count must remain in view without scrolling");
    };
    await checkCount(worldIds.length);
    assert.equal(await page.locator("#results button[data-world]").count(),worldIds.length);
    assert.equal(await page.locator("#results a").count(),0);
    assert.equal(await page.locator("#hostedScreen iframe").count(),0);
    assert.deepEqual(calls,[]);
    const stamps=()=>page.evaluate(()=>localStorage.getItem("tabtourist.passport.v1"));
    const saved=await stamps();
    const game=page.frameLocator("#hostedScreen iframe").frameLocator("iframe").locator("button");
    const query=page.locator("#query");
    let checkedShortcut=false;
    for(const [i,a] of active.entries()) {
      await query.fill(a.name);
      await checkCount(await page.locator("#results button[data-world]").count());
      const tile=page.locator('#results button[data-world="'+a.id+'"]');
      if(mobile)await act(tile);
      else await query.press("Enter");
      await game.waitFor();
      assert.equal(calls.at(-1),new URL(a.hostedUrl).href);
      assert.equal(await page.locator("#hostedTitle").textContent(),a.name);
      const hint=mobile && a.touchControls ? a.touchControls :
        (phone(a.id)==="desktop"?"Desktop only. ":"")+a.controls;
      assert.equal(await page.locator("#hostedHint").textContent(),hint);
      if(mobile && a.landscape){
        assert.equal(await page.locator("#deviceHint").textContent(),"Rotate phone");
        assert(await page.locator("#deviceHint").isVisible());
        await page.setViewportSize({width:780,height:360});
        assert(await page.locator("#deviceHint").isHidden());
        await page.setViewportSize({width:360,height:780});
      }
      const controlName="Controls for "+a.name+(phone(a.id)==="desktop"?", desktop only":"");
      assert(await page.getByRole("button",{name:controlName,exact:true}).isVisible());
      assert.equal(await page.locator("#hostedOriginal").getAttribute("href"),a.url);
      assert(await page.locator("#liveNext").evaluate(e=>document.activeElement===e));
      assert.equal(await page.locator("#liveTitle").textContent(),a.name);
      assert.equal(await page.locator("#screen iframe").count(),0);
      assert.equal(await page.locator("#player").getAttribute("data-world"),a.id);
      await act(game);
      assert.equal(await game.textContent(),"1");
      assert.equal(context.pages().length,1);
      const shortcut=page.locator("#touchGames");
      const showShortcut=mobile && phone(a.id)==="desktop";
      assert.equal(await shortcut.isVisible(),showShortcut);
      if(showShortcut && !checkedShortcut){
        checkedShortcut=true;
        const before=calls.length;
        await page.setViewportSize({width:320,height:568});
        assert(await shortcut.evaluate(b=>{
          const rect=b.getBoundingClientRect();
          const other=document.getElementById("hostedDetails").getBoundingClientRect();
          return rect.height>=44 && rect.right<=innerWidth && other.right<=rect.left &&
            b.parentElement.scrollWidth<=b.parentElement.clientWidth;
        }),"shortcut must fit beside Controls");
        await act(shortcut);
        assert.equal(await query.inputValue(),"");
        const scoped=touchIds.filter(id=>Travel.isArcade(id)===Travel.isArcade(a.id));
        assert.deepEqual(await page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort()),scoped);
        await checkCount(scoped.length);
        await act(page.locator("#close"));
        assert.equal(calls.length,before);
        assert.equal(await game.textContent(),"1");
        await act(page.locator("#leave"));
        assert.equal(await query.inputValue(),a.name);
        assert.equal(await page.locator('[data-scope="touch"]').getAttribute("aria-pressed"),"false");
        assert.equal(await page.locator('[data-scope="live"]').getAttribute("aria-pressed"),"true");
        await act(page.locator("#close"));
        await page.setViewportSize({width:360,height:780});
      }
      if(i===0){
        const frameRect=await page.locator("#hostedScreen").boundingBox();
        assert(await page.locator("#hostedPanel").isHidden());
        await act(page.locator("#hostedDetails"));
        assert.deepEqual(await page.locator("#hostedScreen").boundingBox(),frameRect);
        await act(page.locator("#hostedRetry"));
        await game.filter({hasText:"Play"}).waitFor();
        assert.equal(await page.locator("#hostedScreen iframe").count(),1);
      }
      if(!mobile && i===0){
        await page.locator("#hostedDetails").focus();
        await page.keyboard.press("Escape");
      } else await act(page.locator("#leave"));
      await page.locator("#directory").waitFor();
      assert.equal(await page.locator("#hostedScreen iframe").count(),1);
      assert(await page.locator("#hostedScreen").isHidden());
      assert.equal(await page.locator("#liveTitle").textContent(),a.name);
      assert.equal(await query.inputValue(),a.name);
      assert.equal(await tile.getAttribute("aria-current"),"true");
      const prior=calls.length;
      await act(tile);
      await game.waitFor();
      assert.equal(calls.length,prior,"Resume reloaded a creator");
      if(i>0)assert.equal(await game.textContent(),"1");
      await act(page.locator("#leave"));
      assert.equal(await stamps(),saved);
    }
    assert.equal(checkedShortcut,mobile && active.some(a=>phone(a.id)==="desktop"));
    const end=Math.max(now,...active.map(a=>validity(a).expires));
    await page.clock.setFixedTime(new Date(end));
    await query.fill("");
    assert.equal(await page.locator("#results button[data-world]").count(),pins.length);
    await checkCount(pins.length);
    assert.deepEqual(errors,[]);
    console.log(mobile?"Touch":"Desktop","passed",active.length,"mocked creator launches");
  } finally {await context.close();}
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH});
  try {await smoke(browser,false);await smoke(browser,true);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
