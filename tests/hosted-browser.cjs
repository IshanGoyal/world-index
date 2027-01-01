"use strict";

// Playwright smoke, independent of live game availability. Every request is
// either a checked-in site file, a local fake creator response, or aborted.
// This confirms the integration, never a creator's actual input review.
const assert=require("node:assert/strict");
const {join}=require("node:path");
const {chromium}=require(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? "playwright-core" : "playwright");
const {approvals,validity,unavailable}=require("../src/hosted.js");
const {lineup}=require("../src/player.js");
const {worlds}=require("../scripts/live-worlds.cjs").inputs();
const origin="https://tour.test";
const pins=lineup.filter(g=>!g.disabled);
const now=Math.max(0,...approvals.map(a=>validity(a).checked))+23*3600000;
const retired=new Set(require("../src/tour-picks.js").arcade);
const active=approvals.filter(a=>!retired.has(a.id) && !a.mirrorOnly && validity(a).expires>now && !unavailable(a.hostedUrl,now));
const available=[...worlds,...active.map(a=>a.supplement).filter(Boolean)];
const phone=id=>available.find(w=>w.id===id)?.phone;
const touchIds=pins.concat(active.filter(a=>phone(a.id)==="touch")).map(a=>a.id).sort();
const worldIds=pins.concat(active).map(a=>a.id).sort();
// Exercise all mocked launch paths independently of actual review scores.
// The separate release lap checks the real per-device passes and picks.
const arcade=new Set(require("../src/tour-picks.js").arcade);
const picks={
  desktop:worldIds.filter(id=>!arcade.has(id)),
  touch:touchIds.filter(id=>!arcade.has(id)),
  arcade:[...arcade],
};
const targets=new Set(active.map(a=>new URL(a.hostedUrl).href));
const fixture='<!doctype html><button onclick="this.textContent=1;window.open(location.href)">Play</button>';
async function smoke(browser,mobile) {
  const context=await browser.newContext({
    viewport:mobile?{width:360,height:780}:{width:1280,height:800},
    hasTouch:mobile,isMobile:mobile,serviceWorkers:"block",acceptDownloads:false,
  });
  const calls=[],errors=[];
  const pool=mobile?picks.touch:picks.desktop;
  await context.route("**/*",async route=>{
    const uri=new URL(route.request().url());
    if(uri.origin===origin && uri.pathname==="/src/tour-picks.js")
      return route.fulfill({contentType:"text/javascript",body:"const TourPicks="+JSON.stringify(picks)+";"});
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
  const list=page.getByRole("button",{name:"List",exact:true});
  async function openList(){
    if(await list.isHidden())await act(page.locator("#leave"));
    await act(list);
    await page.locator("#directory").waitFor();
    assert(await page.locator("#planet").isHidden());
  }
  async function checkPlayerHeader(){
    const sizes=mobile?[320,375,360]:[1280];
    for(const width of sizes){
      if(mobile)await page.setViewportSize({width,height:780});
      assert(await page.locator("#viewsNav").isHidden());
      assert(await page.locator("#worldCount").isHidden());
      assert(await page.locator("#livePrev [data-icon=previous]").isVisible());
      assert(await page.locator("header :is(button, a[role=button]):visible").evaluateAll(buttons=>{
        const rects=buttons.map(b=>b.getBoundingClientRect());
        return rects.length===4 && rects.every((r,i)=>r.width>=44 && r.height>=44 &&
          r.left>=0 && r.right<=innerWidth && (!i || rects[i-1].right<=r.left));
      }),"four distinct player targets must fit at "+width+"px");
    }
  }
  page.setDefaultTimeout(7500);
  try {
    await page.clock.setFixedTime(new Date(now));
    const query=page.locator("#query");
    const rows=()=>page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort());
    const buttons=()=>page.locator("#results button[data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world).sort());
    // An explicit share isolates the original. The full list also links to it.
    const archived=worlds.find(w=>w.name==="Swingverse" && !worldIds.includes(w.id))
      || worlds.find(w=>!worldIds.includes(w.id) && !w.status && !w.interstitial);
    assert(archived);
    await page.goto(origin+"/#world="+archived.id,{waitUntil:"domcontentloaded"});
    assert.deepEqual(await rows(),[archived.id]);
    const original=page.locator('#results a[data-world="'+archived.id+'"]');
    assert.equal(await original.getAttribute("href"),archived.url);
    assert.equal(await original.getAttribute("target"),"_blank");
    assert.equal(await original.getAttribute("rel"),"noopener noreferrer");
    assert(await page.locator("#continueTour").isVisible());
    assert.equal(await page.locator("#screen iframe,#hostedScreen iframe").count(),0);
    await query.fill("");
    assert.deepEqual(await buttons(),pool);
    await query.fill(archived.name);
    assert.equal(await original.count(),1);
    await page.goto("about:blank");
    await page.goto(origin+"/#directory",{waitUntil:"domcontentloaded"});
    assert.equal(await page.locator("#playHereCount").textContent(),String(pool.length));
    const playable=page.locator("#results button[data-world]");
    assert.deepEqual(await buttons(),pool);
    assert.equal((await rows()).length,Number((await page.locator("#worldTotal").textContent()).replaceAll(",","")));
    assert.equal(await original.count(),1);
    assert.equal(await page.locator("#results [data-world] img").count(),0);
    assert(await page.locator("#model").isVisible());
    assert(await page.locator("#source").isVisible());
    assert.equal(await page.locator("#hostedScreen iframe").count(),0);
    assert.deepEqual(calls,[]);
    const stamps=()=>page.evaluate(()=>localStorage.getItem("tabtourist.passport.v1"));
    const saved=await stamps();
    const game=page.frameLocator("#hostedScreen iframe").frameLocator("iframe").locator("button");
    const arcadeButton=page.locator('[data-scope="arcade"]');
    assert.equal(await arcadeButton.count(),0);
    let checkedShortcut=false;
    for(const [i,a] of active.entries()) {
      const listed=pool.includes(a.id);
      await query.fill(a.name);
      const tile=page.locator('#results button[data-world="'+a.id+'"]');
      if(listed){
        assert(await playable.count()>0);
        if(mobile)await act(tile);
        // Enter selects the first playable exact title. Use the keyboard to
        // reach the requested creator when multiple listings share a title.
        else if(active.some(b=>b.id!==a.id && b.name===a.name && pool.includes(b.id))){
          const same=active.filter(b=>b.name===a.name && pool.includes(b.id)).map(b=>b.id);
          const order=await page.locator("#results [data-world]").evaluateAll(nodes=>nodes.map(n=>n.dataset.world));
          const first=order.findIndex(id=>same.includes(id)), target=order.indexOf(a.id);
          assert(first>=0 && target>=first);
          assert.equal(await query.getAttribute("aria-activedescendant"),"result-"+first);
          for(let row=first;row<target;row++)await query.press("ArrowDown");
          assert.equal(await query.getAttribute("aria-activedescendant"),await tile.getAttribute("id"));
          await query.press("Enter");
        }else await query.press("Enter");
      }else{
        // A game lacking touch evidence can still open via a shared link.
        assert(mobile && !touchIds.includes(a.id));
        assert.equal(await tile.count(),0);
        await page.goto(origin+"/#world="+a.id,{waitUntil:"domcontentloaded"});
      }
      await page.locator('#player[data-world="'+a.id+'"]').waitFor();
      await game.waitFor();
      assert(await page.locator("#liveNext").evaluate(e=>e.getBoundingClientRect().right<=innerWidth));
      assert.equal(calls.at(-1),new URL(a.hostedUrl).href);
      await page.locator('#hostedScreen[aria-busy="false"]').waitFor();
      assert.equal(await page.locator("#hosted").getAttribute("aria-label"),a.name);
      assert.equal(await page.locator("#nowPlaying, .hostedFoot, #hostedDetails, #hostedPanel").count(),0);
      assert(await page.locator("#hostedRecovery").isHidden());
      assert(await page.locator("#hostedScreen").evaluate(screen=>
        screen.clientHeight===screen.parentElement.clientHeight && screen.clientWidth===screen.parentElement.clientWidth
      ),"the game should fill the entire player below the header");
      if(mobile && touchIds.includes(a.id) && a.landscape){
        assert.equal(await page.locator("#deviceHint").textContent(),"Rotate phone");
        assert(await page.locator("#deviceHint").isVisible());
        await page.setViewportSize({width:780,height:360});
        assert(await page.locator("#deviceHint").isHidden());
        await page.setViewportSize({width:360,height:780});
      }
      assert.equal(await page.locator("#hostedOriginal").getAttribute("href"),a.url);
      assert(await page.locator("#liveNext").evaluate(e=>document.activeElement===e));
      assert.equal(await page.locator("#liveTitle").textContent(),a.name);
      assert.equal(await page.locator("#screen iframe").count(),0);
      assert.equal(await page.locator("#player").getAttribute("data-world"),a.id);
      if(!mobile)await game.hover();
      await act(game);
      await game.filter({hasText:"1"}).waitFor();
      assert.equal(await game.textContent(),"1",a.name);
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
          return rect.height>=44 && rect.right<=innerWidth && rect.left>=0 && rect.bottom<=innerHeight &&
            b.parentElement.scrollWidth<=b.parentElement.clientWidth;
        }),"touch shortcut must fit in the player");
        await act(shortcut);
        assert.equal(await query.inputValue(),"");
        assert.deepEqual(await rows(),picks.touch);

        await act(page.locator("#tourView"));
        assert.equal(calls.length,before);
        assert.equal(await game.textContent(),"1");
        await openList();
        assert.equal(await query.inputValue(),a.name);
        assert.equal(await page.locator('[data-scope="touch"]').getAttribute("aria-pressed"),"false");
        assert.equal(await page.locator('[data-scope="live"]').getAttribute("aria-pressed"),"false");
        await act(page.locator("#tourView"));
        await page.setViewportSize({width:360,height:780});
      }
      if(!mobile && i===0){
        await page.locator("#liveNext").focus();
        await page.keyboard.press("Escape");
      } else await openList();
      await page.locator("#directory").waitFor();
      assert.equal(await page.locator("#hostedScreen iframe").count(),1);
      assert(await page.locator("#hostedScreen").isHidden());
      assert.equal(await page.locator("#liveTitle").textContent(),a.name);
      assert.equal(await query.inputValue(),a.name);
      if(listed)assert.equal(await tile.getAttribute("aria-current"),"true");
      else assert.equal(await tile.count(),0);
      const prior=calls.length;
      await act(listed?tile:page.locator("#tourView"));
      await game.waitFor();
      assert.equal(calls.length,prior,"Resume reloaded a creator");
      assert.equal(await game.textContent(),"1");
      // A failed launch removes this game from the session’s automatic picks.
      if(i===active.length-1){
        const frameRect=await page.locator("#hostedScreen").boundingBox();
        await page.locator("#hostedScreen > iframe:visible").dispatchEvent("error");
        await page.locator("#hostedRecovery").waitFor();
        assert(await page.locator("#hostedOriginal").isVisible());
        assert.deepEqual(await page.locator("#hostedScreen").boundingBox(),frameRect);
        if(!mobile)await page.locator("#hostedRetry").hover();
        await act(page.locator("#hostedRetry"));
        assert(await page.locator("#hostedRecovery").isHidden());
        await game.filter({hasText:"Play"}).waitFor();
        assert.equal(await page.locator("#hostedScreen iframe").count(),1);
      }
      if(i===0)await checkPlayerHeader();
      await openList();
      if(i===0){
        assert.equal(await query.inputValue(),a.name);
        await act(page.locator("#source"));
        await act(page.locator("#tourView"));
        if(mobile)await openList();
        else {
          await page.locator("#leave").press("Enter");
          await list.press("Enter");
        }
        assert.equal(await page.locator("#source").getAttribute("aria-pressed"),"true");
        assert.equal(await query.inputValue(),a.name);
        await act(page.locator("#source"));
        await query.fill("");
        const scroll=page.locator("#scroll");
        const top=await scroll.evaluate(el=>{el.scrollTop=150;return el.scrollTop;});
        assert(top>0);
        await act(page.locator("#tourView"));
        await openList();
        assert.equal(await scroll.evaluate(el=>el.scrollTop),top);
        await act(page.locator("#tourView"));
        await act(page.locator("#leave"));
        await page.locator("#planet canvas").waitFor();
        await openList();
        assert.equal(await scroll.evaluate(el=>el.scrollTop),top);
        assert.equal(calls.length,prior,"List and globe must keep the active game mounted");
      }
      assert.equal(await stamps(),saved);
    }
    assert.equal(checkedShortcut,mobile && active.some(a=>phone(a.id)==="desktop"));
    const end=Math.max(now,...active.map(a=>validity(a).expires));
    await page.clock.setFixedTime(new Date(end));
    await query.fill("");
    assert.deepEqual(await buttons(),pins.map(g=>g.id).sort(),"expired creators retained play buttons");

    assert.deepEqual(errors,[]);
    console.log(mobile?"Touch":"Desktop","passed",active.length,"mocked creator launches");
  } finally {await context.close();}
}

(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH});
  try {await smoke(browser,false);await smoke(browser,true);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
