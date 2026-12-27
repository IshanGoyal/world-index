"use strict";
// A real-world lap against the locally built release. No mocked games, frozen
// dates or successful load-event shortcuts. Third-party launch times and
// read-only input probes are diagnostic, never an authorization to embed.
const {appendFileSync} = require("node:fs");
const {readCreatorSignals}=require("./creator-contract.cjs");
const {lineup} = require("../src/player.js");
const {approvals, validity} = require("../src/hosted.js");
const base = "http://127.0.0.1:8023";
const pins = lineup.filter(g=>!g.disabled);
const all = new Map([...pins,...approvals].map(g=>[g.id,g]));
const hostnames = new Set(approvals.map(g=>new URL(g.hostedUrl).origin));
const assets = new Set(["https://unpkg.com","https://cdn.jsdelivr.net","https://esm.sh",
  "https://fonts.gstatic.com","https://fonts.googleapis.com","https://cdnjs.cloudflare.com"]);
function permitted(request) {
  if (!["GET","HEAD"].includes(request.method())) return false;
  const url = new URL(request.url());
  if (url.origin === base) {
    // An untrusted creator may never use the test as a localhost proxy.
    let caller;
    try { caller=request.frame().url(); }
    catch { return request.isNavigationRequest() && url.pathname==="/"; }
    return !caller || caller==="about:blank" || caller.startsWith(base+"/") || caller==="about:srcdoc";
  }
  if (url.username || url.password || request.resourceType()==="ping") return false;
  if (request.isNavigationRequest())
    return approvals.some(a=>new URL(a.hostedUrl).href===url.href);
  return hostnames.has(url.origin) || assets.has(url.origin);
}

// Scope explicit actions to the approved title. A visible menu, animated
// page, or accepted click by itself does not establish playable input.
const probes = {
  "9da46753e5fd":[/^Fly(?: P)?$/i,/0\s*\/\s*50/],
  "78bda92a7b2b":[/^Ding$/i,/Puzzled/i,/^(Start|Begin shift)$/i],
  "3cea76e8b96a":[/^Explore store$/i,/Store map/i],
  "521b762c406f":[/^Map(?: \(M\))?$/i,/NOT VISITED|LANDMARKS/i,/^Play$/i],
  "437cab632505":[/^Bike$/i,/\bWalk\b/i,/^Explore Solo$/i],
  "757edc90a387":[/^Walk(?: tap to switch)?$/i,/Run\s+tap to switch/i,/^Play$/i],
  "27700db72d06":[/^(?:3 )?Practice$/i,/SIMULATED BOSS HEALTH/i,/^Begin preparations$/i],
  "19db5f93604c":[/^Open the map$/i,/Destinations|Resume ride/i,/^Ride$/i],
  "ad68fceb7beb":[/^Map and places$/i,/Ride from here/i,/^Start riding$/i],
  "ec06ea8e9719":[/^Soar$/i,/THERMAL ASSIST/i,/^Free flight$/i]
};
const starts = {
  "0edb36d819f1":/^Play$/i,"a823bd2c501a":/^Play$/i,"8d4664dc526e":/^Play$/i,
  "dcd5e1c8caad":/^Drive\s*→?$/i,"dcbb67c3c4d1":/^Start(?: race)?$/i,
  "973a4e308ee5":/^Start shift$/i,"e3a013f0e138":/^Play early with reduced detail$/i,
  "c81cd424aab1":/^Play$/i
};
async function probe(frame, game, mobile) {
  const act = el=>mobile?el.tap({timeout:2200}):el.click({timeout:2200});
  const click = name=>act(frame.getByRole("button",{name}).first());
  const changed = sel=>frame.locator(sel).first().waitFor({state:"visible",timeout:2600});
  switch (game.credit) {
    case "madrid":
      if (mobile) {
        const alt=frame.locator("#alt");
        if (Number(await alt.innerText())!==0) return "unknown";
        await act(frame.locator("#tFlip"));
        await alt.filter({hasNotText:/^0(?:\.0)?$/}).waitFor({timeout:2600});
      } else {
        await act(frame.locator("#btnWing"));
        await changed('#btnWing[aria-pressed="true"]');
      }
      break;
    case "oakland":
      if (mobile) { await act(frame.locator("#touchAct")); return "sent-only"; }
      await click(/^C Planning$/);
      await frame.getByRole("button",{name:"C Cab view"}).waitFor({timeout:2500});
      break;
    case "harbin":
      if (mobile) {
        await click(/^Jump$/);
        await frame.waitForFunction(()=>window.__game?.jumpY>0,null,{timeout:2500});
      } else {
        await act(frame.getByLabel("东林漫游游戏画面"));
        await frame.page().keyboard.press("t");
        await frame.getByText("17:35",{exact:true}).waitFor({timeout:2500});
      }
      break;
    case "san-francisco": {
      const badge=frame.locator("#pilot-badge strong");
      const previous=await badge.textContent();
      if(!/^(Pro|Junior)$/.test(previous))return "unknown";
      await act(frame.locator('#shortcuts button[data-action="pilot"]'));
      await badge.filter({hasText:previous==="Pro"?/^Junior$/:/^Pro$/}).waitFor({timeout:2500});
      break;
    }
    case "hong-kong":
      if(mobile)await act(frame.locator("#tNvg"));
      else await frame.locator("#app canvas").press("n");
      await frame.locator("#nvg.on").waitFor({state:"attached",timeout:2500});
      break;
    default: {
      const spec=probes[game.id];
      const start=starts[game.id]||spec?.[2];
      if(start && await frame.getByRole("button",{name:start}).first().isVisible())await click(start);
      if(!spec)return start?"launch-only":"unknown";
      const [button,response]=spec;
      if(response.test(await frame.locator("body").innerText()))return "unknown";
      await click(button);
      await frame.waitForFunction(({source,flags})=>new RegExp(source,flags).test(document.body.innerText),
        {source:response.source,flags:response.flags},{timeout:2500});
    }
  }
  return "confirmed";
}

