"use strict";

// Manual, bounded read-only comparison. Serve the shell from disk and keep
// the creator URLs, approval clock, frame policies and control probes real.
const assert=require("node:assert/strict");
const {join}=require("node:path");
const {existsSync}=require("node:fs");
const {approvals,validity,unavailable}=require("../src/hosted.js");
const picks=require("../src/tour-picks.js");
const passes=require("../src/device-passes.js");
const {permitted,colors}=require("./matrix-browser.cjs");
const {probe}=require("./device-probes.cjs");
const base="http://127.0.0.1:8023";
const root=join(__dirname,"..");
const opener="ea7dbffeecda";
const destinations=["91d6ec148314","a7597db7f759","6c67e2ca5074","9223373b6de0"];
const sample=[opener,...destinations.filter(id=>!process.argv[5] || process.argv[5]===id)];
const games=new Map(approvals.filter(g=>sample.includes(g.id)).map(g=>[g.id,g]));
const addresses=new Map([...games.values()].map(g=>[new URL(g.hostedUrl).href,g.id]));
const origins=new Set([...addresses.keys()].map(url=>new URL(url).origin));
const otherCreators=new Set(approvals.map(a=>new URL(a.hostedUrl).origin).filter(site=>!origins.has(site)));
const now=()=>performance.now();

function checkSample(device){
  for(const id of sample){
    const game=games.get(id);
    assert(game && picks[device].includes(id) && passes[device][id]==="creator",id+" is outside the creator shuffle");
    const {checked,expires}=validity(game);
    assert(Date.now()>=checked && Date.now()<expires && !unavailable(game.hostedUrl) && !game.mirrorOnly,id+" is unavailable");
  }
}

