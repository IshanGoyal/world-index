"use strict";
const {inputs}=require("../scripts/live-worlds.cjs");
const {games}=require("../scripts/tour-quality.cjs");
const picks=require("../src/tour-picks.js");
const {unavailable,validity}=require("../src/hosted.js");
const {resolveHost,cdns:deps,startChrome}=require("../scripts/capture.cjs");
const device=process.env.DEVICE,shard=Number(process.env.SHARD||0),shards=Number(process.env.SHARDS||1);
if(!["desktop","touch"].includes(device)||!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error("Invalid profile");
const mobile=device==="touch",renew=process.env.RENEW_ONLY==="1";
const queue=[{"i":1,"id":"9ddbbce140a7","url":"https://citywalk-shinjuku.pipedmyrrh32.chatgpt.site/","direct":true,"landscape":false},{"i":2,"id":"c308d009fc00","url":"https://ykobashi.github.io/asobilab-mocks/rain-or-shine/","direct":false,"landscape":true},{"i":3,"id":"a392047e1363","url":"https://pita-koori.pages.dev/","direct":false,"landscape":false},{"i":4,"id":"c11e85af7e8a","url":"https://okayama-sim.pages.dev/","direct":false,"landscape":false},{"i":6,"id":"ab6c6cd00659","url":"https://givros-studio.fr/le-hameau-du-lac-d-orsa/","direct":false,"landscape":false},{"i":9,"id":"4894aea67046","url":"https://tourbarcelona.live/","direct":false,"landscape":false}].filter(g=>process.env.GROUP.split(',').map(Number).includes(g.i));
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
  const ctx=await browser.newContext({viewport:mobile?(land?{width:844,height:390}:{width:390,height:844}):game.i===2?{width:722,height:424}:{width:900,height:576},...(mobile?{userAgent:require("playwright").devices["Pixel 5"]?.userAgent||require("playwright").devices["Pixel 7"]?.userAgent}:{}),deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
 const valid=async()=>!f.isDetached()&&(sameRoute(f.url())||i===4&&f.url().split("#")[0]===url.href)&&!row.block&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],form[action*=login]')&&!document.activeElement?.closest('input,textarea,select,form,[contenteditable=true]'));
 const obs=async(tag,screen=true)=>{
   if(!await valid()){console.log("NAV",i,f.url().split("?")[0].slice(0,110));throw Error("guard")}
   const x=await f.evaluate(()=>{
   const cv=[...document.querySelectorAll("canvas")].map(c=>[c.width,c.height,c.id]).slice(0,6);
   const b=[...document.querySelectorAll("button,[role=button],.btn,[data-action]")].filter(e=>e.getClientRects().length&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>[e.id,e.innerText?.replace(/\s+/g," ").slice(0,31)||e.title||e.getAttribute("aria-label")]).slice(0,33);
   return {title:document.title.slice(0,65),body:document.body.innerText.replace(/\s+/g," ").slice(0,420),cv,b}});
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
   const ok=await e.evaluate(b=>!b.disabled&&!b.closest('a,form,input,select,textarea')&&b.contains(document.elementFromPoint(b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,b.getBoundingClientRect().y+b.getBoundingClientRect().height/2)));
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

 const tap=async(sel,ms=2600)=>{
   if(!await valid())return false;
   let e=f.locator(sel).first();
   if(!await e.isVisible()||!await e.evaluate(b=>b.matches('button,[role=button]')&&!b.closest('form,a')&&!b.disabled))return false;
   try{if(mobile)await e.tap({timeout:6500});else await e.click({timeout:6500});emit(sel);await pause(ms);return true}catch{return false}
 };
 const wait=async(selector,t=40000)=>{try{await f.locator(selector).first().waitFor({state:"visible",timeout:t});return true}catch{return false}};
 let {width:w,height:h}=page.viewportSize();
 const shot=async t=>{const state=await obs(t);row.ms=Date.now()-start;row.act=act;row.colors=await colors(page,26000).catch(()=>row.colors||0);return state};

 await pause(3800);
 if(i===1){
  await wait("#walk:enabled",40000);
  await tap("#walk",1800);
  await button(/Continue to game/i,2700);
  await tap("#walk",1800);
  await pause(5600);await obs(1);
  if(!mobile)await key("Space");else await point(w*.61,h*.52,140,0,0,false);
  await pause(6100);await shot(2)
 }else if(i===3){
  await tap("#bPlay",3500);await obs(1);
  const buf=await page.screenshot({type:"png",timeout:14500});
  const pos=await page.evaluate(async data=>{
   const image=await createImageBitmap(new Blob([Uint8Array.from(atob(data),ch=>ch.charCodeAt())]));
   const c=document.createElement("canvas");let ctx=c.getContext("2d"),w=c.width=image.width,h=c.height=image.height;
   ctx.drawImage(image,0,0);image.close();const px=ctx.getImageData(0,0,w,h).data;
   let pos=[0,0,0],range=Math.floor(h*.026);
   for(let x=range;x<w-range;x+=4)for(let y=Math.round(h*.52);y<h*.735;y+=4){
    let score=0;
    for(let a=x-range;a<x+range;a+=2)for(let b=y-range;b<y+range;b+=2){
      const j=(b*w+a)*4, r=px[j],g=px[j+1],bl=px[j+2];
      if(bl>74&&r>78&&r-bl<52&&g-bl<35&&r-bl>-14)score++;
    }
    if(score>pos[2])pos=[x,y,score];
   }
   return pos;
  },buf.toString("base64"));console.log("TARGET",i,pos);
  const [x,y]=pos;
  if(pos[2]>0)await point(x,y,10,Math.round((w/2-x)*.52),Math.round(-h*.302));
  await pause(740);await obs(2);
  for(let a of [0,-.12,.12,-.06,.06]){let r=await f.evaluate(()=>document.body.innerText);if(/2回目|3回目|成功|クリア/.test(r))break;await point(Math.round(w/2+a*h),Math.round(h*.62),20,Math.round(-a*h*.64),Math.round(-h*.26));await pause(600)}
  await shot(3)
 }else if(i===4){
  await wait("#start",16000);await tap("#start",13000);await obs(1);
  if(!mobile){await key("d");await pause(1700);await obs(2,false);await key("w",1300);await key("w");await key("q",2700)}
  else{await button(/ドア|扉/,2100);await button(/力行/,990);await point(w*.64,h*.34,180,-125,0,true)}
  await pause(2300);await shot(3)
 }else if(i===9&&!mobile){
  await button(/^Play anyway$/i,2500);
  await wait("button.start:enabled",53000);await tap("button.start",10000);
  for(let n=0;n<26 && (await f.locator("button.start").isVisible()) && Date.now()-start<137000;n++){
    if(n%4===0)await obs(20+n,false);await pause(4200)
  }
  await obs(1);
  await key("Tab");await pause(1500);await key("w",2600);
  await pause(2200);await shot(2);
 }else if(i===2){
 await pause(21000);await point(w*.5,h*.65,75);await pause(12700);
 await point(w*.5,h*.79,60);await pause(11500);await obs(1);
 if(mobile){await point(w*.14,h*.715,5100,-50,-30);await point(w*.77,h*.69,3700)}
 else{await key('a',5800);await key('Space',350)}
 await pause(1300);await obs(2);
 if(mobile){await point(w*.89,h*.78,720);await pause(530);await point(w*.86,h*.52,250)}
 else{await point(w*.76,h*.58,500);await key("d",3500)}
 await pause(1700);await shot(3)
 }else if(i===6){
   await button(/^(Enter|Explore|Visit|Commencer|Entrer|Start|Play|Découvrir|Visiter|Explorer|Démarrer|Jouer)(?: |$)/i,8000);
   let x=await obs(4,false);
   for(let t=0;t<14&&/Loading|Preparing|Lighting the lake|\d of 5/i.test(x.body);t++){await pause(4900);x=await obs(11+t,false)}
   await pause(4200);await obs(1);await key("w",9000);await pause(2200);await key("Escape",250);await pause(1400);await shot(2);
 }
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
      let launch=[6,7].includes(game.i)?flightBrowser:startChrome;browser=await launch([rule,...rules]).catch(()=>launch([rule,...rules]));
      await bounded(measure(browser,game,row,active),199500);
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

async function flightBrowser(rules){
 return require("playwright").chromium.launch({channel:"chrome",chromiumSandbox:true,env:{PATH:process.env.PATH,HOME:process.env.HOME,LANG:"en_US.UTF-8"},timeout:23000,
 args:["--mute-audio","--no-proxy-server","--disable-quic","--use-angle=swiftshader","--use-vulkan=swiftshader","--enable-features=Vulkan,WebGPUService","--force-webrtc-ip-handling-policy=disable_non_proxied_udp","--host-resolver-rules="+[...rules.filter(Boolean),"MAP * ~NOTFOUND"].join(", ")]});
}
