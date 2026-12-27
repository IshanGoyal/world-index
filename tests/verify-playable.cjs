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
const selected=order?batch.filter(g=>order.includes(g.id)).sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)):batch;
const queue=selected.filter((_,i)=>i%shards===shard);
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
  const raw=await page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=480;c.height=270;
    const k=Math.max(480/image.width,270/image.height),w=image.width*k,h=image.height*k;
    ctx.drawImage(image,(480-w)/2,(270-h)/2,w,h);image.close();
    return c.toDataURL("image/webp",.68).split(",")[1];
  },img.toString("base64"));
  const chunks=raw.match(/.{1,7200}/g);
  chunks.forEach((s,i)=>console.log("TT_ART",id,i,chunks.length,s));
}
async function measure(browser,game,row,active){
  const url=new URL(game.hostedUrl||game.url);
  const land=mobile&&(game.landscape||game.id==="e1430a32a099");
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
  page.on("response",r=>{if(r.url()===url.href&&r.request().isNavigationRequest())row.http=r.status();});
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
  await f.waitForURL(u=>u.href===url.href||u.protocol==="chrome-error:",{waitUntil:"domcontentloaded",timeout:active?29000:6900});
  if(f.url()!==url.href||row.http!==200||row.block)return;
  row.document=true;
  const summary=await f.evaluate(()=>({
    guard:!!document.querySelector('input[type=password],input[type=email],form[action*=login]'),
    canvas:!!document.querySelector("canvas")
  }));
  if(summary.guard){row.guard=true;return;}
  row.canvas=summary.canvas;
  let evidence;
  const test=game.hostedUrl?require("./retry-probes.cjs"):require("./ext-probes.cjs");
  const dedicated=async()=>{if(await require("./device-probes.cjs").probe(f,game,mobile)==="confirmed"&&(!mobile||game.touchControls))
      return {action:"device-probes",result:"held or tapped control changed game state",controls:mobile?game.touchControls:game.controls};};
  const original=()=>!f.isDetached()&&f.url()===url.href&&!row.block;
  if(game.hostedUrl&&picks[device].includes(game.id)&&game.proof?.provider!=="Tab Tourist")evidence=await dedicated();
  if(!evidence&&game.hostedUrl&&original())evidence=await (test.probe||test)(f,game,mobile).catch(()=>null);
  if(!evidence&&original()&&(!game.hostedUrl||game.proof?.provider==="Tab Tourist"))evidence=await require("./ext-probes.cjs").probe(f,game,mobile).catch(()=>null);
  if(!evidence&&original()){
    const entry=await require("./enter-world.cjs").enterWorld(f,game,mobile);
    if(entry.blocked){row.guard=true;return;}
    row.entered=entry.attempted;
    row.canvas=await f.locator("canvas:visible").count()>0;
    if(!row.canvas)return;
    for(const probe of [require("./city-controls.cjs").probe,require("./control-library.cjs").probe,
        require("./scene-controls.cjs").probe,require("./optic-motion.cjs").probe]){
      if(!original())return;
      evidence=await probe(f,game,mobile);
      if(evidence)break;
    }
  }
  if(!evidence&&game.hostedUrl&&!picks[device].includes(game.id)&&original())evidence=await dedicated();
  row.canvas=await f.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>c.width>=160&&c.height>=90&&c.getBoundingClientRect().width>=140));
  const valid=()=>!f.isDetached()&&(f.url()===url.href||game.id==="c81cd424aab1"&&f.url()===akwa)&&!row.block;
  if(evidence&&valid()){
    row.colors=await colors(page,26000).catch(()=>0);
    if(row.colors>4&&valid()){
      row.ms=Date.now()-start;
      row.proof=evidence;
      if(!renew&&(game.lead||needed.includes(game.id)))await cover(page,game.id).catch(()=>{});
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
      if(!rule||deps.includes(u.hostname))throw Error("Unresolved route");
      browser=await startChrome([rule,...rules]);
      await bounded(measure(browser,game,row,active),game.id==="e1430a32a099"?185000:game.hostedUrl?125000:106000);
    }
  }catch(e){row.error=e.message==="deadline"?"timeout":e.name;}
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
  await Promise.all([worker(),worker()]);
  if(process.env.REPORT)require("node:fs").writeFileSync(process.env.REPORT,JSON.stringify(reports));
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