async function lap(browser,device,preload){
  const mobile=device==="touch";
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},
    isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",acceptDownloads:false});
  const docs=new Map(), visited=[];
  try {
    await context.addInitScript(origin=>{
      if(window.speechSynthesis)Object.defineProperty(window.speechSynthesis,"speak",{value:()=>{}});
      if(self===top && location.origin===origin){
        // Deterministic draw and automation exemption only on the local player.
        Math.random=()=>0;
        Object.defineProperty(navigator,"webdriver",{value:false});
        // Host cadence describes the browser's ability to present frames.
        // No game frame rate or GPU utilization is inferred from it.
        const samples=[];
        function measure(time){
          samples.push(time);
          if(samples.length>600)samples.shift();
          requestAnimationFrame(measure);
        }
        requestAnimationFrame(measure);
        window.readCadence=()=>{
          const last=samples.filter(value=>value>=performance.now()-2000);
          const gaps=last.slice(1).map((value,i)=>value-last[i]);
          return gaps.length?{mean:Math.round((last.at(-1)-last[0])/gaps.length),worst:Math.round(Math.max(...gaps))}:null;
        };
      }else if(self!==top && location.protocol==="https:"){
        // Record only timestamps of real input. Do not synthesize controls
        // or change creator state, and never collect typed values.
        for(const event of ["pointerdown","keydown","click"]){
          addEventListener(event,e=>{
            if(e.isTrusted)performance.mark("tour-check-"+event);
          },{capture:true,passive:true});
        }
      }
    },base);
    await context.routeWebSocket("**/*",socket=>socket.close());
    await context.route("**/*",async route=>{
      const req=route.request(),url=new URL(req.url());
      if(!permitted(req))return route.abort();
      if(url.origin===base){
        if(url.pathname==="/src/tour-picks.js")return route.fulfill({contentType:"text/javascript",
          body:"const TourPicks="+JSON.stringify({desktop:sample,touch:sample,arcade:[]})+";"});
        if(url.pathname!=="/" && !/^\/(src|play|data|assets)\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(url.pathname))return route.abort();
        const path=join(root,url.pathname==="/"?"/index.html":url.pathname);
        return existsSync(path)?route.fulfill({path}):route.abort();
      }
      if(req.isNavigationRequest()){
        const id=addresses.get(url.href);
        // A discarded preload can be requested again on foreground launch.
        // Block the next lap and never retry a destination more than once.
        const prior=docs.get(id);
        if(!id || prior && (prior.first!=null || visited.includes(id) && visited.at(-1)!==id))return route.abort();
        docs.set(id,{at:now(),req,first:prior?.at});
      }else if(req.resourceType()==="media" || otherCreators.has(url.origin))return route.abort();
      return route.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    page.on("response",r=>{
      const doc=docs.get(addresses.get(r.url()));
      if(doc && r.request()===doc.req)doc.status=r.status();
    });
    page.on("requestfailed",req=>{
      const doc=docs.get(addresses.get(req.url()));
      if(doc && doc.req===req)doc.error=req.failure()?.errorText;
    });
    await page.goto(base+"/#directory",{waitUntil:"domcontentloaded"});
    const pref=page.locator("#preloadNext");
    console.log("PROFILE",JSON.stringify({device,preload,...await page.evaluate(()=>({
      memory:navigator.deviceMemory,cores:navigator.hardwareConcurrency,network:navigator.connection?.effectiveType,
      offered:!document.getElementById("preloadOption").hidden
    }))}));
    assert(await pref.isVisible(),"This browser does not currently qualify for preloading");
    assert(await pref.isChecked(),"default disabled");
    if(!preload)await pref.uncheck();
    const next=page.locator("#liveNext");
    const current=()=>page.locator("#player").getAttribute("data-world");
    // The first real world seeds the lap. It is never counted as a switch.
    await page.goto("about:blank");
    await page.goto(base+"/#world="+opener,{waitUntil:"domcontentloaded"});
    assert.equal(await pref.isChecked(),preload);
    for(let index=0;index<sample.length;index++){
      let start=now(),before,pressure;
      if(index){
        await page.waitForTimeout(5000);
        pressure=await page.evaluate(()=>({
          cadence:window.readCadence(),decision:performance.getEntriesByName("creator-preload").at(-1)?.detail
        }));
        before=await page.locator("#hostedScreen > iframe[data-standby]").elementHandles();
        const point=await next.boundingBox();
        if(!mobile)await next.focus();
        start=now();
        if(mobile)await page.touchscreen.tap(point.x+point.width/2,point.y+point.height/2);
        else await page.keyboard.press("Tab");
      }
      const id=await current(),game=games.get(id);
      assert(game && !visited.includes(id),"unexpected selection "+id);
      visited.push(id);
      const elapsed=()=>Math.round(now()-start);
      const row={device,preload,id,name:game.name,action:index?(mobile?"tap":"Tab"):"opener"};
      if(index){
        row.selectionMs=elapsed();
        row.priorCadence=pressure.cadence;
        if(pressure.decision?.id===id)row.preloadDecision=pressure.decision;
      }
      try {
        if(index)row.reused=!!before[0] && await before[0].evaluate(b=>b.isConnected && !b.inert && !b.hasAttribute("data-standby"));
        const shell=page.frameLocator("#hostedScreen > iframe:not([inert])");
        const frame=await (await shell.locator("iframe").elementHandle()).contentFrame();
        await frame.waitForURL(new URL(game.hostedUrl).href,{waitUntil:"domcontentloaded",timeout:18000});
        row.documentMs=elapsed();
        await page.waitForFunction(()=>{
          const loader=document.querySelector("#hostedLoader");
          return loader.hidden || loader.inert;
        });
        await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
        row.uncoveredMs=elapsed();
        const doc=docs.get(id);
        assert(doc?.status===200 && frame.url()===new URL(game.hostedUrl).href,"creator navigation failed");
        let error;
        const input=await probe(frame,game,mobile,e=>{error=e.name;});
        const response=elapsed();
        const inputs=await frame.evaluate(()=>performance.getEntriesByType("mark")
          .filter(e=>e.name.startsWith("tour-check-"))
          .map(e=>[e.name.slice(11),performance.timeOrigin+e.startTime]));
        row.inputs=inputs.map(([event,time])=>[event,Math.round(time-performance.timeOrigin-start)]);
        row.colors=await colors(page,7000).catch(()=>null);
        assert.equal(await current(),id);
        if(input==="confirmed" && row.colors>4 && !frame.isDetached())row.responseMs=response;
        else {
          row.miss=error||input;
          row.diagnostics=await frame.evaluate(()=>({
            canvases:document.querySelectorAll("canvas").length,
            buttons:[...document.querySelectorAll("button")].filter(b=>b.offsetWidth).length,
            startRun:[...document.querySelectorAll("button")].some(b=>b.offsetWidth && /^Start run$/i.test(b.innerText.trim())),
            graphicsError:/WebGL.*(?:error|failed|not available|unsupported)/i.test(document.body.innerText)
          }));
        }
      } catch(e) {row.miss=e.name;}
      const doc=docs.get(id);
      if(doc){
        if(index)row.requestMs=Math.round(doc.at-start);
        if(doc.first!=null)row.discardedRequestMs=Math.round(doc.first-start);
        row.http=doc.status;
        if(doc.error)row.networkError=doc.error;
      }
      row.path=await page.evaluate(id=>{
        const info=performance.getEntriesByName("creator-frame-load").at(-1)?.detail;
        return info?.id===id?info.path:"pending";
      },id);
      console.log("WORLD",JSON.stringify(row));
    }
    return visited;
  } finally {await context.close();}
}

async function main(){
  const [flag,device,mode]=process.argv.slice(2);
  assert(flag==="--live" && ["desktop","touch"].includes(device) && ["on","off","both"].includes(mode) && sample.length>1,
    "usage: node tests/preload-live.cjs --live desktop|touch on|off|both [sample-id]");
  checkSample(device);
  const {chromium}=require(process.env.PLAYWRIGHT_EXECUTABLE_PATH?"playwright-core":"playwright");
  const browser=await chromium.launch({headless:true,chromiumSandbox:true,executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    args:["--disable-background-networking","--mute-audio","--disable-speech-synthesis"]});
  try {
    const first=device==="desktop";
    let order;
    for(const preload of mode==="both"?[first,!first]:[mode==="on"]){
      const route=await lap(browser,device,preload);
      if(order)assert.deepEqual(route,order);
      order=route;
    }
  } finally {await browser.close();}
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
