"use strict";
const {inputs}=require("../scripts/live-worlds.cjs");
const {games}=require("../scripts/tour-quality.cjs");
const picks=require("../src/tour-picks.js");
const {unavailable,validity}=require("../src/hosted.js");
const {resolveHost,cdns:deps,startChrome}=require("../scripts/capture.cjs");
const device=process.env.DEVICE,shard=Number(process.env.SHARD||0),shards=Number(process.env.SHARDS||1);
if(!["desktop","touch"].includes(device)||!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error("Invalid profile");
const mobile=device==="touch",renew=process.env.RENEW_ONLY==="1";
const inside=games.filter(g=>g.hostedUrl&&!picks.arcade.includes(g.id)).sort((a,b)=>validity(a).expires-validity(b).expires);
const active=inside.filter(g=>picks[device].includes(g.id));
const {targets,needed}=renew?{targets:[],needed:[]}:require("../review/queue-dec27.json");
const extra=renew?[]:require("../review/candidates-dec27.json");
const other=inputs().worlds.filter(w=>targets.includes(w.id)&&!games.some(g=>g.id===w.id)&&!picks.arcade.includes(w.id));
const batch=renew?active:[...active,...inside.filter(g=>!active.includes(g)),...other,...extra.filter(w=>!games.some(g=>g.id===w.id))];
if(new Set(batch.map(w=>w.id)).size!==batch.length)throw Error("Duplicate id");
const order=process.env.RECHECK==="1"&&!renew ? require("../review/retry-dec27.json")[device] : null;
const recovering=process.env.RECOVER_ONLY==="1";
if(recovering&&(renew||order))throw Error("Recovery is independent of renewal and batch review");
const selected=recovering?require("../scripts/review-gaps.cjs").gaps(batch,picks,device):order?batch.filter(g=>order.includes(g.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)):batch;
const retry=require("../review/dual-retry.json"),list=retry[device];
const checks=selected.filter(g=>list.includes(g.id)&&!picks[device].includes(g.id)&&!picks.arcade.includes(g.id));
if(checks.length!==list.length||checks.some(g=>!targets.includes(g.id)))throw Error("Coverage mismatch: "+checks.length);
checks.sort((a,b)=>list.indexOf(a.id)-list.indexOf(b.id));
const queue=checks.filter((_,i)=>i%shards===shard);
console.log("TT_BATCH",device,queue.length);
const cdns=new Set(deps.map(h=>"https://"+h)),reports=[];
let rules=[];
const parent="http://127.0.0.1:8023/audit";
const akwa="https://akwa.jiordiviera.me/jouer/?quality=light";
async function bounded(op,ms){
  let timer;
  try{return await Promise.race([op,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error("deadline")),ms);})]);}
  finally{clearTimeout(timer);}
}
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


