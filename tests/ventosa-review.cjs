"use strict";
const {startChrome,resolveHost,cdns,urlFor,allowed,inspect,thumbnail}=require("../scripts/capture.cjs");
const {colors}=require("./matrix-browser.cjs");
const [device,group]=process.argv.slice(2),touch=device==="touch",sleep=n=>new Promise(r=>setTimeout(r,n));
const input=[["https://kumi0708.github.io/hd-2d-rendering-lab/","BeyondTheBoxCN","2137058397446906044"],["https://flight-simulator-game.antonmos25.workers.dev/","themarkvasilyev","2137245136199299261"],["https://ucsimulator.com/","YatharthBajaj4","2137232069067776314"]];
const emit=(k,data)=>console.log(k+" "+JSON.stringify(data).replaceAll("::","--"));
async function credits(){
 for(const [i,[url,user,id]] of input.entries()){
   for(const service of ["api.fxtwitter.com","api.vxtwitter.com"]){
    try{
     const resp=await fetch("https://"+service+"/"+user+"/status/"+id,{redirect:"error",signal:AbortSignal.timeout(4700)});
     if(!resp.ok)continue;
     const json=await resp.json(),post=json.tweet||json;
     const maker=post.author?.screen_name||post.user_screen_name,ref=post.id||post.tweetID;
     const seen=String(ref)===id&&maker?.toLowerCase()===user.toLowerCase();
     const s=JSON.stringify(post);
     emit("CREDIT",{i,service,seen,link:s.includes(new URL(url).host),matchesTitle:[/kumi0708|hd-2d|rendering.lab|hd2d/i,/flight|[Vv]entosa/i,/university.of.cincinnati|ucsimulator|campus|UC Simulator/i][i].test(s),kumi:s.includes('kumi0708'),engine:['claude','codex','opus 5.6','gpt-6'].filter(x=>s.toLowerCase().includes(x))});
     if(seen)break;
    }catch{}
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
 let browser;for(let pass=0;pass<2&&!browser;pass++)browser=await (i===1?flightBrowser:startChrome)([host,...rules]).catch(()=>null);if(!browser)return emit("REPORT",{...row,error:"browser"});
 const limit=setTimeout(()=>{row.expired=true;browser.close().catch(()=>{})},236000);
 try{
 const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:704,height:396},isMobile:touch,hasTouch:touch,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
   const solo=i===2&&state.account&&!state.loadError&&await f.evaluate(()=>!document.querySelector('input[type=password],input[type=email],input[autocomplete=username]')&&!/log ?in|sign ?up|enter your email|captcha|password|account required|access denied/i.test(document.body.innerText)&&/solo|walk alone/i.test(document.body.innerText));
   if(!solo)throw Error("blocked");
 }
 return state};
 const action=async loc=>{await guard();await loc.waitFor({state:"visible",timeout:17000});if(!await loc.evaluate(e=>!e.closest("a,form")&&!e.form&&!e.hasAttribute("form")))throw Error("form");await (touch?loc.tap({timeout:22000}):loc.click({timeout:22000}));};
 const btn=name=>f.getByRole("button",{name,exact:true}).first();
 const snap=async label=>{
  const s=await guard();const t=await text();const clock=Date.now()-start;
  const n=await colors(p,20000).catch(()=>0);
  emit("VIEW",{i,label,clock,n,canvas:s.canvas,loading:s.loading,menu:s.menu,t});
  
  const shot=await p.screenshot({type:"jpeg",quality:84,timeout:23500});
  const image=await p.evaluate(thumbnail,shot.toString("base64"));
  if(image&&image.length<=87000)for(let k=0;k<image.length;k+=5900)console.log("TILE "+i+" "+label+" "+k+" "+image.slice(k,k+5900));
 };
 const tap=async pattern=>{const loc=f.getByText(pattern).filter({visible:true}).first();if(!await loc.isVisible())return false;await action(loc);return true};
 const buttons=async()=>f.locator("button:visible,[role=button]:visible").evaluateAll(bs=>bs.map(b=>[b.innerText?.slice(0,65),b.getAttribute('aria-label')?.slice(0,60)]).slice(0,25));
 const drag=async(x,y,X,Y)=>{await guard();const c=await p.context().newCDPSession(p);for(let n=0;n<=15;n++){await c.send("Input.dispatchTouchEvent",{type:n?"touchMove":"touchStart",touchPoints:[{x:x+(X-x)*n/15,y:y+(Y-y)*n/15}]});await sleep(75)}await sleep(600);await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})};
 const key=async(k,delay=150)=>{await guard();if(await f.locator("input:focus,textarea:focus,[contenteditable]:focus").count())throw Error("input focused");await p.keyboard.press(k,{delay})};
 await sleep(i===0?7800:i===1?14700:18500);
 row.open=await text();row.buttons=await buttons();await guard();await snap("entry");
 if(i===0){
  await tap(/^Night$/i);await sleep(2100);
  const tog=f.getByRole("button",{name:"toggle"}).first();if(await tog.isVisible())await action(tog);await sleep(2200);await snap("lights");
  const canvas=f.locator("canvas:visible").first();
  if(touch){await action(canvas);await sleep(900);await guard();if(await f.evaluate(()=>document.elementFromPoint(265,295)?.tagName==="CANVAS"))await p.touchscreen.tap(265,295);}
  else{await action(canvas);await key("w",1700)}
  await sleep(2800);await snap("walk");
  if(touch){if(await f.evaluate(()=>document.elementFromPoint(75,515)?.tagName==="CANVAS"))await p.touchscreen.tap(75,515)}
  else await key("d",1800);
  await sleep(3800);await snap("move");
 }else if(i===2){
  const solo=f.getByRole("button",{name:/solo.*walk alone/i}).first();
  await solo.waitFor({state:"visible",timeout:72000}).catch(()=>{});
  if(await solo.isVisible())await action(solo);else if(!await tap(/^Solo$/i))throw Error("missing solo");
  await sleep(4600);
  if(await tap(/^Skip$/i))await sleep(2500);
  await sleep(13000);row.buttons2=await buttons();await snap("solo");
  if(touch)await action(f.getByRole("button",{name:/^Bike$/i}).first());else await key("b");
  await sleep(2100);await snap("bike");
  if(touch){await drag(71,695,70,592)}else await key("w",2300);
  await sleep(800);await snap("road");if(touch)await tap(/^Fly$/i);else await key("f");await sleep(2800);await snap("fly");
 }else{
  row.gpu=await f.evaluate(async()=>{try{return !!await navigator.gpu?.requestAdapter()}catch{return false}});let started=false;
  for(let n=0;n<5;n++){
    const msg=await text();
    if(/press (any key|enter|space)/i.test(msg)&&!touch){await key(/space/i.test(msg)?"Space":"Enter");started=true;break}
    if(await tap(/^(?:[▶▷ ]*)?(?:fly(?: now)?|go fly|begin(?: flight)?|start(?: flight| game| flying| simulation)?|launch(?: flight)?|enter(?: cockpit)?|play|take off|tap to (?:start|begin|fly)|click to (?:start|begin|fly)|skip intro|continue)(?:[ →▶▷]*)$/i)){started=true;break}
    await sleep(4200)
  }
  row.started=started;await sleep(4600);row.stage=await text();row.buttons2=await buttons();await snap("plane");
  if(row.stage.includes("needs WebGPU"))return; if(!started&&await f.locator("canvas:visible").count()&&!row.buttons2.length)await action(f.locator("canvas:visible").first());
  if(touch){await drag(79,642,79,458)}else{await key('ArrowUp',1400);await key("ArrowLeft",1600)}
  await sleep(1800);await snap("turn");
  if(touch){await drag(290,628,210,628)}else{await key("v");await key("w",1500)}
  await sleep(2400);await snap("view")
 }
 }catch(err){row.error=String(err.message).split("\n")[0].slice(0,110)}
 finally{clearTimeout(limit);await browser.close().catch(()=>{});emit("REPORT",row)}
}
(async()=>{const rules=await Promise.all(cdns.map(resolveHost));const attribution=Promise.resolve();await review(+group,rules);await attribution})().catch(()=>{process.exitCode=1});
