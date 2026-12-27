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

const {probe,prepareProbe,touchGameplay}=require("./device-probes.cjs");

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

  const title=game.id, name=title+(mobile?"m":"d"), shell=frame.url();
  const hud=async()=>String(await frame.locator("body").innerText({timeout:66000})).replace(/\s+/g," ").trim();
  const tools=async()=>frame.evaluate(()=>[...document.querySelectorAll("button,[role=button],[data-speed],[aria-label], [id*=stick i]")].filter(e=>e.getBoundingClientRect().width>0).slice(0,35).map(e=>[e.id,(e.getAttribute("aria-label")||e.textContent||'').trim().slice(0,25)]));
  const wait=async ms=>page.waitForTimeout(ms);
  const note=async key=>console.log("STATUS",name,key,JSON.stringify([String((await hud()).slice(0,1050)),await tools()]).replace(/::/g,"--"));
  async function still(tag){
    const clip=await page.locator("#hostedScreen").boundingBox();
    const img=await page.screenshot({type:"jpeg",quality:74,timeout:66000,clip});
    const [base64,colors]=await page.evaluate(async b=>{
      const image=await createImageBitmap(new Blob([Uint8Array.from(atob(b),ch=>ch.charCodeAt())]));
      const c=document.createElement('canvas'),ctx=c.getContext("2d");
      const factor=Math.min(1,790/Math.max(image.width,image.height));
      c.width=image.width*factor;c.height=image.height*factor;ctx.drawImage(image,0,0,c.width,c.height);image.close();
      const p=ctx.getImageData(c.width*.25,c.height*.30,c.width*.5,c.height*.4).data,values=new Set();
      for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
      return [c.toDataURL("image/jpeg",.82).split(",")[1],values.size];
    },img.toString("base64"));
    for(let i=0;i<base64.length;i+=3500)console.log("STILL",name,tag,base64.slice(i,i+3500));
    return colors
  }
  const safe=async()=>shell===frame.url()&&!await frame.locator('form:visible,input[type=password]:visible,textarea:visible').count()&&!/captcha|verify you are human|access denied|account required|terms of service/i.test(await hud());
  const pick=async(pattern,optional=true)=>{
    const b=typeof pattern==="string"?frame.locator(pattern).first():frame.getByRole("button",{name:pattern}).first();
    if(!optional)await b.waitFor({state:"visible",timeout:13000});
    if(!await b.isVisible()||!await safe()||!await b.evaluate(e=>!e.closest('form,a,input,[form]')))return false;
    if(mobile)await b.tap({timeout:6400});else await b.click({timeout:6400});
    await wait(950);return true;
  };
  const keyboard=async k=>{if(mobile||!await safe())throw Error("skip input");const h=await frame.frameElement();await h.focus();await h.dispose();await page.keyboard.press(k,{delay:100})};
  const visibleHUD=async re=>{
    const target=frame.getByText(re).first();
    await target.waitFor({state:"visible",timeout:10500});
    return true
  };
  const scene=()=>frame.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>{const b=c.getBoundingClientRect();return b.width>125&&b.height>108&&c.checkVisibility({opacityProperty:true,visibilityProperty:true})}));
  const mark=async op=>{
    row.control=op;
    if(await safe()&&await scene()){row.input="confirmed";row.responseMs=Math.round(performance.now()-started);}
  };
  row.input="unconfirmed";
  const use=async matcher=>{
    const b=matcher?.locator?matcher:typeof matcher==="string"?frame.locator(matcher).first():frame.getByRole("button",{name:matcher}).first();
    await b.waitFor({state:"visible",timeout:31000});
    if(!await safe()||!await b.evaluate(e=>{
      const r=e.getBoundingClientRect();
      return !e.closest("form,a,input,select,[form],[contenteditable]")&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&!e.disabled;
    }))throw Error("hidden action");
    const r=await b.boundingBox();if(!r)return;
    if(mobile)await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    else await page.mouse.click(r.x+r.width/2,r.y+r.height/2);
    await wait(1200)
  };
  const until=async(test,ms=15000)=>{
    let end=performance.now()+ms;
    while(performance.now()<end){
      if(await test())return true;
      await wait(650);
    }
    return false;
  };
  await wait(1600);if(!await safe()){row.outcome="unverified";return}
  try{
    if(title==="d9504b65bcec"){
      await until(async()=>/Indian Bank|Enter Vikram/i.test(await hud())&&await frame.locator("#daylight").evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}),100000);await note("begin");
      const day=frame.locator("#daylight"), stamp=()=>day.getAttribute("aria-label");
      const before=await stamp();row.before=before;await use(day);
      if(before&&await until(async()=>{const after=await stamp();return after&&before.split(":")[0]!==after.split(":")[0]},9000))await mark("change time of day");
      row.after=await stamp();
      if(!row.responseMs){
        await use("#radar");
        await note("travel");if(await until(async()=>/Paltan Bazaar/i.test(await hud()),10000)){
          await use(frame.getByText(/Paltan Bazaar/i).first());await wait(2500);
          if(await until(async()=>/Paltan Bazaar/i.test(await hud())&&!/Ghanta Ghar/i.test(await hud()),18000))await mark("fast travel to Paltan Bazaar")
        }
      }
    }else if(title==="ad68fceb7beb"){
      await use(/^Start riding$/i);await wait(4400);
      await note("begin");
      if(/Press any key|Tap to start/i.test(await hud())){if(mobile){
       const b=await frame.locator("canvas#view:visible").first().boundingBox();if(b&&await safe())await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
       }else await keyboard("w");}
      await wait(3900);
      const target=frame.locator('[aria-label^="time of day" i]:visible').first();
      await target.waitFor({state:"visible",timeout:22000});
      const stamp=async()=>await target.getAttribute("aria-label");
      const before=await stamp();row.before=before;
      await use(target);
      if(before&&await until(async()=>{let v=await stamp();return !!v&&v!==before&&/morning|night|evening|day|afternoon|dusk/i.test(v)},5000))await mark("change light over Marina Bay");
      row.after=await stamp();
      if(!row.responseMs&&!/Clarke Quay|Select starting|Esplanade|Bayfront/i.test(await hud())){
        await use('[aria-label^="Open the map" i]:visible');
        if(await until(async()=>/Select starting|Clarke Quay|Esplanade|Bayfront/i.test(await hud())))await mark("open the ride map");
      }
    }else if(title==="dcd5e1c8caad"){
      await use("#play");await wait(850);await until(async()=>await frame.locator("#exit").isVisible()&&!await frame.locator("#streetLoading").isVisible(),45000);await note("begin");
      const cleared=async()=>await frame.locator("#enter").isVisible()&&/\d/.test(await frame.locator("#clearance").innerText())&&!await frame.locator("#exit").isVisible();
      if(!await frame.locator("#enter").isVisible()){
        await frame.locator("#exit").waitFor({state:"visible",timeout:24000});
        if(await frame.locator("#resume").isVisible())await use("#resume");await use("#exit");
        if(await until(cleared,21000))await mark("step outside and inspect clearance");
      }
    }else if(title==="e1430a32a099"){
      await until(async()=>await frame.getByRole("button",{name:/explore on foot/i}).first().isVisible(),52000);
      const active=async sel=>frame.locator(sel).first().evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))});
      await until(()=>active("#ge"),88000);await use("#ge");await wait(7500);
      await until(async()=>await active("#bt")||await active("#bbi"),90000);
      await note("begin");
      if(!/km\/h|brake|reverse/i.test(await hud())){
        if(mobile){if(await active("#bt")){const b=frame.locator("#bt");let v=await b.getAttribute("aria-label")||await b.innerText();await use("#bt");if(v&&await until(async()=>v!==(await b.getAttribute("aria-label")||await b.innerText()),7000))await mark("change time of day")}
        if(!row.responseMs)await use(/^Drive\b/i)}else await keyboard("3");
        if(row.responseMs)await note("time");else if(await until(async()=>/km\/h|brake|reverse/i.test(await hud()),7500))await mark("enter driving mode");
        else {const b=frame.locator("#bt");let v=await b.getAttribute("aria-label")||await b.innerText();await use("#bt");if(v&&await until(async()=>v!==(await b.getAttribute("aria-label")||await b.innerText()),7000))await mark("change time of day") }
      }
    }else if(title==="c81cd424aab1"){
      if(await frame.getByText(/^Light$/i).first().isVisible())await use(frame.getByText(/^Light$/i).first());
      await use(frame.getByText(/^Play$/i).first());await wait(6800);
      await until(async()=>!/(Share anonymous game statistics|Choose a mode)/i.test(await hud()),15000);
      await note("begin");
      const dist=async()=>Number((await hud()).match(/\b(\d{1,3})\s*m\b/i)?.[1]||0);
      const initial=await dist();
      if(!mobile){
        if(initial){
          const h=await frame.frameElement();await h.focus();await h.dispose();await page.keyboard.down("w");
          try{if(await until(async()=>{let latest=await dist();return latest>0&&initial!==latest},11000))await mark("walking changes distance to mission")}
          finally{await page.keyboard.up("w")}
        }else{
          let prev=await hud();
          if(!/Share anonymous game statistics/i.test(prev)){await keyboard("v");await wait(3100);if(!/aerial|camera|back to street/i.test(prev)&&/aerial|camera|back to street/i.test(await hud()))await mark("switch to aerial")}
        }
      }else if(initial){
        let trial=await probe(frame,game,mobile);if(trial==="confirmed")await mark("distance changes following left stick input");
      }
    }else if(title==="34ff8537d734"){
      await use("#dock-fly");
      const target=frame.locator('[aria-label="Small plane"]:visible').first();
      const before=await hud();await use(target);
      const flightUI=async()=>!await target.isVisible()&&/km\/h|kmh|knots|throttle|air speed|pause|airspeed|height|altitude|pitch|speed|camera|\d+\s*m\b|landing|instruments/i.test((await hud()).replace(/.*\)/,""));
      if(!/km\/h|knots|throttle|airspeed|altitude|pitch|speed/i.test(before)&&await until(flightUI,35000))await mark("launch a small plane above Warsaw");
      await note("airborne");
      if(!mobile){const previous=await hud();await keyboard("c");await wait(2800);const after=await hud();if(/cockpit|chase|camera|pilot/i.test(after)&&!/cockpit|chase|camera|pilot/i.test(previous))await mark("change camera mode")}
      else if(await frame.locator('[aria-label*="camera" i]:visible').count()){
        const previous=await hud();await use('[aria-label*="camera" i]:visible');await wait(2500);
        if(/cockpit|chase|pilot/i.test(await hud())&&!/cockpit|chase|pilot/i.test(previous))await mark("change camera mode")
      }
    }else if(title==="78bda92a7b2b"){
      await use("#start");await wait(2000);if(!mobile)await keyboard("Enter");await note("begin");
      if(!/Puzzled|What.s the ding/i.test(await hud())){await use(/^Ding\b/i);if(await until(async()=>/Puzzled|What.s the ding/i.test(await hud())))await mark("Dave reacts to the bell")}
    }else if(title==="521b762c406f"){
      await use(/^Play/i);await wait(6000);await note("begin");
      const map=frame.getByRole("button",{name:/zoom in/i}).first();
      if(!await map.isVisible()){
        if(mobile)await use(/open map/i);else await keyboard('m');
        if(await until(async()=>await map.isVisible()&&await frame.getByRole("button",{name:/show my location/i}).first().isVisible()))await mark("campus map and location controls")
      }
    }
  }catch(e){console.log("WAIT",name,e.message.slice(0,155).replace(/::/g,"--"))}
  await wait(1450);
  if(!await safe()){row.outcome="unverified";return}
  await note("end"); row.colors=await still("after").catch(async e=>{console.log('STILL_ERROR',name,e.message.split('\n')[0].slice(0,130));return colors(page,22000).catch(()=>null)});
  if(row.colors>4)row.nonblankMs=Math.round(performance.now()-started);
  if(await page.locator("#player").getAttribute("data-world")!==game.id||frame.url()!==shell)throw Error("stale");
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
      context=await browser.newContext({viewport:mobile?{width:365,height:700}:{width:800,height:530},
        isMobile:mobile,deviceScaleFactor:1,hasTouch:mobile,serviceWorkers:"block",permissions:[],acceptDownloads:false});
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
    const deadline=Date.now()+(batch?850000:555000);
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
          if(mobile && (game.landscape||game.id==="e1430a32a099"))await page.setViewportSize({width:750,height:430});
          page.setDefaultTimeout(66000);
          const started=performance.now();
          await page.goto(base+"/#world="+id,{waitUntil:"domcontentloaded",timeout:12000});
          await page.waitForFunction(target=>document.querySelector("#player")?.dataset.world===target,id,{timeout:12000});
          row.action="direct";
          row.selectionMs=Math.round(performance.now()-started);
          await inspect(page,game,mobile,row,started);
        },Math.min(remaining,local(id)?48000:batch?198000:Math.min(14500,Math.max(3000,remaining/(order.length-index)*1.25-500))));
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
module.exports={all,stats,permitted,colors,inspect};
if(require.main===module){
  if(!["desktop","touch"].includes(process.argv[2]))throw Error("Expected desktop or touch");
  main(process.argv[2]).catch(error=>{console.error("MATRIX_ERROR",error.name);process.exitCode=1;});
}
