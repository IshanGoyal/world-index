"use strict";
const {inputs}=require("../scripts/live-worlds.cjs");
const {games}=require("../scripts/tour-quality.cjs");
const picks=require("../src/tour-picks.js");
const {unavailable,validity}=require("../src/hosted.js");
const {resolveHost,cdns:deps,startChrome}=require("../scripts/capture.cjs");
const device=process.env.DEVICE,shard=Number(process.env.SHARD||0),shards=Number(process.env.SHARDS||1);
if(!["desktop","touch"].includes(device)||!Number.isInteger(shard)||!Number.isInteger(shards)||shard<0||shard>=shards)throw Error("Invalid profile");
const mobile=device==="touch",renew=process.env.RENEW_ONLY==="1";
const queue=require("./roam-targets.json").filter((g,k)=>Math.floor(k/4)===shard).map(g=>({...g,id:require("node:crypto").createHash("sha256").update(new URL(g.url).href).digest("hex").slice(0,12)}));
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
  const img=await page.screenshot({type:"jpeg",quality:77,timeout:13000});
  const raw=await page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=Math.min(260,Math.round(260*image.width/image.height));c.height=Math.round(c.width*image.height/image.width);
    const k=c.width/image.width,w=image.width*k,h=image.height*k;
    ctx.drawImage(image,0,0,w,h);image.close();
    let a=ctx.getImageData(0,0,c.width,c.height).data,cs=new Set();
    for(let k=0;k<a.length;k+=16)cs.add(((a[k]>>4)<<8)|((a[k+1]>>4)<<4)|(a[k+2]>>4));return [c.toDataURL("image/webp",.70).split(",")[1],cs.size];
  },img.toString("base64"));
  const chunks=raw[0].match(/.{1,7200}/g);
  chunks.forEach((s,i)=>console.log("TT_ART"+tag,id,i,chunks.length,s));return raw[1];
}
async function measure(browser,game,row,active){
  const url=new URL(game.hostedUrl||game.url);
  const land=mobile||false&&(game.landscape||game.id==="e1430a32a099"||game.id==="5c6072b4d952");
  const ctx=await browser.newContext({viewport:mobile?(land?{width:720,height:360}:{width:390,height:844}):game.i===2?{width:660,height:416}:{width:660,height:416},...(mobile?{userAgent:require("playwright").devices["Pixel 5"]?.userAgent||require("playwright").devices["Pixel 7"]?.userAgent}:{}),deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
      if(nav?u.href===url.href.split("#")[0]||(game.id==="c81cd424aab1"&&u.href===akwa):u.origin===url.origin||cdns.has(u.origin))return r.continue();
    }catch{}
    return r.abort();
  });
  page.on("response",r=>{if(r.url()===url.href.split("#")[0]&&r.request().isNavigationRequest())row.http=r.status();});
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
  await f.waitForURL(u=>sameRoute(u.href)||u.protocol==="chrome-error:",{waitUntil:"domcontentloaded",timeout:active?18000:6900});
  if(!sameRoute(f.url())||row.http!==200||row.block)return;
  row.document=true;
  const summary=await f.evaluate(()=>({
    guard:!!document.querySelector('input[type=password],input[type=email],form[action*=login]'),
    canvas:!!document.querySelector("canvas")
  }));
  if(summary.guard){row.guard=true;return;}
  row.canvas=summary.canvas;

 const i=game.i,pause=t=>page.waitForTimeout(t),act=[];
 const valid=async()=>!f.isDetached()&&(sameRoute(f.url()))&&!row.block&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],form[action*=login]')&&!document.activeElement?.closest('input,textarea,select,form,[contenteditable=true]'));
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


 // Do not act in accounts, rooms, forms or on direct-only hosts.
 if(game.direct||game.hold){row.act=[];row.directOnly=true;return}
 const read=async()=>f.evaluate(()=>{
    const body=document.body.innerText.replace(/\s+/g," ").trim();
    const buttons=[...document.querySelectorAll("button,[role=button],.btn")].filter(e=>e.getClientRects().length&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>e.innerText?.trim().slice(0,35)).filter(Boolean).slice(0,14);
    const canv=[...document.querySelectorAll('canvas')].some(e=>{let b=e.getBoundingClientRect();return b.width*b.height>innerHeight*innerWidth*.34});
    return [body.slice(0,280),buttons,canv,/sign in|log in|sign up|subscribe|enter.*(email|password)|connect wallet|privacy policy.*agree|age verification/i.test(body.slice(0,800))]
 });
 if(!game.probe){await pause(3600);const passive=await read();row.canvas=passive[2];row.guard=passive[3];row.before=passive[3]?[]:passive.slice(0,2);row.passive=true;row.ms=Date.now()-start;return}
 await pause(7900);if(!await valid())throw Error('guard');
 let state=await read();
 const begin=/^[\s▶►▷]*(?:start exploring|start game|start adventure|enter world|enter city|explore freely|press to start|play offline|enter the grounds|enter the city|play as rono|fly the tuk-tuk|drive it|play as guest|onto the ice|new game|войти в город|はじめる|enter the grounds when ready|explore campus|walk freely|开始游戏|explore delhi|start at the gate|step outside|play\s+free roam, no timer|खेल शुरू|ขับรถ|play\s+solo, right now|play in thane|just walk|play anyway, with simple graphics|free roam – deccan gymkhana|play solo|play|start|enter|explore meadow|new journey|ride from perry st|stage 1.*200 m.*|enter the valley|explore forest|start engine|fly freely.*|start flight.*|play game.*|set sail|new drive|take the handlebars|enter kowloon|begin journey|enter barovia|press to begin|start race|free flight|走进森林.*|start the sleigh|free sail\s+take the ferry anywhere|start free roam|start run|ride to the sea|play free roam|go back to 1520|开始飞行|ゲームスタート|enter house|start the night|enter bay|pular abertura esc|click to start|起飞|踏入仙途|hrát|进入星港.*|はじめから|직접 탐사|explore|drive|ride|fly|walk|go|explorar|entrar|volar|iniciar|start (?:game|tour|driving|riding|walking|exploring|flight)|play (?:now|solo|offline)|free roam|single player|solo|starten|jugar|empezar|jogar|começar|jouer|démarrer|commencer|inizia|開始|スタート|开始|시작)(?:[.! \s»→↗›▶]*)$/i;
 if(state[3]){row.guard=true;return}
 if(!state[2]||/loading|preparing|building|downloading/i.test(state[0])){await pause(6900);state=await read()}
 if(!await valid()||state[3]){row.guard=true;return}
 for(let tries=0;tries<1&&!state[1].some(x=>begin.test(x))&&(!state[2]||/loading|preparing|building/i.test(state[0]));tries++){await pause(4300);state=await read();if(state[3]||!await valid())return}
 if(i===167&&state[2]){if(await point(w*.50,h*.862,125))await pause(5800)}
 else if(i===121&&state[2]){if(await point(w*.59,h*.89,125))await pause(5900)}
 else if([120,197,20,33,58,26,70,110].includes(i)){
 const el=f.getByText(i===120?/^Free Roam$/i:i===197?/^Enter World$/i:i===20?/click to fly/i:i===33?/take the handlebars/i:i===58?/^start driving$/i:i===26?/press to begin/i:i===70?/ride from perry st/i:/^stage 1.*200 m/i).first();
 try{await el.waitFor({state:"visible",timeout:9000});let b=await el.boundingBox();if(b&&await point(b.x+b.width/2,b.y+b.height/2,120,0,0,false))await pause(7200);
 if(i===26)await button(/^new journey$/i,5000)}catch{}}
 else if(state[1].some(x=>begin.test(x))){let label=state[1].find(x=>begin.test(x));if(await button(begin,6700))row.started=label}
 else if(/(?:press|hit) (?:the )?(?:enter|return)(?!.*name)/i.test(state[0])&&!mobile){await key("Enter");await pause(2000)}
 state=await read();
 if(!state[2]||/loading|preparing|building|downloading/i.test(state[0])){await pause(6200);state=await read()}
 
 if(i===686&&!mobile&&/enter/i.test(state[0])){await key("Enter");await pause(3000)}
 await pause(2200);
 row.before=state.slice(0,2);row.canvas=state[2];
 if(!state[2]||state[3]||!await valid())return;
 const snap=async t=>{
   if(!await valid())throw Error("guard");row.act=act;row.ms=Date.now()-start;row.colors=(await cover(page,game.id,t).catch(()=>0))||row.colors||0;
 };
 await snap(1);
 let p=false;
 if(!mobile&&![4,13,37,58,120,121,167,197].includes(i))await point(w*.52,h*.53,95);
 if(mobile){
    
    
    if(i===13)p=await point(166,311,3200,0,-63,false); if(i===37)p=await point(69,276,3400,0,-52,false); if(i===58)p=await point(674,303,3000,0,0,false); if(i===22)p=await point(680,324,3000,0,0,false); if(!p)p=await button(/^(?:gas|accelerate|throttle|forward|drive forward|▲|↑|⬆|pedal)$/i,360,2300);
    if(!p)p=await point(.114*w,.808*h,2900,0,-76);
    if(!p)p=await point(.72*w,.52*h,180,-91,3);
 }else{
    if(/arrow|↑/i.test(state[0])&&!/WASD|W\/S/i.test(state[0]))await key("ArrowUp",2600);
    else await key("w",3850);
 }
 await pause(480);row.after=(await read())[0];await snap(2);
 if(mobile)await point(.74*w,.54*h,520,-147,-3);
 else {await key("ArrowUp",900);await key("a",1450);await point(.7*w,.54*h,320,-117,0)}
 await pause(530);row.final=(await read())[0];await snap(3);
 row.ms=Date.now()-start;row.act=act;
}
async function run(game){
  const row={id:game.id,device,i:game.i};
  const active=true;
  let browser;
  try{
    if(game.mirrorOnly){
      browser=await startChrome([]);
      await bounded(require("./potku-weekly.cjs")({browser,game,mobile,row,colors}),125000);
      return;
    }
    const u=new URL(game.hostedUrl||game.url);
    if(unavailable(game.url,Infinity)||game.status==="paused"||u.protocol!=="https:"||u.username||u.password||u.port||
       !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)||/(^|\.)(localhost|internal|test|local|onion|tabtourist\.com)$/.test(u.hostname)||/[<>"';]/.test(u.href))row.hold=true;
    else{
      const rule=await resolveHost(u.hostname);
      if(!rule||deps.includes(u.hostname))throw Error("Unresolved route");
      let launch=startChrome;browser=await launch([rule,...rules]).catch(()=>launch([rule,...rules]));
      await bounded(measure(browser,game,row,active),game.probe?145000:36000);
    }
  }catch(e){console.log("STOP",game.i,e.name,e.message.slice(0,120));row.error=e.message==="deadline"?"timeout":e.name;}
  finally{
    const outcome=row.proof&&!row.error?"interaction-confirmed":row.hold?"held":row.block?"blocked":row.guard?"form":row.http&&row.http!==200?"http":row.error?"inconclusive":row.canvas?"canvas":"unverified";
    reports.push({...row,outcome});
    console.log("TT_RESULT",JSON.stringify({...row,outcome}));
    if(browser)await bounded(browser.close(),2200).catch(()=>{});
  }
}
(async()=>{rules=await Promise.all(deps.map(resolveHost));let next=0;async function worker(){while(next<queue.length)await run(queue[next++])}await Promise.all([worker(),worker()])})();

