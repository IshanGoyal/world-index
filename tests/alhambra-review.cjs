"use strict";
const {startChrome,resolveHost,cdns,urlFor,allowed,inspect,thumbnail}=require("../scripts/capture.cjs");
const {colors}=require("./matrix-browser.cjs");
const [device]=process.argv.slice(2),touch=device==="touch",sleep=n=>new Promise(r=>setTimeout(r,n));
const input=[["https://alhambra.lazaroes.com/en/","_dlazaro","2137677836668612673"]];
const emit=(k,data)=>console.log(k+" "+JSON.stringify(data).replaceAll("::","--"));

const shell="https://tabtourist.com/";
async function review(i,rules){
 const site=urlFor(input[i][0]),row={i,device};
 const host=await resolveHost(site.hostname);if(!host)return emit("REPORT",{...row,dns:true});
 let browser;for(let pass=0;pass<2&&!browser;pass++)browser=await startChrome([host,...rules]).catch(()=>null);if(!browser)return emit("REPORT",{...row,error:"browser"});
 const limit=setTimeout(()=>{row.expired=true;browser.close().catch(()=>{})},330000);
 try{
 const ctx=await browser.newContext({viewport:touch?{width:375,height:690}:{width:640,height:360},isMobile:touch,hasTouch:touch,permissions:[],serviceWorkers:"block",acceptDownloads:false});
 await ctx.routeWebSocket("**/*",s=>s.close());
 let count=0,bytes=0;
 const p=await ctx.newPage();
 p.setDefaultTimeout(55000);p.on("popup",q=>q.close().catch(()=>{}));
 p.on("response",r=>{bytes+=Number(r.headers()["content-length"])||0;if(r.url()===site.href)row.http=r.status()});
 await ctx.route("**/*",route=>{
  const req=route.request();
  if(req.isNavigationRequest()&&req.url()===shell&&req.frame()===p.mainFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{margin:0;border:none;width:100vw;height:100vh;overflow:hidden}</style><body>'});
  let ok=allowed(req,site);
  return ok&&++count<=1150&&bytes<191000000?route.continue():route.abort();
 });
 await p.goto(shell);
 await p.evaluate(async url=>{
   const wrap=document.createElement("iframe");
   wrap.referrerPolicy="no-referrer";
   wrap.setAttribute("allow","fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'");
   wrap.srcdoc='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; style-src \'unsafe-inline\'; frame-src '+url+'"><style>body,iframe{margin:0;border:0;width:100vw;height:100vh;display:block}</style><body>';
   const ready=new Promise(r=>wrap.onload=r);
   document.body.append(wrap);await ready;
   const f=wrap.contentDocument.createElement("iframe");
   f.referrerPolicy="no-referrer";
   f.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
   f.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
   f.setAttribute("credentialless",""); f.src=url;wrap.contentDocument.body.append(f);
 },site.href);
 const start=Date.now();
 const outer=await (await p.locator("iframe").elementHandle()).contentFrame();
 let f=await (await outer.locator("iframe").elementHandle()).contentFrame();
 await f.waitForURL(site.href,{waitUntil:"domcontentloaded",timeout:20000});
 row.doc=Date.now()-start;
 const text=async()=> (await f.evaluate(()=>document.body.innerText)).replace(/\s+/g," ").slice(0,710);
 const doc=await f.evaluateHandle(()=>document);
 const guard=async()=>{const here=new URL(f.url());if(here.origin!==site.origin||!await doc.evaluate(el=>el===document))throw Error("route");const state=await f.evaluate(inspect);
 if(state.blocked){
   const solo=false&&state.account&&!state.loadError&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],input[autocomplete=username]')&&!/log ?in|sign ?up|enter your email|captcha|password|account required|access denied/i.test(document.body.innerText)&&/solo|walk alone/i.test(document.body.innerText));
   if(!solo)throw Error("blocked");
 }
 return state};
 const action=async loc=>{await guard();await loc.waitFor({state:"visible",timeout:17000});if(!await loc.evaluate(e=>!e.closest("a,form")&&!e.form&&!e.hasAttribute("form")))throw Error("form");await (touch?loc.tap({timeout:22000}):loc.click({timeout:22000}));};
 const btn=name=>f.getByRole("button",{name,exact:true}).first();
 const snap=async label=>{
  const s=await f.evaluate(inspect);const t=await text();const clock=Date.now()-start;
  emit("STATE",{label,clock,canvas:s.canvas,t});
  const shot=await p.screenshot({type:"jpeg",quality:82,timeout:59000}).catch(()=>null);
  if(!shot)return emit("DELAY",{label});
    const n=await p.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=48;c.height=32;ctx.drawImage(image,0,0,48,32);image.close();
    const p=ctx.getImageData(0,0,48,32).data, values=new Set();
    for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
    return values.size;
  },shot.toString("base64"));
  emit("VIEW",{i,label,clock:Date.now()-start,n,canvas:s.canvas,loading:s.loading,menu:s.menu,t});
  const image=await p.evaluate(thumbnail,shot.toString("base64")) || await p.evaluate(async b=>{const a=new Image();a.src="data:image/jpeg;base64,"+b;await a.decode();const t=document.createElement("canvas");t.width=touchWidth(a);function touchWidth(img){return img.width>img.height?480:230}t.height=Math.round(t.width*a.height/a.width);t.getContext("2d").drawImage(a,0,0,t.width,t.height);return t.toDataURL("image/webp",.78).split(",")[1]},shot.toString("base64"));
  if(image&&image.length<=87000)for(let k=0;k<image.length;k+=5900)console.log("TILE "+i+" "+label+" "+k+" "+image.slice(k,k+5900));
 };
 await sleep(9500);
 row.open=await text();
 await guard();
 const change=async name=>{
   const target=f.getByRole("button",{name}).first();
   if(!await target.isVisible())return false;
   await action(target);await sleep(6800);return true;
 };
 await sleep(34000);if(!await change(/^Be the cat$/i))throw Error("No cat control");
 const target=async()=>{
   await guard();
   const rect=await f.evaluate(()=>{const c=document.querySelector("canvas");if(!c)return null;
     const x=Math.round(innerWidth*.66),y=Math.round(innerHeight*.62);
     if(document.elementFromPoint(x,y)!==c)return null;
     return {x,y}});
   if(!rect)return false;
   if(touch)await p.touchscreen.tap(rect.x,rect.y);
   else {await p.mouse.move(rect.x,rect.y);await p.mouse.down();await sleep(3900);await p.mouse.up()}
   return true;
 };
 await sleep(55000);
 await snap("courtyard");
 row.aim=await target();
 await sleep(25800);
 await snap("walk");
 if(!row.aim){row.retry=await target();await sleep(21000);await snap("walkagain")}
 row.end=await text();
 }catch(err){row.error=String(err.message).split("\n")[0].slice(0,110)}
 finally{clearTimeout(limit);await browser.close().catch(()=>{});emit("REPORT",row)}
}
(async()=>{const rules=await Promise.all(cdns.map(resolveHost));await review(0,rules);})().catch(()=>{process.exitCode=1});
