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
    return (url.origin+url.pathname==="https://maxmbay.github.io/la2point5/play.html"&&(!url.search||url.searchParams.get("attract")==="1"))||approvals.some(a=>new URL(a.hostedUrl).href===url.href);
  return hostnames.has(url.origin) || assets.has(url.origin);
}

const {probe,prepareProbe,touchGameplay}=require("./gap-inputs.cjs");

async function colors(page,timeout=7000) {
  // Sample the composited screen, not just canvas dimensions. Never persist
  // images or raw creator text in the report. A nonblank view can be a menu.
  const {width,height}=page.viewportSize();
  const cdp=await page.context().newCDPSession(page);
  const {data}=await cdp.send("Page.captureScreenshot",{format:"png",fromSurface:true,optimizeForSpeed:true});
  await cdp.detach();
  return page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=48;c.height=32;ctx.drawImage(image,image.width*.25,image.height*.3,image.width*.5,image.height*.4,0,0,48,32);image.close();
    const p=ctx.getImageData(0,0,48,32).data, values=new Set();
    for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
    return values.size;
  },data);
}

async function inspect(page,game,mobile,row,started) {
  let frame;
  if(game.hostedUrl){
    const box=page.locator("#hostedScreen iframe").first();
    const local=await box.getAttribute("data-mirror",{timeout:13000});
    if(local) {
      if(local!==game.id || (await box.getAttribute("sandbox")).includes("allow-same-origin"))throw Error("wrong mirror");
      frame=await (await box.elementHandle()).contentFrame();
      await frame.locator('meta[name="tt-mirror"]').waitFor({state:"attached",timeout:6500});
      row.delivery="mirror";
    } else {
      const host=page.frameLocator("#hostedScreen iframe").locator("iframe");
      const handle=await host.elementHandle({timeout:12500});
      frame=await handle.contentFrame();
      await frame.waitForURL(url=>url.origin===new URL(game.hostedUrl).origin,
        {waitUntil:"domcontentloaded",timeout:20000});
      row.delivery="creator";
    }
    row.documentMs=Math.round(performance.now()-started);
  } else {
    await page.waitForFunction(id=>performance.getEntriesByName("world-ready").at(-1)?.detail?.id===id &&
      document.querySelector("#loading").hidden,game.id,{timeout:23000});
    const {path,total}=await page.evaluate(()=>performance.getEntriesByName("world-ready").at(-1).detail);
    row.path=path;
    row.playerMs=Math.round(total);
    frame=await (await page.locator("#screen iframe").elementHandle()).contentFrame();
  }
  if(game.hostedUrl)await page.waitForTimeout(1050);
  await prepareProbe(frame,game,mobile).catch(()=>{});
  if(game.id==="35b3b6dcfb42") {
    await frame.locator("#lightButton,#stokeButton").first().waitFor({state:"visible",timeout:5500});
  } else if (await frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>{
    const r=c.getBoundingClientRect();
    return c.width>0 && c.height>0 && r.width>=160 && r.height>=100 &&
      r.left<innerWidth && r.top<innerHeight && r.bottom>0 && r.right>0 && c.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }),null,{timeout:2500}).catch(()=>false)) row.canvasMs=Math.round(performance.now()-started);

  row.input=await probe(frame,game,mobile,(e)=>row.diagnostic={error:e.name,step:e.stack?.split("\n").find(x=>x.includes("device-probes.cjs"))?.match(/device-probes.cjs:\d+/)?.[0]}).catch(()=>"unconfirmed");
  if(row.input!=="confirmed" && game.hostedUrl){
    row.diagnostic??={};
    row.diagnostic.ui=await frame.evaluate(()=>({
      visibleButtons:document.querySelectorAll('button').length,
      hints:[...document.querySelectorAll('button,[role=button]')].filter(x=>x.offsetHeight).slice(0,12).map(x=>(x.innerText||x.ariaLabel||x.id||"").trim().replace(/[^a-z A-Z0-9]/g,"").slice(0,24)),
      length:document.body.innerText.length
    })).catch(()=>null);
  }
  if(mobile && row.input==="confirmed" && touchGameplay.has(game.id))row.touchGameplay=true;
  if(row.input==="confirmed")row.responseMs=Math.round(performance.now()-started);
  if(row.input==="confirmed"){
    const rect=await (await frame.frameElement()).boundingBox();
    const shot=await page.screenshot({type:"jpeg",quality:93,clip:rect,timeout:16000});
    const data=await page.evaluate(async b=>{
      const im=await createImageBitmap(new Blob([Uint8Array.from(atob(b),v=>v.charCodeAt(0))]));
      const c=document.createElement("canvas");c.width=480;c.height=270;c.getContext("2d").drawImage(im,0,0,480,270);
      return c.toDataURL("image/webp",.9).split(",")[1];
    },shot.toString('base64'));for(let i=0;i<data.length;i+=4000)console.log("GAMELA",data.slice(i,i+4000));
  }
  row.colors=await colors(page,24000).catch(()=>null);
  if(row.colors>4)row.nonblankMs=Math.round(performance.now()-started);
  else if(row.colors!==null) {
    await page.waitForTimeout(500);
    row.colors=await colors(page,24000).catch(()=>null);
    if(row.colors>4)row.nonblankMs??=Math.round(performance.now()-started);
  }
  if(!row.input) {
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

// Rapid skip test. Unlike the inspection pass, never wait for a game load,
// change focus, click inside an embed, or use direct links to recover.
// Exercise the real release and actual controls, including the first stop
// again after the lap boundary. This measures selection only.
async function rapid(context,mobile,roster) {
  const page=await context.newPage(), switches=[], seen=new Set();
  const device=mobile?"touch":"desktop";
  const pass=require("../src/device-passes.js")[device];
  const picks=Object.keys(pass);
  roster=new Set([...roster].filter(id=>Object.hasOwn(pass,id) && picks.includes(id)));
  const deadline=Date.now()+45000;
  const selection=async old=>(await page.waitForFunction(previous=>{
    const id=document.querySelector("#player")?.dataset.world;
    return id && id!==previous ? id : false;
  },old,{timeout:16000,polling:10})).jsonValue();
  let first, failure;
  try {
    page.setDefaultTimeout(18000);
    // Read header geometry once while the shell is being parsed. A cold
    // game can block a subsequent locator call on software WebGL.
    await page.addInitScript(()=>{
      if(window!==top)return;
      document.addEventListener("readystatechange",()=>{
        if(document.readyState!=="interactive")return;
        const r=document.querySelector("#liveNext")?.getBoundingClientRect();
        if(r?.width && r.height)window.nextPoint=[r.x+r.width/2,r.y+r.height/2];
      });
    });
    await page.goto(base+"/",{waitUntil:"domcontentloaded"});
    let current=first=await selection("");
    if(!roster.has(first) || (roster.size>1 && first===pins.find(p=>p.credit==="harbin")?.id))
      throw Error("unapproved opener");
    seen.add(current);
    const point=mobile && await page.evaluate(()=>{
      if(window.nextPoint)return window.nextPoint;
      const r=document.querySelector("#liveNext").getBoundingClientRect();
      return [r.x+r.width/2,r.y+r.height/2];
    });
    while((seen.size<roster.size || switches.length<roster.size) && switches.length<2*roster.size && Date.now()<deadline) {
      if(!mobile && switches.length>0 && switches.length<3)await page.waitForTimeout(240);
      const from=current, started=performance.now();
      if(mobile)await page.touchscreen.tap(...point);
      else if(switches.length<3){
        await page.keyboard.down("Tab");
      }else await page.keyboard.press("Tab");
      current=await selection(from);
      if(!roster.has(current))throw Error("unknown selection");
      const ms=Math.round(performance.now()-started);
      if(!mobile && switches.length===2){
        await page.keyboard.up("Tab");
        await page.waitForTimeout(400);
        if(await selection("")!==current)throw Error("moved after release");
      }
      switches.push({from,to:current,ms});
      seen.add(current);
    }
    if(seen.size!==roster.size)throw Error("incomplete lap");
  }catch(error){failure=error.name;throw error;}
  finally{
    console.log("RAPID_SELECTION",JSON.stringify({device,first,failure,expected:roster.size,
      reached:seen.size,missing:[...roster].filter(id=>!seen.has(id)),switches}));
    await page.close().catch(()=>{});
  }
}

async function main(device) {
  const mobile=device==="touch";
  const {chromium}=require(process.env.PLAYWRIGHT_EXECUTABLE_PATH?"playwright-core":"playwright");
  const launch=()=>chromium.launch({executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    args:["--disable-dev-shm-usage","--use-angle=swiftshader","--mute-audio"]});
  const rows=[];
  const record=row=>{
    rows.push(row);
    const entry=JSON.stringify({device,...row});
    console.log("MATRIX_ROW",entry);
    if(process.env.MATRIX_OUT)appendFileSync(process.env.MATRIX_OUT,entry+"\n");
  };
  async function bounded(task,ms) {
    let timer;
    try {
      return await Promise.race([task,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Object.assign(Error("watchdog"),{name:"TimeoutError"})),ms);
      })]);
    } finally {clearTimeout(timer);}
  }
  async function isolated(run,budget) {
    const browser=await launch();
    let context;
    const work=async()=>{
      context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:960,height:540},
        isMobile:mobile,deviceScaleFactor:0.55,hasTouch:mobile,serviceWorkers:"block",permissions:[],acceptDownloads:false});
      await context.routeWebSocket("**/*",socket=>socket.close());
      await context.route("**/*",route=>{
        try{if(permitted(route.request()))return route.continue();}catch{}
        return route.abort();
      });
      await run(context);
    };
    try {await bounded(work(),budget);}
    finally {
      await bounded(browser.close(),1800).catch(()=>{});
    }
  }
  {
    const batch=process.env.MATRIX_IDS?.split(",");
    if(batch && batch.some(id=>!all.has(id)))throw Error("Unknown audit ID");
    const deadline=Date.now()+(batch?670000:555000);
    const roster=new Set(batch||all.keys());
    for(const a of approvals){
      if(!roster.has(a.id))continue;
      const {checked,expires}=validity(a);
      if(Date.now()<checked || Date.now()>=expires) {
        record({id:a.id,outcome:"not-eligible"});roster.delete(a.id);
      }
    }
    if(!batch)await isolated(ctx=>rapid(ctx,mobile,roster),48000).catch(e=>{
      console.log("RAPID_FAILED",device,e.name,e.message.slice(0,80));
      process.exitCode=1;
    });
    // A creator can stall the renderer indefinitely, including during
    // input or screenshot capture. Freeze the result at the per-world
    // deadline, tear down that context, and carry on in a fresh one.
    // Start with the locally pinned releases. Keep a slice for every
    // external target even when a renderer or its dependencies hang.
    const mirrors=new Set(require("../data/creator-mirrors.json").map(m=>m.id));
    const local=id=>mirrors.has(id)||!all.get(id).hostedUrl;
    const order=[...roster].sort((a,b)=>Number(local(b))-Number(local(a)));
    for (const [index,id] of order.entries()) {
      const game=all.get(id);
      const row={id,type:game.hostedUrl?"creator":"pin"};
      const remaining=deadline-Date.now();
      if(remaining<=0){record({...row,outcome:"time-budget"});continue;}
      try {
        await isolated(async context=>{
          const page=await context.newPage();
          if(mobile && game.landscape)await page.setViewportSize({width:844,height:390});
          page.setDefaultTimeout(5500);
          const started=performance.now();
          await page.goto(base+"/#world="+id,{waitUntil:"domcontentloaded",timeout:12000});
          await page.waitForFunction(target=>document.querySelector("#player")?.dataset.world===target,id,{timeout:12000});
          row.action="direct";
          row.selectionMs=Math.round(performance.now()-started);
          await inspect(page,game,mobile,row,started);
        },Math.min(remaining,local(id)?48000:batch?135000:Math.min(14500,Math.max(3000,remaining/(order.length-index)*1.25-500))));
        record({...row});
      } catch(e) {
        const outcome=!row.action?"direct-failed":e.name==="TimeoutError"?"timeout":"unverified";
        record({...row,outcome,reason:e.name});
      }
    }
    if(rows.length!==(batch?.length||all.size) || rows.some(r=>r.outcome==="time-budget"))process.exitCode=1;
    const policy=require("../src/device-passes.js")[device];
    const misses=rows.filter(r=>policy[r.id] && (r.outcome!=="interaction-confirmed" ||
      policy[r.id] !== (r.type==="pin"?"pin":r.delivery))).map(r=>r.id);
    if(misses.length)console.log("::warning::Recheck previously admitted "+device+" games "+misses.join(", "));
    console.log("MATRIX_SUMMARY",JSON.stringify({device,...stats(rows)}));
    if(process.env.GITHUB_STEP_SUMMARY) {
      const table=rows.map(r=>[r.id,r.action,r.outcome,r.playerMs,r.nonblankMs,r.input].map(v=>v??"—").join(" | "));
      appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
        "", "### Real destinations · "+device,
        "Software WebGL. Touch uses emulation. Nonblank samples can include menus. Only explicit state changes confirm input. External hosts may block test traffic.",
        "", "ID | Action | Evidence | Pin ready ms | Nonblank sample ms | Input",
        "---|---|---|---:|---:|---",...table,""].join("\n"));
    }
  }
}
module.exports={all,stats,permitted,colors};
if(require.main===module){
  if(!["desktop","touch"].includes(process.argv[2]))throw Error("Expected desktop or touch");
  main(process.argv[2]).catch(error=>{console.error("MATRIX_ERROR",error.name);process.exitCode=1;});
}