async function cover(page,id){
  const img=await page.screenshot({type:"jpeg",quality:85,timeout:13000});
  for(const extra of [false,true]){
  const raw=await page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded.img),ch=>ch.charCodeAt())]));
    if(encoded.extra&&image.height<=image.width){image.close();return ""}
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=480;c.height=270;
    const k=Math.max(480/image.width,270/image.height),w=image.width*k,h=image.height*k;
    ctx.drawImage(image,(480-w)/2,(270-h)/2,w,h);
    if(image.height>image.width&&encoded.extra){
      const scale=405/image.height; c.height=405;c.width=Math.round(image.width*scale);
      ctx.drawImage(image,0,0,c.width,c.height);
    }
    image.close();
    return c.toDataURL("image/webp",.68).split(",")[1];
  },{img:img.toString("base64"),extra});
  if(!raw)continue;
  const chunks=raw.match(/.{1,7200}/g);
  chunks.forEach((s,i)=>console.log(extra?"TT_FULL":"TT_ART",id,i,chunks.length,s));
  }
}
async function measure(browser,game,row,active){
  const url=new URL(game.hostedUrl||game.url);
  const land=mobile&&(game.landscape||retry.landscape.includes(game.id));
  if(land)row.landscape=true;
  const ctx=await browser.newContext({viewport:mobile?(land?{width:844,height:390}:{width:390,height:844}):{width:960,height:620},...(mobile?{userAgent:require("playwright").devices["Pixel 5"]?.userAgent||require("playwright").devices["Pixel 7"]?.userAgent}:{}),deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
  const page=await ctx.newPage();
  let first=true;
  page.setDefaultTimeout(active?11000:4500);
  await ctx.routeWebSocket("**/*",s=>s.close());
  await ctx.route("**/*",r=>{
    let req=r.request();
    try {
      const u=new URL(req.url());
      if(first&&u.href===parent&&req.frame()===page.mainFrame()){
        first=false;
        return r.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{border:0;margin:0;width:100vw;height:100vh;display:block}</style><body>'});
      }
      if(!["GET","HEAD"].includes(req.method())||u.protocol!=="https:"||u.username||u.password||req.resourceType()==="ping")return r.abort();
      const nav=req.isNavigationRequest();
      if(nav&&req.frame()===page.mainFrame())return r.abort();
      if(nav?u.href===url.href||(game.id==="c81cd424aab1"&&u.href===akwa):u.origin===url.origin||cdns.has(u.origin))return r.continue();
    }catch{}
    return r.abort();
  });
  page.on("response",r=>{if(r.url()===url.href&&r.request().isNavigationRequest()){
      row.http=r.status();
      const h=r.headers();
      if(/^(?:DENY|SAMEORIGIN)$/i.test(h["x-frame-options"]||"")||/frame-ancestors\s+'(?:self|none)'\s*(?:;|$)/i.test(h["content-security-policy"]||""))row.restricted=true;
    }});
  page.on("console",m=>{if(/refused to (display|frame)|frame-ancestors|blocked.*x-frame-options/i.test(m.text()))row.block=true;});
  await page.goto(parent);
  const start=Date.now();
  await page.evaluate(async src=>{
    const box=document.createElement("iframe");
    box.referrerPolicy="no-referrer";
    box.allow="fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'";
    box.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+"default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src "+src+'"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';
    await new Promise(resolve=>{box.onload=resolve;document.body.append(box);});
    const doc=box.contentDocument,c=doc.createElement("iframe");
    c.referrerPolicy="no-referrer";
    c.setAttribute("credentialless","");
    c.sandbox="allow-scripts allow-same-origin allow-pointer-lock";
    c.allow="autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'";
    c.src=src;
    doc.body.append(c);
  },url.href);
  const f=await (await page.frameLocator("iframe").locator("iframe").elementHandle()).contentFrame();
  // Solar's SPA adds its root hash after the reviewed HTTPS document loads.
  const sameRoute=href=>href===url.href || game.id==="cbaf088e183e" &&
    url.href==="https://evan-moon.github.io/solarsystemts/" && href===url.href+"#/";
  await f.waitForURL(u=>sameRoute(u.href)||u.protocol==="chrome-error:",{waitUntil:"domcontentloaded",timeout:active?57000:6900});
  if(!sameRoute(f.url())||row.http!==200||row.block)return;
  row.document=true;
  const summary=await f.evaluate(()=>({
    guard:!!document.querySelector('input[type=password],input[type=email],form[action*=login]'),
    canvas:!!document.querySelector("canvas")
  }));
  if(summary.guard){row.guard=true;return;}
  row.canvas=summary.canvas;
  row.elapsedToFrame=Date.now()-start;
  let evidence=await require("./campus-modes.cjs").probe(f,game,mobile);
  if(evidence)row.method="campus-modes";
  if(!evidence)evidence=await require("./targeted-controls.cjs").probe(f,game,mobile).catch(()=>null);
  if(evidence&&!row.method)row.method="targeted-controls";
  if(!evidence&&game.id==="43a0ca99b6de")evidence=await require("./temple-weather.cjs").probe(f,game,mobile);
  if(evidence&&!row.method)row.method="temple-weather";
  const isCity=await f.locator("button#mode-person[data-mode=person],#hud-active-camera").count()>0;
  if(!evidence&&isCity) {
    evidence=await require("./city-controls.cjs").probe(f,game,mobile);
    if(evidence)row.method="city-controls";
    if(!evidence)evidence=await require("./city-camera.cjs").probe(f,game,mobile);
    if(evidence&&!row.method)row.method="city-camera";
  }
  const test=game.hostedUrl?require("./retry-probes.cjs"):require("./ext-probes.cjs");
  const dedicated=async()=>{if(await require("./device-probes.cjs").probe(f,game,mobile)==="confirmed"&&(!mobile||game.touchControls))
      return {action:"device-probes",result:"held or tapped control changed game state",controls:mobile?game.touchControls:game.controls};};
  const original=()=>!f.isDetached()&&sameRoute(f.url())&&!row.block;
  // Prefer the exact gameplay transition that qualified a reviewed title.
  // Never substitute a generic input if a dedicated transition fails.
  if(renew && game.hostedUrl && picks[device].includes(game.id)){
    const known={...game,known:true};
    const {intakeControl,exercise,observe}=require("../scripts/creator-review.cjs");
    const control=intakeControl(known,mobile);
    if(control){
      await page.waitForTimeout(["pedal","crack-dam"].includes(control)?15900:5400);
      if(!original() || (await observe(f)).blocked || !await exercise(f,known,mobile))return;
      const state=await observe(f);
      if(!original() || state.blocked || !state.canvas)return;
      const [action,result]={
        "castle-horn":["Begin the siege and sound the horn.","The daytime scene changed to dusk."],
        "crack-dam":["Choose Crack it on the intact dam.","The flood speed and Rebuild the dam appeared."],
        "exit-car":[mobile?"Tap Get out.":"Press E in the car.","Get out disappeared and Get in appeared."],
        pedal:["Hold Pedal from rest.","Cycling speed climbed above zero."]
      }[control];
      evidence={action,result,controls:mobile?game.touchControls:game.controls};
    }
  }
  if(!evidence&&game.hostedUrl&&picks[device].includes(game.id)&&game.proof?.provider!=="Tab Tourist")evidence=await dedicated();
  if(!evidence&&game.hostedUrl&&original())evidence=await (test.probe||test)(f,game,mobile).catch(()=>null);
  if(!evidence&&original()&&(!game.hostedUrl||game.proof?.provider==="Tab Tourist"))evidence=await require("./ext-probes.cjs").probe(f,game,mobile).catch(()=>null);
  if(!evidence&&original()){
    const entry=await require("./enter-world.cjs").enterWorld(f,game,mobile);
    if(entry.blocked){row.guard=true;return;}
    row.entered=entry.attempted;
    row.canvas=await f.locator("canvas:visible").count()>0;
    if(!row.canvas)return;
    for(const probe of [require("./taipei-controls.cjs").probe,...(isCity?[]:[require("./city-controls.cjs").probe,require("./city-camera.cjs").probe]),
        ...(game.id==="d1bb9dc841c1"||game.id==="d055de5f3863"?[require("./scene-controls.cjs").probe,require("./scene-zoom.cjs").probe,require("./control-library.cjs").probe]:[require("./scene-zoom.cjs").probe,require("./control-library.cjs").probe,require("./scene-controls.cjs").probe]),require("./optic-motion.cjs").probe]){
      if(!original())return;
      evidence=await probe(f,game,mobile,{timeout:52000});
      if(evidence){
        row.method=["targeted-controls","temple-weather","taipei-controls","city-controls","city-camera","scene-zoom","control-library","scene-controls","optic-motion"].find(n=>require("./"+n+".cjs").probe===probe);
        break;
      }
    }
  }
  if(!evidence&&game.hostedUrl&&!picks[device].includes(game.id)&&original())evidence=await dedicated();
  row.canvas=await f.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>c.width>=160&&c.height>=90&&c.getBoundingClientRect().width>=140));
  // The dedicated probe requires same-document takeoff from the exact root.
  const verifiedScout=()=>game.id==="40d23613bf27" && evidence?.action==="device-probes" &&
    url.href==="https://fable-rover.vercel.app/" && f.url()===url.href+"?on=scout";
  const valid=()=>!f.isDetached()&&(sameRoute(f.url())||verifiedScout()||game.id==="c81cd424aab1"&&f.url()===akwa)&&!row.block;
  if(!evidence && row.canvas && valid()){
    row.hints=await f.evaluate(()=>{
      const text=document.body.innerText.slice(0,6000);
      return ["WASD","arrow keys","move","drag","swipe","joystick","steer","walk","jump","start","speed","play","rotate","keyboard","mobile","touch","tap","loading","start game","WebGPU","WebGL"].filter(v=>text.toLowerCase().includes(v.toLowerCase()));
    }).catch(()=>[]);
  }
  if(evidence&&valid()){
    if(!row.method)row.method="specific";
    await page.waitForTimeout(game.id==="d055de5f3863"||game.id==="10cac96d6514"?7600:1500);
    row.colors=await colors(page,26000).catch(()=>0);
    if(row.colors>4&&valid()){
      row.ms=Date.now()-start;
      row.proof=evidence;
      if(!renew&&!recovering&&(game.lead||needed.includes(game.id)))await cover(page,game.id).catch(()=>{});
    }
  }
}
async function run(game){
  const row={id:game.id,device};
  const active=true;
  let browser;
  try{
    if(game.mirrorOnly){
      browser=await startChrome([]);
      await bounded(require("./potku-weekly.cjs")({browser,game,mobile,row,colors}),106000);
      return;
    }
    const u=new URL(game.hostedUrl||game.url);
    if(unavailable(game.url,Infinity)||game.status==="paused"||u.protocol!=="https:"||u.username||u.password||u.port||
       !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)||/(^|\.)(localhost|internal|test|local|onion|tabtourist\.com)$/.test(u.hostname)||/[<>"';]/.test(u.href))row.hold=true;
    else{
      const rule=await resolveHost(u.hostname);
      if(!rule||deps.includes(u.hostname)){row.error="dns";return;}
      browser=await startChrome([rule,...rules],retry.vulkan.includes(game.id));
      await bounded(measure(browser,game,row,active),183000);
    }
  }catch(e){if((row.restricted&&!row.document)||/ERR_BLOCKED_BY_RESPONSE|frame-ancestors|X-Frame-Options/i.test(e.message))row.block=true;row.error=e.message==="deadline"?"timeout":e.name;row.phase=!browser?"start":!row.document?"navigation":"controls";}
  finally{
    const outcome=row.proof&&!row.error?"interaction-confirmed":row.hold?"held":row.block?"blocked":row.guard?"form":row.http&&row.http!==200?"http":row.error?"inconclusive":row.canvas?"canvas":"unverified";
    reports.push({...row,outcome});
    console.log("TT_RESULT",JSON.stringify({...row,outcome}));
    if(browser)await bounded(browser.close(),2200).catch(()=>{});
  }
}
async function worker(){while(queue.length)await run(queue.shift());}
if(process.env.DRY)console.log(device,shard,active.length,inside.length,other.length,extra.length,queue.length);
else (async()=>{
  rules=await Promise.all(deps.map(resolveHost));
  await worker();
  if(recovering&&process.env.GITHUB_STEP_SUMMARY){
    const ready=reports.filter(r=>r.canvas&&r.document&&require("../scripts/renew.cjs").passed(r));
    const names=ready.map(r=>r.id).filter(id=>/^[0-9a-f]{12}$/.test(id));
    require("node:fs").appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      "\nReviewed "+reports.length+" missing "+device+" checks. "+names.length+" new responses to review. "+names.join(", ")+"\n");
  }
  if(process.env.REPORT)require("node:fs").writeFileSync(process.env.REPORT,JSON.stringify(reports));
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
