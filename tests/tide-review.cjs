"use strict";
const {startChrome,resolveHost,cdns,urlFor,allowed,inspect,thumbnail}=require("../scripts/capture.cjs");
const {colors}=require("./matrix-browser.cjs");
const [device,group]=process.argv.slice(2),touch=device==="touch",sleep=n=>new Promise(r=>setTimeout(r,n));
const input=[["https://jeantimex.github.io/Intertidal/","jeantimex","2137002722973171827"],["https://semarangquest.web.id/","bryanonchain","2137155506187952407"],["https://games.snktcodes.com/nashta-knockout/","snktcodes","2137209697837134271"],["https://luohua-phz.pages.dev/","gkxspace","2137495909508558906"],["https://spaceatlas.ai/","realwill_t","2137290510171537578"],["https://wings-of-tide.pages.dev/","vib3coded","2137580914502684880"],["https://hokkaido-snow-rush.biz.id/","TheWisemaker","2137152995611869535"],["https://cyberswing.nishchayv-app.com/","nishchay_veer","2137130755260289415"],["https://mumbai3d.pages.dev/","AlexBerrnarddo","2136873907995148299"],["https://sofiacity.pages.dev/","aantonov_","2137509490672992524"]];
const emit=(k,data)=>console.log(k+" "+JSON.stringify(data).replaceAll("::","--"));

