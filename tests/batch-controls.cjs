"use strict";
const {inputs}=require("../scripts/live-worlds.cjs");
const {games}=require("../scripts/tour-quality.cjs");
const picks=require("../src/tour-picks.js");
const {unavailable,validity}=require("../src/hosted.js");
const {resolveHost,cdns:deps,startChrome}=require("../scripts/capture.cjs");
const device=process.env.DEVICE,shard=Number(process.env.SHARD||0),shards=Number(process.env.SHARDS||1);
if(!["desktop","touch"].includes(device)||!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error("Invalid profile");
const mobile=device==="touch",renew=process.env.RENEW_ONLY==="1";
const queue=[{"i":1,"id":"9ddbbce140a7","url":"https://citywalk-shinjuku.pipedmyrrh32.chatgpt.site/","direct":false,"landscape":false},{"i":2,"id":"c308d009fc00","url":"https://ykobashi.github.io/asobilab-mocks/rain-or-shine/","direct":false,"landscape":true},{"i":3,"id":"a392047e1363","url":"https://pita-koori.pages.dev/","direct":false,"landscape":false},{"i":4,"id":"c11e85af7e8a","url":"https://okayama-sim.pages.dev/","direct":false,"landscape":false},{"i":5,"id":"76adf7d9758a","url":"https://kowloon-shift.friendlydisco2048.chatgpt.site/","direct":false,"landscape":true},{"i":6,"id":"ab6c6cd00659","url":"https://givros-studio.fr/le-hameau-du-lac-d-orsa/","direct":false,"landscape":false},{"i":7,"id":"146708fa4cd1","url":"https://race.opencitystreets.com/","direct":true,"landscape":true},{"i":9,"id":"4894aea67046","url":"https://tourbarcelona.live/","direct":false,"landscape":false}].filter(g=>process.env.GROUP.split(',').map(Number).includes(g.i));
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


async function cover(page,id,tag){
  const img=await page.screenshot({type:"jpeg",quality:85,timeout:29000});
  const raw=await page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=320;c.height=Math.round(320*image.height/image.width);
    const k=320/image.width,w=image.width*k,h=image.height*k;
    ctx.drawImage(image,0,0,w,h);image.close();
    return c.toDataURL("image/webp",.68).split(",")[1];
  },img.toString("base64"));
  const chunks=raw.match(/.{1,7200}/g);
  chunks.forEach((s,i)=>console.log("TT_ART"+tag,id,i,chunks.length,s));
}
async function measure(browser,game,row,active){
  const url=new URL(game.hostedUrl||game.url);
  const land=mobile&&(game.landscape||game.id==="e1430a32a099"||game.id==="5c6072b4d952");
  const ctx=await browser.newContext({viewport:mobile?(land?{width:844,height:390}:{width:390,height:844}):{width:960,height:620},...(mobile?{userAgent:require("playwright").devices["Pixel 5"]?.userAgent||require("playwright").devices["Pixel 7"]?.userAgent}:{}),deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
  const page=await ctx.newPage();let errors=0;page.on("pageerror",e=>{if(++errors<4)console.log("ERR",game.i,String(e.message).slice(0,110))});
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
      if(nav&&req.frame()===page.mainFrame()&&!(game.direct&&url.href===u.href))return r.abort();
      if(nav?u.href===url.href||(game.id==="c81cd424aab1"&&u.href===akwa):u.origin===url.origin||cdns.has(u.origin))return r.continue();
    }catch{}
    return r.abort();
  });
  page.on("response",r=>{if(r.url()===url.href&&r.request().isNavigationRequest())row.http=r.status();});
  page.on("console",m=>{if(/refused to (display|frame)|frame-ancestors|blocked.*x-frame-options/i.test(m.text()))row.block=true;});
  const start=Date.now(); let f; if(game.direct){row.directOnly=true;await page.goto(game.url,{waitUntil:"domcontentloaded",timeout:35000});f=page.mainFrame()}else{await page.goto(parent);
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
  f=await (await page.frameLocator("iframe").locator("iframe").elementHandle()).contentFrame();}
  // Solar's SPA adds its root hash after the reviewed HTTPS document loads.
  const sameRoute=href=>href===url.href || game.id==="cbaf088e183e" &&
    url.href==="https://evan-moon.github.io/solarsystemts/" && href===url.href+"#/";
  await f.waitForURL(u=>sameRoute(u.href)||u.protocol==="chrome-error:",{waitUntil:"domcontentloaded",timeout:active?29000:6900});
  if(!sameRoute(f.url())||row.http!==200||row.block)return;
  row.document=true;
  const summary=await f.evaluate(()=>({
    guard:!!document.querySelector('input[type=password],input[type=email],form[action*=login]'),
    canvas:!!document.querySelector("canvas")
  }));
  if(summary.guard){row.guard=true;return;}
  row.canvas=summary.canvas;

 const i=game.i,pause=t=>page.waitForTimeout(t),act=[];
 const valid=async()=>!f.isDetached()&&sameRoute(f.url())&&!row.block&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],form[action*=login]')&&!document.activeElement?.closest('input,textarea,select,form,[contenteditable=true]'));
 const obs=async(tag,screen=true)=>{
   if(!await valid())throw Error("guard");
   const x=await f.evaluate(()=>{
   const cv=[...document.querySelectorAll("canvas")].map(c=>[c.width,c.height,c.id]).slice(0,6);
   const b=[...document.querySelectorAll("button,[role=button],.btn,[data-action]")].filter(e=>e.getClientRects().length&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>[e.id,e.innerText?.replace(/\s+/g," ").slice(0,31)||e.title||e.getAttribute("aria-label")]).slice(0,24);
   return {title:document.title.slice(0,65),body:document.body.innerText.replace(/\s+/g," ").slice(0,700),cv,b}});
   console.log("STAGE",i,tag,JSON.stringify(x));row.canvas=x.cv.length>0;
   if(screen)await cover(page,game.id,tag).catch(()=>{});
   return x;
 };
 const emit=action=>{act.push(action);console.log("DID",i,action)};
 async function button(re,delay=3700,hold=0){
   if(!await valid())return false;
   const el=f.locator('button,[role=button],.btn,[data-action]').filter({hasText:re});
   let e;for(let k of await el.all())if(await k.isVisible()){e=k;break}
   if(!e)return false;
   const ok=await e.evaluate(b=>!b.disabled&&!b.closest('a,form,input,select,textarea')&&b.contains(document.elementFromPoint(b.getBoundingClientRect().x+b.offsetWidth/2,b.getBoundingClientRect().y+b.offsetHeight/2)));
   if(!ok)return false;
   if(hold){let b=await e.boundingBox();if(!b)return false;await point(b.x+b.width/2,b.y+b.height/2,hold,0,0,false)}
   else if(mobile)await e.tap({timeout:8000});else await e.click({timeout:8000});
   emit(String(re));await pause(delay);return true;
 }
 async function point(x,y,ms,dx=0,dy=0,canvas=true){
   x=Math.round(x);y=Math.round(y);
   if(!await valid()||!await f.evaluate(([x,y,cv])=>{let v=document.elementFromPoint(x,y);return v&&(!cv||v.tagName==="CANVAS")&&!v.closest("a,form,input,textarea,select,[contenteditable]")},[x,y,canvas]))return false;
   const n=dx||dy?4:0;
   if(mobile){const c=await ctx.newCDPSession(page);let ev=(type,touchPoints)=>c.send("Input.dispatchTouchEvent",{type,touchPoints});
    try{await ev("touchStart",[{x,y}]);for(let j=1;j<=n;j++){await pause(35);await ev("touchMove",[{x:x+dx*j/n,y:y+dy*j/n}])}await pause(ms)}finally{await ev("touchEnd",[]);await c.detach()}}
   else{await page.mouse.move(x,y);await page.mouse.down();if(n)await page.mouse.move(x+dx,y+dy,{steps:n});await pause(ms);await page.mouse.up()}
   emit("point "+[x,y,ms,dx,dy]);return true
 }
 const key=async(k,ms=90)=>{if(!await valid()||mobile)return;await page.keyboard.down(k);await pause(ms);await page.keyboard.up(k);emit(k)};

 await pause(i===2?17500:i===9?10000:8200);
 const before=await obs(0);
 if(i===1){
  await button(/^Free Walk/i,4000);await button(/^Continue to game/i,5400);await obs(1);
  if(mobile)await point(228,444,90);else await key("Space");
 }else if(i===2){let {width,height}=page.viewportSize();await point(width*.5,height*.76,100);}
 else if(i===3){
  await button(/^(Play|Start|あそぶ|はじめる|スタート|ゲームスタート|プレイ)$/i,2800);
  let {width,height}=page.viewportSize();await point(width*.5,height*.71,100,0,Math.round(-height*.29));
 }else if(i===4){
   await button(/^English$/,900);await button(/^(Start|Start driving|Drive|運転開始|スタート|出発|運転する|開始)$/i,7500);await obs(1);
   if(!mobile)await key("d");else await button(/^(Doors?|ドア|開閉)$/i);
 }else if(i===5){
   await button(/^Drive(?:\s*➜)?$/i,9200);await obs(1);
   if(!mobile)await key("w",7300);else await button(/^Gas$/i,600,7500);
 }else if(i===6){
   await button(/^(Enter|Explore|Visit|Commencer|Entrer|Start|Play|Découvrir|Visiter|Explorer|Démarrer|Jouer)(?: |$)/i,14000);await obs(1);
   if(!mobile)await key("w",4600);else await point(253,480,480,-105,0);
 }else if(i===7){
   if(!mobile)await key("Enter");else await button(/^(Race|Start|Drive|Race now|Start Race|Play)/i,1000);
   await pause(9500);await obs(1);if(!mobile)await key("ArrowUp",5400);else await button(/^(Gas|Throttle|Accelerate)$/i,500,5400);
 }else if(i===9&&!mobile){
   if(await button(/^Start game$/i,12000)){await obs(1);await key("Tab");await pause(1200);await key("w",2600)}
 }
 await pause(3700);let x=await obs(2);row.ms=Date.now()-start;
 row.colors=await colors(page,22000).catch(()=>0);row.act=act;

}
async function run(game){
  const row={id:game.id,device,i:game.i};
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
      await bounded(measure(browser,game,row,active),197000);
    }
  }catch(e){console.log("STOP",game.i,e.name,e.message.slice(0,120));row.error=e.message==="deadline"?"timeout":e.name;}
  finally{
    const outcome=row.proof&&!row.error?"interaction-confirmed":row.hold?"held":row.block?"blocked":row.guard?"form":row.http&&row.http!==200?"http":row.error?"inconclusive":row.canvas?"canvas":"unverified";
    reports.push({...row,outcome});
    console.log("TT_RESULT",JSON.stringify({...row,outcome}));
    if(browser)await bounded(browser.close(),2200).catch(()=>{});
  }
}
(async()=>{rules=await Promise.all(deps.map(resolveHost));for(const item of queue)await run(item)})();
