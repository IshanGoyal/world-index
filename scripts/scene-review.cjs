"use strict";
const {collection}=require("./collection.cjs");
const {inspect,resolveHost,allowed,cdns,startChrome,urlFor,thumbnail}=require("./capture.cjs");
const {parseCatalog}=require("./capture.cjs");
const fs=require("node:fs");
const {get}=require("node:https");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const data=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const todo=collection().filter(w=>!w.preview);
const batch=Number(process.argv[2]);
const ids=["5f46f029cd8a","3d7082b92f62","de12f8bdba01","c12987599139","77241e1e3221","eeba643d96b8","d2b37c56b3f0","57ba90a091bd","20a3c262bc3d","768d66bd38d8","d6199010485a","72120d1ebec6","84387cc20dfc","8e43176f7fb3","a3171f949037","aa8e6450e63a","b1c0830cd862","66562a41c218","c24c0c2aa014","94b7cd72e87e","b27eaba52730","a74723e5911d","19068000e4eb","fbd49154a2b5","0edb36d819f1","eab63025112e","72339da2d2cf","26c19174177f","037814c6df21","a89d3d475979","a9f2abbd1eaa","194ba9335935","b4dc44b59f68","7f1b146695ce","488369d3010c","93467250f0aa","b24f7f6331e4","f85957b38ad8","e62865ac2b9b","6c031e09e218","6da11a5d4b26","e85349608f5d","c6735a171d9e","03b55ecd994c","d20e2df603e4","9decb6a08423","9a81a431311f","121476d82423","babd9dab3fa6","c8f94ac78694","8d40365c8f71","633ec0170c5e","d063eac90608","4dd13387503d","c0f3f5c50be5","ab0a8f5ae7a6","a5f326a79f07","fb86c4e484f8","4507d1da591a","07066da3db99","bf9dc4e91984","dfbb6f601bf6","8d35c51cfe3f","e7d7c2c2d1cb","1b0c9ed4a7ee","5691341cf20c","e5c8395cc25f","4ddb0d2cacfe","f500a5a51cf0","6608cbfc438c","f5ad56ae5f23","f81c836efbfd","3568b4caba24","8d519dad6689","30eaf851e9aa","4c761d524cfd","4c25ec0d37bc","367cdf9f272d","04f520d4e7ad","58ad7326c169","a65a4e6e4858","402d6eaba417","3d4df0e54509","f59447f383d8","3d8907314057","ef09d5ea20bb","24fded51e0d5","8f53bacb52ca","87649746febe","0d5b215b8628","1c9d90627c10","85d348507aa0","a651daac9d49","0c1a0c087bab","e5c6d3916c58","cdf21f3c5179","39f7c230b3e3","88276ad8ebb4","03342cb059ee","d3261172c157","8ad533607cde","d2b292cff02a","71433a66d1a6","90cc0756c607","e7ab891a501e","f8b03c9d7f87","3356cf848794","2abf13f24137","42485e6a5165","96c247087d84","38756173824a","650ca7557887","2b209c24f2f2","d3a2c50e598b","921cf280aff6","5e95ea682596","a2c2ecb70bbe","e3cc09811c2c","428dd2e5c7ca","e64ce7920d83","5004a94ad5c2","d800aed5007a","85af8c3216e2","a756a9c2e666","8c3d54583ddd","30c6a41b971d","81c55882048f","43e17c03a4cf","271b31f767ed","ce0444610317","add561bda338","a549f4bad4f4","2c94c25555b4","f4175b01c240","c72e8a1ca5ab","40f9c76bd021","180ed8a25da3","9bdb01baa255","43a0ca99b6de","2e0878690df1","a3e543f8f832","9865063bbd0c","a9c104c7cdf0","145484a1d89a"];const custom={"77241e1e3221":["button:text-is('Click to play')"],"f95c9821338f":["button[data-screen=play]","#goBtn"],"46f4415395a7":["#start-btn"],"fbd49154a2b5":["#ride"],"b4dc44b59f68":["#walk"],"d9fd9a6f0682":["#play"],"c8f94ac78694":["button:text-is('Start expedition')"],"a5f326a79f07":["button:has-text('Free roam')"],"07066da3db99":["#start"],"f0af66485caf":["#touch-continue","#just-fly","#home-go"],"dfbb6f601bf6":["#start-race"],"ae258cae30af":["#mode-person"],"6e6b107d727c":["#mode-person"],"f500a5a51cf0":["#mode-person"],"8b5f346be712":["#mode-person"],"7f91fc2258a0":["#mode-person"],"6608cbfc438c":["#mode-person"],"f5ad56ae5f23":["#mode-person"],"8f382f04beac":["button:text-is('English')","button:text-is('Come aboard')"],"39f7c230b3e3":["button:text-is('Play')","button:text-is('Start match')"],"f8b03c9d7f87":["button:text-is('飛ばす')"],"3356cf848794":["#entrygo","#story-play"],"e64ce7920d83":["button:has-text('Play Arcade')"],"a756a9c2e666":["#startBtn"],"8c3d54583ddd":["#startBtn"],"69e96a1985f8":["#fly"]};const paths={"c12987599139":"https://hood-sandbox.adam-021.workers.dev?start=car","c33678000d11":"https://dev1niscool.github.io/harvard-simulator/?play=1&camera=first&light=day&start=kirkland-dining","5a022f475ab1":"https://skulitom.github.io/Kuznechnoe/?lang=en&season=summer&time=daytime&sky=clear#walk=61.12238038,29.88223672,201.003,37,72","807afcd3d082":"https://vibe-city-sg.vercel.app/?freeroam=8","bc737f2c4b3f":"https://askonring.github.io/aalborg-twin/?tour=express","e5c8395cc25f":"https://martincollignon.github.io/copenhagen-twin/?time=12:00","62bf2fd44375":"https://acoh64.github.io/Boston-Drive/?season=fall&time=15.4#enter=brattle/yard","b27eaba52730":"https://cdlm-driver.vercel.app/?drive&car=clio&evening","e62865ac2b9b":"https://subotica.pavliukov.com/?time=golden","b9ae22a093dd":"https://ajzz1234.github.io/yavatmal-postal-ground/?mode=normal"};const items=todo.filter(w=>ids.includes(w.id)&&ids.indexOf(w.id)%9===Math.floor(batch/2));
const redirects=new Set(["e4b6f8ba5cf7","949c4bf69c9a","487182739510","2c712eb426d9","565487b53578","2e0878690df1"]);
async function resolveSite(site,follow,depth=0){
 const ip=await resolveHost(site.hostname);
 if(!ip||cdns.includes(site.hostname))throw Error("dns");
 if(follow&&depth<3){
  const url=await new Promise(resolve=>{
   const req=get(site,{agent:false,family:4,lookup:(_h,_o,cb)=>cb(null,ip.split(" ")[2],4),signal:AbortSignal.timeout(6000)},res=>{
    resolve(res.statusCode>=300&&res.statusCode<400&&res.headers.location);res.destroy()});
   req.on("error",()=>resolve(false));
  });
  if(url)return resolveSite(urlFor(new URL(url,site).href),true,depth+1)
 }
 return {site,ip}
}
function sampleHud(){
 const text=(document.body?.innerText||"").slice(0,5000);
 const speed=text.match(/(\d+(?:\.\d+)?)\s*(?:km\/?h|kmh|kph|mph|m\/s|knots)\b/i);
 const joystick=[...document.querySelectorAll('[id],[class]')].find(e=>{
  if(!/(joystick|joy-pad|virtual-stick|left-stick|move-stick|joybase|joy-base|joy-zone|joypad)/i.test(String(e.id)+" "+String(e.className)))return false;
  const b=e.getBoundingClientRect();
  return b.width>=55&&b.height>=55&&b.width<=235&&b.height<=235&&b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight&&e.checkVisibility({opacityProperty:true,visibilityProperty:true});
 });
 const el=joystick?.getBoundingClientRect();
 const scene=[...document.querySelectorAll("canvas,svg")].filter(e=>{let b=e.getBoundingClientRect();return b.width>innerWidth*.45&&b.height>innerHeight*.45&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})}).length>0;
 return {speed:speed?Number(speed[1]):null,stick:el?[el.x+el.width/2,el.y+el.height/2]:null,scene};
}
// Compare two idle frames and two frames with real input. The human
// reviewer still checks each scene and verifies actual game response.
async function compare(frames){
 const cvs=document.createElement("canvas");cvs.width=640;cvs.height=90;
 const g=cvs.getContext("2d",{willReadFrequently:true});let values=[];
 for(let j=0;j<frames.length;j++){
  const im=new Image();im.src="data:image/jpeg;base64,"+frames[j];await im.decode();
  g.drawImage(im,j*160,0,160,90);values.push(g.getImageData(j*160+16,12,128,66).data);
 }
 const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>72)n++;return Math.round(n*4000/a.length)};
 return {d:[diff(values[0],values[1]),diff(values[1],values[2]),diff(values[2],values[3]),diff(values[1],values[3])],film:cvs.toDataURL("image/jpeg",.70).split(",")[1]};
}
const output=(prefix,key,v)=>{if(!v||!/^[a-zA-Z0-9+/=]+$/.test(v))return;for(let i=0;i<v.length;i+=5800)console.log(prefix,key,v.slice(i,i+5800))};
async function visit(w,host,phone,rules,compose){
 const key=w.id+(phone?"m":"d");const r={key,state:"browser"};
 let timer,browser,first,final;
 try{
  const {site,ip}=host;if(paths[w.id])r.url=paths[w.id];
  browser=await startChrome([ip,...rules]);
  timer=setTimeout(()=>{r.timeout=true;browser.close().catch(()=>{})},45500);
  const context=await browser.newContext({isMobile:phone,hasTouch:phone,
   ...(phone?{userAgent:"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"}:{}),
   viewport:phone?{width:640,height:360}:{width:960,height:540},deviceScaleFactor:phone?0.8:0.55,permissions:[],serviceWorkers:"block",acceptDownloads:false});
  await context.routeWebSocket("**/*",s=>s.close());
  let count=0,bytes=0;
  await context.route("**/*",route=>{
   const req=route.request();
   if(++count>500||bytes>100000000||!allowed(req,site))return route.abort();
   return route.continue();
  });
  const p=await context.newPage();p.setDefaultTimeout(4800);
  p.on("response",res=>{bytes+=Number(res.headers()["content-length"])||0});
  p.on("popup",x=>x.close().catch(()=>{}));
  r.state="navigation";
  const res=await p.goto(site.href,{waitUntil:"commit",timeout:10000});
  r.http=res?.status();if(!res?.ok()||new URL(p.url()).origin!==site.origin){r.state="http";return}
  if(w.route==="paused"){r.state="held";return}
  await p.waitForLoadState("domcontentloaded",{timeout:4800}).catch(()=>{});
  await sleep(1850);
  r.state="loading";
  let state;const tried=new Set();
  const send=async el=>phone?el.tap({timeout:1300}):el.click({timeout:1300});
  const launch=/^(?:start shift|iniciar jornada|quick start|play match|start expedition|play arcade|click to play|click to start|tap to play|tap to start|free roam mode|drive now|take a walk|take flight|just fly|begin game|start match|start racing|walk|walking|walk mode|on foot|free walk|free play|free flight|fly|fly now|enter the city|enter the world|enter the game|start tour|start race|start playing|start mission|get started|play as guest|guest play|continue as guest|lets go|let.s go|come aboard|begin story|let.s explore|take off|race|start flight|start journey|start adventure|enter simulation|start simulation|jogar agora|começar|iniciar jogo|empezar|explorar|iniciar partida|начать|играть|開始|开始|play|start|start game|play game|new game|play now|play solo|solo|start walking|start exploring|start driving|start engine|start ride|begin|begin journey|drive|ride|explore|explore solo|explore on foot|enter|enter world|enter city|free roam|free drive|single player|start run|dive in|jogar|iniciar|jugar|commencer|jouer|spielen|starten|スタート|开始游戏|进入游戏|开始体验|시작)[! ↗→▶︎›»]*$/i;
  for(let j=0;j<6;j++){
   state=await p.evaluate(inspect);
   if(state.blocked){r.state=state.account?"account":state.loadError?"load-error":"blocked";return}
   const direct=(custom[w.id]||[]).filter(z=>!tried.has(z));
   let advanced=false;
   for(const selector of direct){
    const el=p.locator(selector).first();
    if(await el.isVisible()&&await el.isEnabled()&&!await el.evaluate(e=>!!e.closest('a,form,input,textarea,select,[contenteditable=true]')||!!e.form)){
     tried.add(selector);await send(el).then(()=>{r.start=true;advanced=true}).catch(()=>{});break;
    }
   }
   if(advanced){await sleep(1750);continue}
   const btn=p.getByRole("button",{name:launch}).first();
   if(!r.start&&await btn.isVisible()&&!await btn.evaluate(e=>!!e.closest('a,form')||!!e.form||e.hasAttribute('form'))){
    await send(btn).then(()=>r.start=true).catch(()=>{});await sleep(2000);continue
   }
   if((state.canvas||state.svg)&&!state.loading&&!state.menu&&j>0)break;
   await sleep(j===0?1850:2200);
  }
  state=await p.evaluate(inspect);
  if(state.blocked){r.state="blocked";return}
  r.state=state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"no-scene";
  const hud=async()=>await p.evaluate(sampleHud);
  let h=await hud();
  if(!h.scene&&r.state!=="scene"){return}
  const cdp=await context.newCDPSession(p);
  const shot=async()=> (await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:86,fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data;
  let frames=[await shot()];first=frames[0];r.s=[h.speed];
  await sleep(440);frames.push(await shot());h=await hud();r.s.push(h.speed);
  if(!await p.evaluate(()=>!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")))return;
  if(["d800aed5007a","81c55882048f"].includes(w.id)){
   r.action=phone?"tap":"space";if(phone){for(let turn=0;turn<2;turn++){if(!await p.evaluate(()=>{const el=document.elementFromPoint(320,180);return !!el&&!el.closest("a,form,input,textarea,select,[contenteditable=true]")}))return;await p.touchscreen.tap(320,180);await sleep(415)}}
   else {await p.keyboard.press("Space");await sleep(465);await p.keyboard.press("Space")}
  }else if(phone){
   let pt=h.stick;
   if(!Array.isArray(pt)||pt.length!==2||!pt.every(z=>typeof z==="number"&&z>10&&z<900))pt=null;
   const accel=p.getByRole("button",{name:/^(accelerate|throttle|gas|forward|move forward|pedal|accelerator|jump|↑|▲)$/i}).first();
   if(!pt&&await accel.isVisible()&&!await accel.evaluate(e=>!!e.closest("a,form")||!!e.form)){
     const b=await accel.boundingBox();if(b)pt=[b.x+b.width/2,b.y+b.height/2];
     r.action="button";
   }
   const [x,y]=pt||[Math.round(640*.82),Math.round(360*.73)];
   if(!r.action)r.action=pt?"joystick":"steer";
   const safe=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&!e.closest("a,form,input,textarea,select,[contenteditable=true]")},[x,y]);
   if(!safe){r.state="no-control";return}
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
   if(r.action!=="button")for(let i=1;i<=6;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:Math.max(1,y-i*10)}]});await sleep(35)}
  } else {
   r.action="right";await p.keyboard.down("d");await p.keyboard.down("ArrowRight");await p.keyboard.down("w");await p.keyboard.down("ArrowUp");
  }
  await sleep(520);r.s.push((await hud()).speed);
  await sleep(620);final=await shot();frames.push(final,final);r.s.push((await hud()).speed);r.three=true;
  if(phone&&r.action!=="tap")await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  else {await p.keyboard.up("ArrowUp");await p.keyboard.up("w")}
  const end=await p.evaluate(inspect);
  if(end.blocked||new URL(p.url()).origin!==site.origin){r.state="blocked";return}
  if((end.canvas||end.svg)&&!end.menu&&!end.loading)r.state="scene";
  if(!r.s.every(v=>v===null||typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<100000))delete r.s;
  const {d,film}=await compose.evaluate(compare,frames);
  r.d=d;
  const tile=await compose.evaluate(thumbnail,frames[3]);
  if(tile&&typeof tile==="string"){
   r.cover=true;
   output("FILM",key,film);output("VIEW",key,tile);
   fs.writeFileSync("test-results/"+key+".webp",Buffer.from(tile,"base64"));
  }
 }catch{r.incomplete=true;if(first&&!r.cover){try{
 const still=await compose.evaluate(thumbnail,final||first);
 if(still){r.stillOnly=true;r.cover=true;output("VIEW",key,still)}
 }catch{}}}finally{
  clearTimeout(timer);await browser?.close().catch(()=>{});
  console.log("OUTCOME",JSON.stringify(r));
  fs.appendFileSync("test-results/outcomes.jsonl",JSON.stringify(r)+"\n");
 }
}
(async()=>{
 fs.mkdirSync("test-results",{recursive:true});
 const rules=(await Promise.all(cdns.map(resolveHost))).filter(Boolean);
 const b=await startChrome().catch(()=>startChrome());try{
 const buf=await b.newPage();await buf.route("**/*",route=>route.abort());
 for(const w of items){
  let h;try{h=await resolveSite(urlFor(paths[w.id]||w.url),true)}catch{
   for(const k of [batch%2?"m":"d"])console.log("OUTCOME",JSON.stringify({key:w.id+k,state:"dns"}));continue
  }
  await visit(w,h,!!(batch%2),rules,buf);
 }
 }finally{await b.close()}
})().catch(()=>{console.error("Unable to finish the sweep");process.exitCode=1});