async function colors(page) {
  // Sample the composited screen, not just canvas dimensions. Never persist
  // images or raw creator text in the report. A nonblank view can be a menu.
  const {width,height}=page.viewportSize();
  const shot=await page.screenshot({type:"png",timeout:7000,clip:{
    x:Math.floor(width*.25),y:Math.floor(height*.3),width:Math.floor(width*.5),height:Math.floor(height*.4)
  }});
  return page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=48;c.height=32;ctx.drawImage(image,0,0,48,32);image.close();
    const p=ctx.getImageData(0,0,48,32).data, values=new Set();
    for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
    return values.size;
  },shot.toString("base64"));
}

async function inspect(page,game,mobile,row,started) {
  let frame;
  if(game.hostedUrl){
    const host=page.frameLocator("#hostedScreen iframe").locator("iframe");
    const handle=await host.elementHandle({timeout:2500});
    frame=await handle.contentFrame();
    await frame.waitForURL(url=>url.origin===new URL(game.hostedUrl).origin,
      {waitUntil:"domcontentloaded",timeout:8000});
    row.documentMs=Math.round(performance.now()-started);
  } else {
    await page.waitForFunction(id=>performance.getEntriesByName("world-ready").at(-1)?.detail?.id===id &&
      document.querySelector("#loading").hidden,game.id,{timeout:23000});
    const {path,total}=await page.evaluate(()=>performance.getEntriesByName("world-ready").at(-1).detail);
    row.path=path;
    row.playerMs=Math.round(total);
    frame=await (await page.locator("#screen iframe").elementHandle()).contentFrame();
  }
  await frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>{
    const r=c.getBoundingClientRect();
    return c.width>0 && c.height>0 && r.width>=160 && r.height>=100 &&
      r.left<innerWidth && r.top<innerHeight && r.bottom>0 && r.right>0 && c.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }),null,{timeout:6500});
  row.canvasMs=Math.round(performance.now()-started);
  row.colors=await colors(page).catch(()=>null);
  if(row.colors<=4)await page.waitForTimeout(950);
  else row.nonblankMs=Math.round(performance.now()-started);
  row.input=await probe(frame,game,mobile).catch(()=>"unconfirmed");
  if(row.input==="confirmed")row.responseMs=Math.round(performance.now()-started);
  if(!row.nonblankMs) {
    row.colors=await colors(page).catch(()=>null);
    if(row.colors>4)row.nonblankMs??=Math.round(performance.now()-started);
  }
  if(game.hostedUrl) {
    const hint=await frame.evaluate(readCreatorSignals).catch(()=>null);
    if(hint)row.creatorReport=hint;
  }
  if(await page.locator("#player").getAttribute("data-world")!==game.id)throw Error("stale");
  row.outcome=row.colors==null?"capture-timeout":row.colors<=4?"blank-sample":row.input==="confirmed"?"interaction-confirmed":"render-only";
}

