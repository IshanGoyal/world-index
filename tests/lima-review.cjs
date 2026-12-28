"use strict";
const {startChrome,resolveHost,cdns,urlFor,allowed,inspect,thumbnail}=require("../scripts/capture.cjs");
const {colors}=require("./matrix-browser.cjs");
const [device,group]=process.argv.slice(2),touch=device==="touch",sleep=n=>new Promise(r=>setTimeout(r,n));
const input=[
 [
  "https://rain.dhruvsaroha.space/",
  "DhruvvSaroha",
  "2137169254067965989"
 ],
 [
  "https://oluwasefunmi.com/playground/postcards",
  "adebola_io",
  "2136481102969618872"
 ],
 [
  "https://updraftheros.com/",
  "khalidmkhatib",
  "2137278812413206765"
 ],
 [
  "https://deepest.metabladestudio.com/deep-mine/",
  "Metaknich_",
  "2136477002526011821"
 ],
 [
  "https://shotokan-111.itch.io/mieza",
  "MichaelTom12902",
  "2136638802605343167"
 ],
 [
  "https://claude.ai/artifact/C8rbN89TrP7obfhVWoA7ge",
  "00oichan",
  "2136720830235361541"
 ],
 [
  "https://sammedshikhar.pages.dev/?v=3",
  "batman_tweets",
  "2137053211634921813"
 ],
 [
  "https://motionsites-ai.github.io/climbing-gym/",
  "viktoroddy",
  "2136818149823828038"
 ],
 [
  "https://fyraftenai.dk/builds/copenhagen/",
  "emilschak",
  "2137184563470168302"
 ],
 [
  "https://yumeshima2025.odacchi.jp/",
  "is_odacchi",
  "2136757532991598825"
 ],
 [
  "https://montpellier.openworldfrance.fr/",
  "EnzoVALVASORI",
  "2137173662554026478"
 ],
 [
  "https://garua-lima.pages.dev/",
  "adam_rosler",
  "2137214499513917593"
 ]
];
const emit=(k,data)=>console.log(k+" "+JSON.stringify(data).replaceAll("::","--"));
const shell="https://tabtourist.com/";
async function review(i,rules){
 const site=urlFor(input[i][0]),row={i,device};
 const host=await resolveHost(site.hostname);if(!host)return emit("REPORT",{...row,dns:true});
 let browser;for(let pass=0;pass<2&&!browser;pass++)browser=await startChrome([host,...rules]).catch(()=>null);if(!browser)return emit("REPORT",{...row,error:"browser"});
 const limit=setTimeout(()=>{row.expired=true;browser.close().catch(()=>{})},172000);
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
  if(i===3&&req.method()==="GET"&&req.isNavigationRequest()&&!req.redirectedFrom()&&req.url()===site.origin+"/deep-mine/play/web47/index.html?lang=en")ok=true;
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
 const text=async()=> (await f.evaluate(()=>document.body.innerText)).replace(/\s+/g," ").slice(0,370);
 const guard=async()=>{if(f.url().split("#")[0]!==site.href&&!([1,10].includes(i)&&new URL(f.url()).origin===site.origin&&new URL(f.url()).pathname===site.pathname)&&!(i===3&&f.url()===site.origin+"/deep-mine/play/web47/index.html?lang=en"))throw Error("route "+new URL(f.url()).pathname.slice(0,52));const state=await f.evaluate(inspect);if(state.blocked)throw Error("blocked");return state};
 const action=async loc=>{await guard();await loc.waitFor({state:"visible",timeout:17000});if(!await loc.evaluate(e=>!e.closest("a,form")&&!e.form&&!e.hasAttribute("form")))throw Error("form");await (touch?loc.tap({timeout:22000}):loc.click({timeout:22000}));};
 const btn=name=>f.getByRole("button",{name,exact:true}).first();
 const snap=async label=>{
  const s=await guard();const t=await text();const clock=Date.now()-start;
  const n=await colors(p,20000).catch(()=>0);
  emit("VIEW",{i,label,clock,n,canvas:s.canvas,loading:s.loading,menu:s.menu,t});
  if(!s.canvas&&!s.svg&&i!==9&&i!==1)return;
  const shot=await p.screenshot({type:"jpeg",quality:84,timeout:23500});
  const image=await p.evaluate(thumbnail,shot.toString("base64"));
  if(image&&image.length<=87000)for(let k=0;k<image.length;k+=5900)console.log("TILE "+i+" "+label+" "+k+" "+image.slice(k,k+5900));
 };
 const visible=async pattern=>f.getByText(pattern).first().waitFor({state:"visible",timeout:68000});
 await sleep(i===8?14500:3700);await guard();row.open=await text();
 if(i===7){
  await sleep(20500);await snap("gym");await action(btn("Walk"));await sleep(3400);row.before=await text();
  await action(f.getByRole("navigation",{name:"Rooms"}).getByRole("button",{name:"Boulder cave",exact:true}));
  await visible(/Reset every Tuesday/i);await sleep(6800);await snap("boulder");
  await action(f.getByRole("navigation",{name:"Rooms"}).getByRole("button",{name:"Lead wall",exact:true}));await sleep(5700);await snap("wall");
 }else if(i===8){
  await f.getByText(/rides by itself|you have the handlebars/i).first().waitFor({state:"visible",timeout:59000}).catch(()=>{});await sleep(2400);
  row.before=await text();await snap("arrival");
  if(!touch){await p.mouse.click(334,193);await p.keyboard.press("ArrowUp",{delay:1600})}
  else{const c=await p.context().newCDPSession(p);for(let x=287;x>84;x-=25){await c.send("Input.dispatchTouchEvent",{type:x===287?"touchStart":"touchMove",touchPoints:[{x,y:401}]});await sleep(130)}await sleep(2000);row.held=await text();await snap("held");await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
  await sleep(1200);await snap("bike");
  const l=f.getByRole("button",{name:/midday|daylight|noon|night/i}).first();
  if(await l.isVisible()){await action(l);await sleep(2200);await snap("sun")}
 }else if(i===10){
  await sleep(35000);await snap("city");row.before=await text();
  await guard();
  if(touch){const c=await p.context().newCDPSession(p);for(let x=295;x>60;x-=17){await c.send("Input.dispatchTouchEvent",{type:x===295?"touchStart":"touchMove",touchPoints:[{x,y:371}]});await sleep(80)}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
  else {await p.mouse.move(235,232);await p.mouse.down();await p.mouse.move(496,174,{steps:14});await p.mouse.up();await p.mouse.wheel(0,-430)}
  await sleep(5600);await snap("drag");
  const sel=f.locator("select").filter({has:f.locator("option",{hasText:"Arc de Triomphe"})}).first();
  if(!touch&&await sel.isVisible()){await guard();await sel.selectOption({label:"Arc de Triomphe",timeout:6500}).catch(()=>{});await sleep(6900);await snap("arch")}
  const tour=f.getByText(/^Visite$/i).first();if(await tour.isVisible()){await action(tour);await sleep(15800);await snap("tour")}
 }else if(i===3){
  await action(btn("Play Deep Mine"));await sleep(2500);
  const inner=await f.locator("dialog iframe, [role=dialog] iframe, #game iframe, iframe:visible").first().elementHandle();
  f=await inner.contentFrame();await btn("Play").waitFor({state:"visible",timeout:35000});await action(btn("Play"));
  row.before=await text();await action(btn("Start"));await sleep(42700);await snap("mine");
  if(!touch){await p.keyboard.press("d",{delay:950});await sleep(600);await snap("walk");await p.keyboard.press("e",{delay:270});await sleep(600);await snap("gate");await p.keyboard.press("d",{delay:1100});await sleep(500);await snap("across")}
  else{
    const c=await p.context().newCDPSession(p);await guard();
    for(let x=48;x<=96;x+=6){await c.send("Input.dispatchTouchEvent",{type:x===48?"touchStart":"touchMove",touchPoints:[{x,y:792}]});await sleep(45)}
    await sleep(1090);await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await sleep(700);await snap("walk");
    emit("VIEW",{i,label:"touch",t:await f.locator("button:visible").evaluateAll(bs=>bs.map(b=>[b.innerText,b.getAttribute("aria-label")]).slice(-16))});}
 }else if(i===6){
  await sleep(13500);row.before=await text();
  const play=f.getByRole("button",{name:/^(begin|start|walk|begin the yatra|begin yatra|start yatra|begin the walk|start walking|begin vandana|start vandana|begin the journey)/i}).first();
  if(await play.isVisible()){await action(play);await sleep(5000);
 const phone=f.getByText(/^Continue on phone$/i).first();
 if(await phone.isVisible()){await action(phone);await sleep(8100)}
 await snap("path");emit("PATH",{i,label:"walk",t:await text()})}
  if(await btn("Next").isVisible()){await action(btn("Next"));await sleep(5000);await snap("next")}
 if(await btn("Stops").isVisible()){await action(btn("Stops"));await sleep(1700);row.stops=await text();
   const stop=f.getByRole("button",{name:/Gautam|Jal Mandir|Parasnath|Parshvanath|Chandraprabhu/i}).first();
   if(await stop.isVisible()){await action(stop);await sleep(8200);await snap("stop")}}
 }else{
  await sleep(14000);await snap("first");row.before=await text();
  const go=f.getByRole("button",{name:/^(enter|explore|next|start|open postcard|walk|begin|次へ|入場|はじめる|スタート)/i}).first();
  if(i===1){const postcard=f.getByText(/^Lagos$/i).first();if(await postcard.isVisible()){const b=await postcard.boundingBox(); if(b&&b.x>0&&b.y>0){await action(postcard);await sleep(34500);await snap("lagos")}}}if(await go.isVisible()){await action(go);await sleep(2400)}
  if(!touch)await p.keyboard.press("ArrowRight",{delay:1100});
  else{const c=await p.context().newCDPSession(p);for(let x=298;x>=64;x-=18){await c.send("Input.dispatchTouchEvent",{type:x===298?"touchStart":"touchMove",touchPoints:[{x,y:377}]});await sleep(48)}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
  await sleep(11700);await snap("after");
 }
 }catch(err){row.error=String(err.message).split("\n")[0].slice(0,118)}
 finally{clearTimeout(limit);await browser.close().catch(()=>{});emit("REPORT",row)}
}
(async()=>{
 const rules=await Promise.all(cdns.map(resolveHost));
 const attribution=Promise.resolve();
 for(const i of ({cities:[10],journeys:[3],phone:[6],places:[1]})[group]) await review(i,rules).catch(e=>emit("REPORT",{i,error:e.name}));
 await attribution;
})().catch(()=>{process.exitCode=1});
