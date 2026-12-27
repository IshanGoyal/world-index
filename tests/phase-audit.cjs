"use strict";
const {inputs}=require("../scripts/live-worlds.cjs");
const {games}=require("../scripts/tour-quality.cjs");
const picks=require("../src/tour-picks.js");
const cards=require("../review/tour-quality.json");
const routes=require("../src/device-passes.js");
const {unavailable}=require("../src/hosted.js");
const {device=process.env.DEVICE,shard=Number(process.env.SHARD)}={};
const mobile=device==="touch";
const proof=new Set(require("fs").readFileSync("docs/gameplay-audit-20261227.csv","utf8").trim().split("\n").slice(1)
  .map(l=>l.slice(1,-1).split('","')).filter(c=>c[4]==="Creator site"&&c.slice(1,3).includes("Verified")).map(c=>c.at(-1)));
const inside=games.filter(g=>g.hostedUrl&&!picks.arcade.includes(g.id)&&!cards.some(c=>c.id===g.id&&c[device].outcome==="interaction-confirmed"&&routes[device][g.id]===c[device].route));
const other=inputs().worlds.filter(w=>!games.some(g=>g.id===w.id)&&!picks.arcade.includes(w.id));
const queue=[...inside,...other.filter(w=>proof.has(w.id)),...other.filter(w=>!proof.has(w.id))].filter((_,i)=>i%8===shard);
const cdns=new Set(["https://unpkg.com","https://cdn.jsdelivr.net","https://esm.sh","https://fonts.gstatic.com","https://fonts.googleapis.com","https://cdnjs.cloudflare.com","https://threejs.org"]);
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


async function measure(browser,game,row,active){
  const url=new URL(game.hostedUrl||game.url);
  const land=mobile&&(game.landscape||game.id==="e1430a32a099");
  const ctx=await browser.newContext({viewport:mobile?(land?{width:844,height:390}:{width:390,height:844}):{width:1280,height:800},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
  if(active){
    const test=game.hostedUrl?require("./retry-probes.cjs"):require("./ext-probes.cjs");
    evidence=await (test.probe||test)(f,game,mobile).catch(()=>null);
    if(!evidence&&game.hostedUrl&&f.url()===url.href){
      if(await require("./device-probes.cjs").probe(f,game,mobile)==="confirmed"&&(!mobile||game.touchControls))
        evidence={action:"device-probes",result:"held or tapped control changed game state",controls:mobile?game.touchControls:game.controls};
    }
  }else await page.waitForTimeout(2800);
  row.canvas=await f.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>c.width>=160&&c.height>=90&&c.getBoundingClientRect().width>=140));
  const valid=()=>!f.isDetached()&&(f.url()===url.href||game.id==="c81cd424aab1"&&f.url()===akwa)&&!row.block;
  if(evidence&&valid()){
    row.colors=await colors(page,26000).catch(()=>0);
    if(row.colors>4&&valid()){
      row.ms=Date.now()-start;
      row.proof=evidence;
    }
  }
}
async function run(game){
  const row={id:game.id,device};
  const active=!!game.hostedUrl||proof.has(game.id);
  let browser;
  try{
    const u=new URL(game.hostedUrl||game.url);
    if(unavailable(game.url,Infinity)||game.status==="paused"||u.protocol!=="https:"||u.username||u.password||u.port||
       !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)||/(^|\.)(localhost|internal|test|local|onion|tabtourist\.com)$/.test(u.hostname)||/[<>"';]/.test(u.href))row.hold=true;
    else{
      browser=await require("playwright").chromium.launch({args:["--disable-dev-shm-usage","--use-angle=swiftshader","--mute-audio"],timeout:12000});
      await bounded(measure(browser,game,row,active),game.id==="e1430a32a099"?185000:game.hostedUrl?102000:active?59000:11500);
    }
  }catch(e){row.error=e.message==="deadline"?"timeout":e.name;}
  finally{
    const outcome=row.proof?"interaction-confirmed":row.hold?"held":row.block?"blocked":row.guard?"form":row.http&&row.http!==200?"http":row.error?"inconclusive":row.canvas?"canvas":"unverified";
    console.log("TT_RESULT",JSON.stringify({...row,outcome}));
    if(browser)await bounded(browser.close(),2200).catch(()=>{});
  }
}
async function worker(){while(queue.length)await run(queue.shift());}
if(process.env.DRY)console.log(device,shard,inside.length,proof.size,other.length,queue.length);
else Promise.all([worker(),worker()]).then(()=>process.exit(0));