function stats(rows) {
  const latency=rows.filter(r=>r.outcome==="interaction-confirmed" && ["Tab","tap"].includes(r.action) &&
    Number.isFinite(r.playerMs)).map(r=>r.playerMs).sort((a,b)=>a-b);
  return {expected:all.size,selected:new Set(rows.filter(r=>r.action).map(r=>r.id)).size,
    verified:rows.filter(r=>r.outcome==="interaction-confirmed").length,
    // Restricted subset. Never mix unverified external loads into this number.
    confirmedPinSwitches:latency.length,confirmedPinP50Ms:latency.length?
      (latency[Math.floor((latency.length-1)/2)]+latency[Math.floor(latency.length/2)])/2:null,
    confirmedPinUnder200:latency.filter(x=>x<200).length};
}

async function main(device) {
  const mobile=device==="touch";
  const {chromium}=require(process.env.PLAYWRIGHT_EXECUTABLE_PATH?"playwright-core":"playwright");
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    args:["--use-angle=swiftshader","--mute-audio"]});
  const rows=[];
  const record=row=>{
    rows.push(row);
    const entry=JSON.stringify({device,...row});
    console.log("MATRIX_ROW",entry);
    if(process.env.MATRIX_OUT)appendFileSync(process.env.MATRIX_OUT,entry+"\n");
  };
  try{
    const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},
      isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",permissions:[],acceptDownloads:false});
    await context.routeWebSocket("**/*",socket=>socket.close());
    await context.route("**/*",route=>{
      try{if(permitted(route.request()))return route.continue();}catch{}
      return route.abort();
    });
    let page;
    const deadline=Date.now()+480000;
    const roster=new Set(all.keys());
    for(const a of approvals){
      const {checked,expires}=validity(a);
      if(Date.now()<checked || Date.now()>=expires) {
        record({id:a.id,outcome:"not-eligible"});roster.delete(a.id);
      }
    }
    let current, direct=true, failures=0;
    while (roster.size && Date.now()<deadline) {
      let started=performance.now(), action=direct?"direct":mobile?"tap":"Tab";
      const intended=roster.values().next().value;
      try {
        if (direct) {
          if(page)await page.close().catch(()=>{});
          page=await context.newPage();
          page.setDefaultTimeout(5500);
          started=performance.now();
          await page.goto(base+"/#world="+intended,{waitUntil:"domcontentloaded",timeout:15000});
        } else {
          await page.evaluate(()=>{performance.clearMeasures("world-ready");performance.clearMeasures("creator-frame-load")});
          started=performance.now();
          if(mobile)await page.locator("#liveNext").tap({timeout:8000});
          else await page.keyboard.press("Tab");
        }
        const wait=()=>page.waitForFunction(({old,target})=>{
          const id=document.querySelector("#player")?.dataset.world;
          return id && (target ? id===target : id!==old);
        },{old:current||"",target:direct?intended:null},{timeout:direct?12000:4500});
        try {await wait();}catch {
          if(direct || mobile)throw Error("selection");
          // A creator may consume Tab. Keep this out of the Tab latency series.
          action="next-fallback";started=performance.now();
          await page.locator("#liveNext").click();await wait();
        }
        const id=await page.locator("#player").getAttribute("data-world");
        if(!roster.has(id) || direct && id!==intended)throw Error("selection");
        current=id;roster.delete(id);direct=failures>=2;
        const game=all.get(id);
        const row={id,action,type:game.hostedUrl?"creator":"pin",selectionMs:Math.round(performance.now()-started)};
        try{await inspect(page,game,mobile,row,started);}
        catch(error){row.outcome=error.name==="TimeoutError"?"timeout":"unverified";}
        record(row);
      }catch(e){
        if(direct){record({id:intended,outcome:"direct-failed",reason:e.name});roster.delete(intended);}
        else {failures++; console.log("MATRIX_SWITCH_FAILED",device,current,e.name);}
        direct=true;current=null;
      }
    }
    for(const id of roster)record({id,outcome:"time-budget"});
    console.log("MATRIX_SUMMARY",JSON.stringify({device,...stats(rows)}));
    if(process.env.GITHUB_STEP_SUMMARY) {
      const table=rows.map(r=>[r.id,r.action,r.outcome,r.playerMs,r.nonblankMs,r.input].map(v=>v??"—").join(" | "));
      appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
        "", "### Real destinations · "+device,
        "Software WebGL. Touch uses emulation. Nonblank samples can include menus. Only explicit state changes confirm input. External hosts may block test traffic.",
        "", "ID | Action | Evidence | Pin ready ms | Nonblank sample ms | Input",
        "---|---|---|---:|---:|---",...table,""].join("\n"));
    }
  }finally{await browser.close();}
}
module.exports={all,stats,permitted};
if(require.main===module){
  if(!["desktop","touch"].includes(process.argv[2]))throw Error("Expected desktop or touch");
  main(process.argv[2]).catch(error=>{console.error("MATRIX_ERROR",error.name);process.exitCode=1;});
}