async function credits(){
 for(const [i,[url,u,id]] of input.entries()){if(i!==2)continue;
   try{
    let r=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(7500)});let html=(await r.text()).slice(0,550000);
    let meta=[...html.matchAll(/<meta\s[^>]{1,850}>/ig)].map(m=>m[0]).filter(t=>/description|author|twitter:creator/i.test(t)).map(t=>t.slice(0,280));
    emit("ORIGIN",{i,status:r.status,title:html.match(/<title[^>]*>([^<]{1,180})/i)?.[1],policy:r.headers.get("x-frame-options"),frame:r.headers.get("content-security-policy")?.match(/frame-ancestors[^;]*/i)?.[0],author:html.toLowerCase().includes(u.toLowerCase()),meta:meta.slice(0,3),links:[...new Set(html.match(/https:\/\/(?:x\.com|github\.com|twitter\.com|snktcodes\.com)\/[a-z0-9_.\/-]*/gi)||[])].slice(0,8)});
   }catch{}
   if(!id)continue;
   for(const api of ["api.fxtwitter.com","api.vxtwitter.com"]){
    try{const resp=await fetch("https://"+api+"/"+u+"/status/"+id,{redirect:"error",signal:AbortSignal.timeout(6600)});if(!resp.ok)continue;
    const json=await resp.json(),post=json.tweet||json,author=post.author?.screen_name||post.user_screen_name;
    if(String(post.id||post.tweetID)!==id||author?.toLowerCase()!==u.toLowerCase())continue;
    emit("CREDIT",{i,author,api,likes:post.likes,link:JSON.stringify(post).includes(new URL(url).host),text:post.text?.slice(0,330)});break}catch{}
   }
 }
}
const shell="https://tabtourist.com/";
async function flightBrowser(rules){
 return require("playwright").chromium.launch({channel:"chrome",chromiumSandbox:true,env:{PATH:process.env.PATH,HOME:process.env.HOME,LANG:"en_US.UTF-8"},timeout:13000,
 args:["--mute-audio","--no-proxy-server","--disable-quic","--use-angle=swiftshader","--use-vulkan=swiftshader","--enable-features=Vulkan,WebGPUService","--force-webrtc-ip-handling-policy=disable_non_proxied_udp","--host-resolver-rules="+[...rules.filter(Boolean),"MAP * ~NOTFOUND"].join(", ")]});
}
async function review(i,rules){
 const site=urlFor(input[i][0]),row={i,device};
 const host=await resolveHost(site.hostname);if(!host)return emit("REPORT",{...row,dns:true});
 let browser;for(let pass=0;pass<2&&!browser;pass++)browser=await (i===0?flightBrowser:startChrome)([host,...rules]).catch(()=>null);if(!browser)return emit("REPORT",{...row,error:"browser"});
 const limit=setTimeout(()=>{row.expired=true;browser.close().catch(()=>{})},418000);
 try{
 const ctx=await browser.newContext({viewport:touch?{width:316,height:592}:{width:480,height:270},isMobile:touch,hasTouch:touch,permissions:[],serviceWorkers:"block",acceptDownloads:false});
 await ctx.routeWebSocket("**/*",s=>s.close());
 let count=0,bytes=0;
 const p=await ctx.newPage();
 p.setDefaultTimeout(22500);p.on("popup",q=>q.close().catch(()=>{}));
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
  const n=await colors(p,20000).catch(()=>0);
  emit("VIEW",{i,label,clock,n,canvas:s.canvas,loading:s.loading,menu:s.menu,t});
  
  const shot=await p.screenshot({type:"jpeg",quality:84,timeout:23500});
  const image=await p.evaluate(thumbnail,shot.toString("base64")) || await p.evaluate(async b=>{const a=new Image();a.src="data:image/jpeg;base64,"+b;await a.decode();const t=document.createElement("canvas");t.width=touchWidth(a);function touchWidth(img){return img.width>img.height?480:230}t.height=Math.round(t.width*a.height/a.width);t.getContext("2d").drawImage(a,0,0,t.width,t.height);return t.toDataURL("image/webp",.78).split(",")[1]},shot.toString("base64"));
  if(image&&image.length<=87000)for(let k=0;k<image.length;k+=5900)console.log("TILE "+i+" "+label+" "+k+" "+image.slice(k,k+5900));
 };
 const tap=async pattern=>{const loc=f.getByText(pattern).filter({visible:true}).first();if(!await loc.isVisible())return false;await action(loc);return true};
 const buttons=async()=>f.locator("button:visible,[role=button]:visible").evaluateAll(bs=>bs.map(b=>[b.innerText?.slice(0,65),b.getAttribute('aria-label')?.slice(0,60)]).slice(0,25));
 const drag=async(x,y,X,Y)=>{await guard();const c=await p.context().newCDPSession(p);for(let n=0;n<=15;n++){await c.send("Input.dispatchTouchEvent",{type:n?"touchMove":"touchStart",touchPoints:[{x:x+(X-x)*n/15,y:y+(Y-y)*n/15}]});await sleep(75)}await sleep(600);await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})};
 const key=async(k,delay=150)=>{await guard();if(await f.locator("input:focus,textarea:focus,[contenteditable]:focus").count())throw Error("input focused");await p.keyboard.press(k,{delay})};


 const button=async re=>{const l=f.getByRole("button",{name:re}).filter({visible:true}).first();if(await l.isVisible()){await action(l);return true}return false};
 const record=async label=>{emit('STEP',{i,label,ms:Date.now()-start,buttons:await buttons(),t:await text()});await snap(label)};
 await sleep(7200);row.open=await text();await guard();
 if(i===2){
  await tap(/^Practice$/i);await sleep(2700);await button(/^Next/i);await sleep(3100);

  if(!await button(/^fight/i))throw Error("fight");
  const now=Date.now();
  while(Date.now()-now<225000){
    if(await button(/^skip(?: intro| tutorial)?$/i))await sleep(800);
    if(/\bP1\b.*CPU.*0:0[1-9]/i.test(await text()))break;
    await sleep(4100);
  }
  await record("round");await guard();
  if(touch){await button(/jump|hop/i);await sleep(950);await button(/punch|attack|special|hit/i)}
  else{await key("w",900);await key("d",2400);await key("j",700)}
  await sleep(1200);await record("move");
  if(touch){
    const opts=await f.locator("button:visible,[role=button]:visible").evaluateAll(bs=>bs.map(b=>[b.innerText,b.getAttribute("aria-label"),b.getBoundingClientRect().toJSON()]));
    const jump=opts.find(b=>/jump|hop|attack|punch|hit/i.test(b[0]+" "+b[1]));
    if(jump){const {x,y,width,height}=jump[2];await drag(x+width/2,y+height/2,x+width/2+2,y+height/2)}
  }else{await key("a",2800);await key("w",1000)}
  await record("again");
  if(!await button(/^pause/i)&&!touch)await key("Escape");
  await sleep(1200);await record("pause");
  if(await button(/^keep fighting|^resume/i)){await sleep(1700);await record("back")}
 }
 }catch(err){row.error=String(err.message).split("\n")[0].slice(0,110)}
 finally{clearTimeout(limit);await browser.close().catch(()=>{});emit("REPORT",row)}
}
(async()=>{const rules=await Promise.all(cdns.map(resolveHost));await review(2,rules)})().catch(()=>{process.exitCode=1});
