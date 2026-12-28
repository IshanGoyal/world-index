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
     emit("CREDIT",{i,service,seen,link:s.includes(new URL(url).host),likes:post.likes});
     if(seen)break;
    }catch{}
   }
 }
}
const shell="https://tabtourist.com/";
async function review(i,rules){
 const site=urlFor(input[i][0]),row={i,device};
 const host=await resolveHost(site.hostname);if(!host)return emit("REPORT",{...row,dns:true});
 const browser=await startChrome([host,...rules]);
 const limit=setTimeout(()=>{row.expired=true;browser.close().catch(()=>{})},119000);
 try{
 const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:864,height:486},isMobile:touch,hasTouch:touch,permissions:[],serviceWorkers:"block",acceptDownloads:false});
 await ctx.routeWebSocket("**/*",s=>s.close());
 let count=0,bytes=0;
 const p=await ctx.newPage();
 p.setDefaultTimeout(7500);p.on("popup",q=>q.close().catch(()=>{}));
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
 const text=async()=> (await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,370);
 const guard=async()=>{if(f.url()!==site.href&&!(i===3&&f.url()===site.origin+"/deep-mine/play/web47/index.html?lang=en"))throw Error("route");const state=await f.evaluate(inspect);if(state.blocked)throw Error("blocked");return state};
 const action=async loc=>{await guard();await loc.waitFor({state:"visible",timeout:17000});if(!await loc.evaluate(e=>!e.closest("a,form")&&!e.form&&!e.hasAttribute("form")))throw Error("form");await (touch?loc.tap({timeout:6200}):loc.click({timeout:6200}));};
 const btn=name=>f.getByRole("button",{name,exact:true}).first();
 const snap=async label=>{
  const s=await guard();const t=await text();const clock=Date.now()-start;
  const n=await colors(p,9500).catch(()=>0);
  emit("VIEW",{i,label,clock,n,canvas:s.canvas,loading:s.loading,menu:s.menu,t});
  if(!s.canvas&&!s.svg&&i!==9&&i!==1)return;
  const shot=await p.screenshot({type:"jpeg",quality:84,timeout:13000});
  const image=await p.evaluate(thumbnail,shot.toString("base64"));
  if(image&&image.length<=87000)for(let k=0;k<image.length;k+=5900)console.log("TILE "+i+" "+label+" "+k+" "+image.slice(k,k+5900));
 };
 const visible=async pattern=>f.getByText(pattern).first().waitFor({state:"visible",timeout:68000});
 await sleep(3300);await guard();row.open=await text();
 if(i===7){
  await action(btn("Walk"));await sleep(1500);row.before=await text();
  await action(f.getByRole("navigation",{name:"Rooms"}).getByRole("button",{name:"Boulder cave",exact:true}));
  await visible(/Reset every Tuesday/i);await sleep(1800);await snap("boulder");
  await action(f.getByRole("navigation",{name:"Rooms"}).getByRole("button",{name:"Lead wall",exact:true}));await sleep(2400);await snap("wall");
 }else if(i===8){
  await btn("Midday (L)").or(f.getByRole("button",{name:/midday|daylight|noon|night/i})).first().waitFor({state:"visible",timeout:78000}).catch(()=>{});
  row.before=await text();await snap("arrival");
  if(!touch){await p.mouse.click(420,247);await p.keyboard.press("ArrowUp",{delay:900})}
  else{const c=await p.context().newCDPSession(p);for(let x=287;x>84;x-=25){await c.send("Input.dispatchTouchEvent",{type:x===287?"touchStart":"touchMove",touchPoints:[{x,y:401}]});await sleep(120)}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
  await sleep(1200);await snap("bike");
  const l=f.getByRole("button",{name:/midday|daylight|noon|night/i}).first();
  if(await l.isVisible()){await action(l);await sleep(2200);await snap("sun")}
 }else if(i===10){
  await btn("Visite").waitFor({state:"visible",timeout:58000});
  await sleep(1100);row.before=await text();await snap("street");
  const sel=f.locator("select").filter({has:f.locator("option",{hasText:"Arc de Triomphe"})}).first();
  if(!touch&&await sel.isVisible()){await sel.selectOption({label:"Arc de Triomphe"});await sleep(4200);await snap("arch")}
  await action(btn("Visite"));await sleep(4900);await snap("tour");
  const next=f.getByRole("button",{name:/^(suivant|étape suivante|prochain|next|suivante)/i}).first();
  if(await next.isVisible()){await action(next);await sleep(3400);await snap("next")}
 }else if(i===3){
  await action(btn("Play Deep Mine"));await sleep(2500);
  const inner=await f.locator("dialog iframe, [role=dialog] iframe, #game iframe, iframe:visible").first().elementHandle();
  f=await inner.contentFrame();await btn("Play").waitFor({state:"visible",timeout:35000});await action(btn("Play"));
  row.before=await text();await action(btn("Start"));await sleep(8500);await snap("mine");
  if(!touch){await p.keyboard.press("d",{delay:2000});await p.keyboard.press("a",{delay:1300});await sleep(850);await snap("move")}
 }else if(i===6){
  await sleep(4200);row.before=await text();await snap("hill");
  const play=f.getByRole("button",{name:/^(begin|start|walk|begin yatra|start yatra|begin the walk|start walking|begin vandana|start vandana|begin the journey)/i}).first();
  if(await play.isVisible()){await action(play);await sleep(4600);await snap("path")}
  if(await btn("Stops").isVisible()){await action(btn("Stops"));await sleep(1700);row.stops=await text();
   const stop=f.getByRole("button",{name:/Gautam|Jal Mandir|Parasnath|Parshvanath|Chandraprabhu/i}).first();
   if(await stop.isVisible()){await action(stop);await sleep(4100);await snap("stop")}}
 }else{
  await sleep(5900);await snap("first");row.before=await text();
  const go=f.getByRole("button",{name:/^(enter|explore|next|start|open postcard|walk|begin|次へ|入場|はじめる|スタート)/i}).first();
  if(await go.isVisible()){await action(go);await sleep(2400)}
  if(!touch)await p.keyboard.press("ArrowRight",{delay:1100});
  else{const c=await p.context().newCDPSession(p);for(let x=298;x>=64;x-=18){await c.send("Input.dispatchTouchEvent",{type:x===298?"touchStart":"touchMove",touchPoints:[{x,y:377}]});await sleep(48)}await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
  await sleep(2100);await snap("after");
 }
 }catch(err){row.error=String(err.message).split("\n")[0].slice(0,118)}
 finally{clearTimeout(limit);await browser.close().catch(()=>{});emit("REPORT",row)}
}
(async()=>{
 const rules=await Promise.all(cdns.map(resolveHost));
 const attribution=group==="journeys"&&!touch?credits():Promise.resolve();
 for(const i of ({cities:[10,8],journeys:[3,6],places:[7,1,9]})[group]) await review(i,rules);
 await attribution;
})().catch(()=>{process.exitCode=1});
