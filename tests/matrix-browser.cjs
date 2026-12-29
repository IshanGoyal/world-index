"use strict";
// A real-world lap against the locally built release. No mocked games, frozen
// dates or successful load-event shortcuts. Third-party launch times and
// read-only input probes are diagnostic, never an authorization to embed.
const {appendFileSync,readFileSync} = require("node:fs");
const {join} = require("node:path");
const assert = require("node:assert/strict");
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

const {probe,prepareProbe,touchGameplay}=require("./device-probes.cjs");

// These probes wait for the game's own live HUD/control. Others depend
// on a rendered canvas for targeting, so leave their existing order intact.
const hudControls=new Set([
  "9da46753e5fd","47990716abb4","91d6ec148314","34ff8537d734",
  "19db5f93604c","a7597db7f759","ad68fceb7beb","6c67e2ca5074",
  "ea7dbffeecda","07e0b6a6285e","18ba18bc42fe","62bf2fd44375"
]);

async function colors(page,timeout=7000) {
  // Sample the composited screen, not just canvas dimensions. Never persist
  // images or raw creator text in the report. A nonblank view can be a menu.
  const {width,height}=page.viewportSize();
  const shot=await page.screenshot({type:"png",timeout,clip:{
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

async function inspect(page,game,mobile,row,started,control=probe,{parallelCanvas=false}={}) {
  row.auditStage="frame";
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
      const handle=await host.elementHandle({timeout:4000});
      frame=await handle.contentFrame();
      await frame.waitForURL(url=>url.origin===new URL(game.hostedUrl).origin,
        {waitUntil:"domcontentloaded",timeout:8000});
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
  row.auditStage="prepare";
  await prepareProbe(frame,game,mobile).catch(()=>{});
  // A canvas timestamp is a diagnostic. For controls which wait for their
  // own HUD, the optional 2.5 s canvas probe must not delay the first input.
  // Other games need the canvas for input targeting.
  row.auditStage="canvas";
  if(game.id==="35b3b6dcfb42") {
    await frame.locator("#lightButton,#stokeButton").first().waitFor({state:"visible",timeout:5500});
  } else {
    const canvas=frame.waitForFunction(()=>[...document.querySelectorAll("canvas")].some(c=>{
      const r=c.getBoundingClientRect();
      return c.width>0 && c.height>0 && r.width>=160 && r.height>=100 &&
        r.left<innerWidth && r.top<innerHeight && r.bottom>0 && r.right>0 && c.checkVisibility({opacityProperty:true,visibilityProperty:true});
    }),null,{timeout:2500}).then(async handle=>{
      // A late diagnostic cannot delay or mutate a finished HUD result.
      if(row.auditStage)row.canvasMs=Math.round(performance.now()-started);
      await handle.dispose();
    }).catch(()=>{});
    if(!parallelCanvas)await canvas;
  }

  row.auditStage="input";
  row.probeStartMs=Math.round(performance.now()-started);
  row.input=await control(frame,game,mobile).catch(()=>"unconfirmed");
  if(mobile && row.input==="confirmed" && touchGameplay.has(game.id))row.touchGameplay=true;
  if(row.input==="confirmed")row.responseMs=Math.round(performance.now()-started);
  row.auditStage="capture";
  row.colors=await colors(page,24000).catch(()=>null);
  if(row.colors>4)row.nonblankMs=Math.round(performance.now()-started);
  else if(row.colors!==null) {
    await page.waitForTimeout(500);
    row.colors=await colors(page,24000).catch(()=>null);
    if(row.colors>4)row.nonblankMs??=Math.round(performance.now()-started);
  }
  row.auditStage="validation";
  if(game.hostedUrl) {
    const hint=await frame.evaluate(readCreatorSignals).catch(()=>null);
    if(hint)row.creatorReport=hint;
  }
  if(await page.locator("#player").getAttribute("data-world")!==game.id)throw Error("stale");
  row.outcome=row.colors==null?"capture-timeout":row.colors<=4?"blank-sample":row.input==="confirmed"?"interaction-confirmed":"render-only";
  if(row.outcome==="capture-timeout")row.timeoutStage="capture";
  delete row.auditStage;
}

// Freeze evidence before browser.close(). Closing a page also rejects pending
// input and screenshot promises, which can overwrite the stage that timed out.
function failedAttempt({auditStage:phase,...sample},error){
  const timedOut=error.name==="TimeoutError";
  const outcome=!sample.action?"direct-failed":!timedOut?"unverified":
    phase==="capture"?"capture-timeout":"timeout";
  if(timedOut)sample.timeoutStage=phase;
  return {...sample,outcome,reason:error.name};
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
  const picks=require("../src/tour-picks.js")[device];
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
    await page.goto(base+"/#play",{waitUntil:"domcontentloaded"});
    let current=first=await selection("");
    if(!roster.has(first))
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
      if(seen.has(current) && seen.size<roster.size)throw Error("early repeat");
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

// The source roster retains historical approvals. Only a full release audit
// can account for them via the built files instead of a direct launch.
function auditRoster(batch,read=path=>readFileSync(join(__dirname,"../dist",path),"utf8")) {
  if(batch && batch.some(id=>!all.has(id)))throw Error("Unknown audit ID");
  const roster=new Set(batch||all.keys()), retiredRows=[];
  if(batch)return {roster,retiredRows};
  const {retired}=require("../scripts/world-export.cjs");
  for(const path of ["data/catalog.js","data/play-catalog.js","src/hosted-list.js",
    "src/device-passes.js","src/tour-picks.js"]){
    const published=read(path);
    assert(published.trim(),path+" is empty");
    for(const id of retired)assert(!published.includes(id),"Retired world "+id+" in "+path);
  }
  for(const id of retired){
    if(roster.delete(id))retiredRows.push({id,outcome:"retired"});
  }
  return {roster,retiredRows};
}

// Partition the stable source order before filtering expiry. All runners
// must agree on membership even if a creator expires during the audit.
function partition(batch,part) {
  if (part === undefined) return new Set(batch || all.keys());
  assert(!batch && ["1","2","3"].includes(part),"Invalid release audit partition");
  return new Set([...all.keys()].filter((_,i)=>i%3===Number(part)-1));
}

// Leave time for launching and closing each isolated browser. A stall
// early in the queue must not borrow from the final destinations.
function externalBudget(remaining,count){
  return Math.max(1,Math.min(14500,Math.floor(remaining/count)-1200));
}

async function main(device) {
  // The three intake-only controls require their exact reviewed URL and
  // the same document before and after the action. Never repeat a click.
  const {intakeControl,exercise}=require("../scripts/creator-review.cjs");
  async function control(frame,game,mobile){
    const known={...game,known:true};
    const action=intakeControl(known,mobile);
    if(!action || action==="pedal")return probe(frame,game,mobile);
    if(frame.url()!==game.hostedUrl)return "unconfirmed";
    const original=await frame.evaluateHandle(()=>document);
    try {
      const changed=await exercise(frame,known,mobile);
      return changed && !frame.isDetached() && frame.url()===game.hostedUrl &&
        await original.evaluate(d=>d===document) ? "confirmed":"unconfirmed";
    } finally {await original.dispose();}
  }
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
  async function isolated(run,budget,row) {
    const browser=await launch();
    let context;
    const work=async()=>{
      context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},
        isMobile:mobile,deviceScaleFactor:1,hasTouch:mobile,serviceWorkers:"block",permissions:[],acceptDownloads:false});
      await context.routeWebSocket("**/*",socket=>socket.close());
      await context.route("**/*",route=>{
        try{if(permitted(route.request()))return route.continue();}catch{}
        return route.abort();
      });
      await run(context);
    };
    try {await bounded(work(),budget);return row;}
    catch(error){
      if(!row)throw error;
      return failedAttempt(row,error);
    }
    finally {
      await bounded(browser.close(),1800).catch(()=>{});
    }
  }
  {
    const batch=process.env.MATRIX_IDS?.split(",");
    const {roster,retiredRows}=auditRoster(batch);
    const part=process.env.MATRIX_PART;
    const assigned=partition(batch,part);
    for(const row of retiredRows)if(assigned.has(row.id))record(row);
    const deadline=Date.now()+(batch?670000:555000);
    for(const a of approvals){
      if(!roster.has(a.id))continue;
      const {checked,expires}=validity(a);
      if(Date.now()<checked || Date.now()>=expires) {
        if(assigned.has(a.id))record({id:a.id,outcome:"not-eligible"});
        roster.delete(a.id);
      }
    }
    if(!batch && (!part || part==="1"))await isolated(ctx=>rapid(ctx,mobile,roster),48000).catch(e=>{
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
    const order=[...roster].filter(id=>assigned.has(id)).sort((a,b)=>Number(local(b))-Number(local(a)));
    for (const [index,id] of order.entries()) {
      const game=all.get(id);
      const row={id,type:game.hostedUrl?"creator":"pin",auditStage:"selection"};
      const remaining=deadline-Date.now();
      if(remaining<=0){record({id,type:row.type,outcome:"time-budget"});continue;}
      try {
        const budget=local(id)?48000:batch?70000:externalBudget(remaining,order.length-index);
        const result=await isolated(async context=>{
          const page=await context.newPage();
          if(mobile && game.landscape)await page.setViewportSize({width:844,height:390});
          page.setDefaultTimeout(5500);
          const started=performance.now();
          await page.goto(base+"/#world="+id,{waitUntil:"domcontentloaded",timeout:12000});
          await page.waitForFunction(target=>document.querySelector("#player")?.dataset.world===target,id,{timeout:12000});
          row.action="direct";
          row.selectionMs=Math.round(performance.now()-started);
          const hud=hudControls.has(id);
          await inspect(page,game,mobile,row,started,hud?control:probe,{parallelCanvas:hud});
        },Math.min(remaining,budget),row);
        record(result);
      } catch(e) {
        record(failedAttempt(row,e));
      }
    }
    const covered=new Set(rows.map(r=>r.id));
    if(rows.length!==assigned.size || [...assigned].some(id=>!covered.has(id)) ||
       rows.some(r=>r.outcome==="time-budget"))process.exitCode=1;
    const policy=require("../src/device-passes.js")[device];
    const misses=rows.filter(r=>r.outcome!=="retired" && policy[r.id] && (r.outcome!=="interaction-confirmed" ||
      policy[r.id] !== (r.type==="pin"?"pin":r.delivery))).map(r=>r.id);
    if(misses.length)console.log("::warning::Recheck previously admitted "+device+" games "+misses.join(", "));
    const timeouts={};
    for(const {timeoutStage:s} of rows)if(s)timeouts[s]=(timeouts[s]||0)+1;
    console.log("MATRIX_SUMMARY",JSON.stringify({device,...stats(rows),expected:assigned.size,part,retired:rows.filter(r=>r.outcome==="retired").length,timeouts}));
    if(process.env.GITHUB_STEP_SUMMARY) {
      const table=rows.map(r=>[r.id,r.action,r.outcome,r.timeoutStage,r.playerMs,r.nonblankMs,r.input].map(v=>v??"").join(" | "));
      appendFileSync(process.env.GITHUB_STEP_SUMMARY,[
        "", "### Real destinations · "+device,
        "Software WebGL. Touch uses emulation. Nonblank samples can include menus. Only explicit state changes confirm input. External hosts may block test traffic.",
        "", "ID | Action | Evidence | Timeout stage | Pin ready ms | Nonblank sample ms | Input",
        "---|---|---|---|---:|---:|---",...table,""].join("\n"));
    }
  }
}
module.exports={externalBudget,partition,all,stats,permitted,colors,inspect,hudControls,auditRoster,failedAttempt};
if(require.main===module){
  if(!["desktop","touch"].includes(process.argv[2]))throw Error("Expected desktop or touch");
  main(process.argv[2]).catch(error=>{console.error("MATRIX_ERROR",error.name);process.exitCode=1;});
}
