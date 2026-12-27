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
const ids=["de12f8bdba01","92d817bc7fed","8937f5d24ac7","3568b4caba24","8724d18e9b56","4abc585884e2","8db998063647","94b7cd72e87e","a74723e5911d","53ac7d8265f4","8b6ee0adc725","b4dc44b59f68","807afcd3d082","90554bbf6b21","33166ac2e97e","9cc670c13170","24fded51e0d5","8f53bacb52ca","04c4658efce0","90cc0756c607","e7ab891a501e","2a179bf525cc","9ecca1056d03","e2ec04782157","9c997ac7c8f6","23830bca57f3","2060157afa1c","9645f6f202f6","42485e6a5165","d800aed5007a"];const custom={"de995caae043":["button:text-is(\"Start shift\")"],"3d7082b92f62":["button:has-text(\"Свободная игра\")","[role=\"button\"]:has-text(\"Свободная игра\")","text=\"Свободная игра\""],"77241e1e3221":["button:text-is('Click to play')"],"90ba31eba854":["button:has-text(\"English\")","[role=\"button\"]:has-text(\"English\")","text=\"English\"","button:has-text(\"New Game\")","[role=\"button\"]:has-text(\"New Game\")","text=\"New Game\""],"f95c9821338f":["button[data-screen=play]","#goBtn"],"46f4415395a7":["#start-btn"],"96e9e538f201":["button:has-text(\"Start exploring\")","[role=\"button\"]:has-text(\"Start exploring\")","text=\"Start exploring\""],"5a022f475ab1":["button:has-text(\"Просто гулять\")","[role=\"button\"]:has-text(\"Просто гулять\")","text=\"Просто гулять\""],"a74723e5911d":["button:has-text(\"Play\")","[role=\"button\"]:has-text(\"Play\")","text=\"Play\""],"fbd49154a2b5":["#ride"],"b65d54684119":["button:has-text(\"Start walking\")","[role=\"button\"]:has-text(\"Start walking\")","text=\"Start walking\""],"037814c6df21":["button:has-text(\"Walk in\")","[role=\"button\"]:has-text(\"Walk in\")","text=\"Walk in\""],"a89d3d475979":["button:has-text(\"Solo\")","[role=\"button\"]:has-text(\"Solo\")","text=\"Solo\""],"b4dc44b59f68":["button:has-text('Hrát')"],"d9fd9a6f0682":["#play"],"488369d3010c":["button:has-text(\"Conducir\")","[role=\"button\"]:has-text(\"Conducir\")","text=\"Conducir\""],"e3cc3006f865":["button:text-is(\"Play Downtown St. Louis\")"],"03b55ecd994c":["button:has-text(\"Continue in Lite Mode\")","[role=\"button\"]:has-text(\"Continue in Lite Mode\")","text=\"Continue in Lite Mode\"","button:has-text(\"Continue in Lite\")","[role=\"button\"]:has-text(\"Continue in Lite\")","text=\"Continue in Lite\""],"9a81a431311f":["button:has-text(\"Play now\")","[role=\"button\"]:has-text(\"Play now\")","text=\"Play now\""],"c8f94ac78694":["button:text-is('Start expedition')"],"8d40365c8f71":["button:has-text(\"Carry the light\")","[role=\"button\"]:has-text(\"Carry the light\")","text=\"Carry the light\""],"ab0a8f5ae7a6":["button:has-text(\"Enter Mylapore\")","[role=\"button\"]:has-text(\"Enter Mylapore\")","text=\"Enter Mylapore\""],"6779c1695a4e":["button:text-is(\"Quick Start\")"],"33166ac2e97e":["button:has-text(\"Quick play\")","[role=\"button\"]:has-text(\"Quick play\")","text=\"Quick play\""],"a5f326a79f07":["button:has-text('Free roam')"],"07066da3db99":["#start"],"f0af66485caf":["#touch-continue","#just-fly","#home-go"],"dfbb6f601bf6":["#start-race"],"ae258cae30af":["#mode-person","button:text-is('Walk')"],"6e6b107d727c":["#mode-person"],"8d35c51cfe3f":["#mode-person","button:text-is('Walk')"],"2c712eb426d9":["#mode-person","button:text-is('Walk')"],"585205411d2a":["#mode-person","button:text-is('Walk')"],"ce56c2c4d721":["#mode-person","button:text-is('Walk')"],"ba5c3ff1aec0":["#mode-person","button:text-is('Walk')"],"364010c23a14":["#mode-person","button:text-is('Walk')"],"63804435f1d7":["#mode-person","button:text-is('Walk')"],"1b0c9ed4a7ee":["#mode-person","button:text-is('Walk')"],"52d4ba3b77e4":["#mode-person","button:text-is('Walk')"],"4ddb0d2cacfe":["#mode-person","button:text-is('Walk')"],"f500a5a51cf0":["#mode-person"],"8b5f346be712":["#mode-person","button:text-is('Walk')"],"7f91fc2258a0":["#mode-person","button:text-is('Walk')"],"6608cbfc438c":["#mode-person","button:text-is('Walk')"],"f5ad56ae5f23":["#mode-person","button:text-is('Walk')"],"91b861114c45":["#mode-person","button:text-is('Walk')"],"d4370735a085":["#mode-person","button:text-is('Walk')"],"89fd306719c3":["#mode-person","button:text-is('Walk')"],"ce0a450f5984":["#mode-person","button:text-is('Walk')"],"ae373729025a":["#mode-person","button:text-is('Walk')"],"3568b4caba24":["button:has-text(\"Free roam\")","[role=\"button\"]:has-text(\"Free roam\")","text=\"Free roam\""],"8d519dad6689":["#mode-person","button:text-is('Walk')"],"73fe51799e42":["#mode-person","button:text-is('Walk')"],"30eaf851e9aa":["#mode-person","button:text-is('Walk')"],"085ac81554ab":["button:has-text(\"Play · San Francisco\")","[role=\"button\"]:has-text(\"Play · San Francisco\")","text=\"Play · San Francisco\""],"24fded51e0d5":["button:text-is('Play')"],"8f382f04beac":["button:text-is('English')","button:text-is('Come aboard')"],"87649746febe":["button:has-text(\"Start riding\")","[role=\"button\"]:has-text(\"Start riding\")","text=\"Start riding\""],"b9f7fe7d1341":["button:has-text(\"Continue on mobile\")","[role=\"button\"]:has-text(\"Continue on mobile\")","text=\"Continue on mobile\"","button:has-text(\"Start campaign\")","[role=\"button\"]:has-text(\"Start campaign\")","text=\"Start campaign\""],"a651daac9d49":["button:has-text(\"Start free drive\")","[role=\"button\"]:has-text(\"Start free drive\")","text=\"Start free drive\""],"0c1a0c087bab":["button:has-text(\"Skip to the lift\")","[role=\"button\"]:has-text(\"Skip to the lift\")","text=\"Skip to the lift\"","button:has-text(\"Start the day\")","[role=\"button\"]:has-text(\"Start the day\")","text=\"Start the day\""],"39f7c230b3e3":["button:has-text(\"Play\")","[role=\"button\"]:has-text(\"Play\")","text=\"Play\"","button:has-text(\"Start Match\")","[role=\"button\"]:has-text(\"Start Match\")","text=\"Start Match\""],"e7ab891a501e":["button:has-text('Start playing')"],"f8b03c9d7f87":["button:text-is('飛ばす')"],"3356cf848794":["#entryskip","#story-play"],"617d60bd59d1":["button:text-is(\"Buffet\")"],"96c247087d84":["button:has-text(\"Start the story\")","[role=\"button\"]:has-text(\"Start the story\")","text=\"Start the story\""],"38756173824a":["button:has-text(\"Spiel starten\")","[role=\"button\"]:has-text(\"Spiel starten\")","text=\"Spiel starten\"","button:has-text(\"Starten\")","[role=\"button\"]:has-text(\"Starten\")","text=\"Starten\""],"e3cc09811c2c":["button:has-text(\"Enter the world\")","[role=\"button\"]:has-text(\"Enter the world\")","text=\"Enter the world\""],"e64ce7920d83":["button:has-text('Play Arcade')"],"85af8c3216e2":["button:has-text('スタート')"],"a756a9c2e666":["#startBtn"],"8c3d54583ddd":["#startBtn"],"69e96a1985f8":["#fly"],"e81075144226":["button:text-is(\"Play Match\")"],"452f0e5b8bbd":["button:has-text(\"Start\")","[role=\"button\"]:has-text(\"Start\")","text=\"Start\""],"9645f6f202f6":["button:has-text(\"Arcade\")","[role=\"button\"]:has-text(\"Arcade\")","text=\"Arcade\""],"180ed8a25da3":["button[aria-label='Close']","button:has-text(\"Close\")","[role=\"button\"]:has-text(\"Close\")","text=\"Close\"","button:has-text(\"Got it\")","[role=\"button\"]:has-text(\"Got it\")","text=\"Got it\""],"9865063bbd0c":["#mode-person","button:text-is('Walk')"],"43e6cece379b":["button:has-text(\"Explore\")","[role=\"button\"]:has-text(\"Explore\")","text=\"Explore\""]};const paths={"c12987599139":"https://hood-sandbox.adam-021.workers.dev?start=car","c33678000d11":"https://dev1niscool.github.io/harvard-simulator/?play=1&camera=first&light=day&start=kirkland-dining","5a022f475ab1":"https://skulitom.github.io/Kuznechnoe/?lang=en&season=summer&time=daytime&sky=clear#walk=61.12238038,29.88223672,201.003,37,72","807afcd3d082":"https://vibe-city-sg.vercel.app/?freeroam=8","bc737f2c4b3f":"https://askonring.github.io/aalborg-twin/?intro=0","e5c8395cc25f":"https://martincollignon.github.io/copenhagen-twin/?time=12:00","62bf2fd44375":"https://acoh64.github.io/Boston-Drive/?season=fall&time=15.4#enter=brattle/yard","b27eaba52730":"https://cdlm-driver.vercel.app/?drive&car=clio&evening","e62865ac2b9b":"https://subotica.pavliukov.com/?time=golden","b9ae22a093dd":"https://ajzz1234.github.io/yavatmal-postal-ground/?mode=normal","617d60bd59d1":"https://moluyao.github.io/sao-dafeiyu/?mode=buffet","4abc585884e2":"https://georgiatech-simulator.vercel.app/?lowres&shadows=0","c986afa40a3a":"https://lsusimulator.com/?detail=0&shadows=0","929f38fa476a":"https://www.trapitos.xyz/play/","3c42880e6873":"https://esemati05.github.io/terp-days/?play"};const items=todo.filter(w=>ids.includes(w.id)&&ids.indexOf(w.id)%6===Math.floor(batch/2));
if(batch%2===1)paths["76c0bcf4197b"]="https://ccp85.github.io/gt-vigo/indexm.html";const redirects=new Set(["e4b6f8ba5cf7","949c4bf69c9a","487182739510","2c712eb426d9","565487b53578","2e0878690df1"]);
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
  timer=setTimeout(()=>{r.timeout=true;browser.close().catch(()=>{})},99000);
  const context=await browser.newContext({isMobile:phone,hasTouch:phone,
   ...(phone?{userAgent:"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"}:{}),
   viewport:phone?{width:640,height:360}:{width:1024,height:576},deviceScaleFactor:phone?0.85:0.52,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
  await sleep(3200);
  r.state="loading";
  let state;const tried=new Set();
  const send=async el=>phone?el.tap({timeout:1300}):el.click({timeout:1300});
  const launch=/^(?:go|enter campus|walk the campus|walk in|walk around|drive around|just walk|start shift|enter campus|campus tour|begin tour|launch game|play demo|start demo|first person|drive car|run game|explore now|start exploring|continue to game|singleplayer|walk the city|start driving|free roam on foot|начать игру|свободная езда|запустить|walk freely|play arcade|skip intro|探索|开始探索|步行|开始体验|自由探索|立即开始|开始漫游|进去看看|はい|ゲーム開始|ひとりで遊ぶ|入る|乗る|시작하기|iniciar jogo|jogar agora|empezar juego|a pie|caminar|iniciar simulación|commencer le jeu|beginnen|los geht.s|zu fuß|spazieren|starten|spielen|start shift|iniciar jornada|quick start|play match|start expedition|play arcade|click to play|click to start|tap to play|tap to start|free roam mode|drive now|take a walk|take flight|just fly|begin game|start match|start racing|walk|walking|walk mode|on foot|free walk|free play|free flight|fly|fly now|enter the city|enter the world|enter the game|start tour|start race|start playing|start mission|get started|play as guest|guest play|continue as guest|lets go|let.s go|come aboard|begin story|let.s explore|take off|race|start flight|start journey|start adventure|enter simulation|start simulation|jogar agora|começar|iniciar jogo|empezar|explorar|iniciar partida|начать|играть|開始|开始|play|start|start game|play game|new game|play now|play solo|solo|start walking|start exploring|start driving|start engine|start ride|begin|begin journey|drive|ride|explore|explore solo|explore on foot|enter|enter world|enter city|free roam|free drive|single player|start run|dive in|jogar|iniciar|jugar|commencer|jouer|spielen|starten|スタート|开始游戏|进入游戏|开始体验|시작)[! ↗→▶︎›»]*$/i;

  const index=ids.indexOf(w.id);
  const acts={"4abc585884e2":["play"],"de12f8bdba01":["play","single player","explore"],"92d817bc7fed":["go to world","play"],"8937f5d24ac7":["walk"],"8db998063647":["tự do","bắt đầu"],"94b7cd72e87e":["press enter to play"],"a74723e5911d":["poleti","fly","play"],"53ac7d8265f4":["enter campus"],"8b6ee0adc725":["начать смену"],"b4dc44b59f68":["singleplayer","nová hra"],"807afcd3d082":["tap to start","new game"],"90554bbf6b21":["new game"],"33166ac2e97e":["begin expedition"],"3568b4caba24":["free roam"],"9cc670c13170":["skip, just surf"],"24fded51e0d5":["play"],"8f53bacb52ca":["free ride","downhill"],"04c4658efce0":["survival"],"90cc0756c607":["let the mischief begin"],"e7ab891a501e":["start playing"],"2a179bf525cc":["jouer seul"],"9ecca1056d03":["begin dive"],"e2ec04782157":["try it"],"9c997ac7c8f6":["english","play"],"23830bca57f3":["start game"],"2060157afa1c":["arranque"],"8724d18e9b56":["start riding","ride"],"9645f6f202f6":["arcade"]};
  const number=[5,14,22,184,344,4,39,48,52,65,73,77,90,106,142,198,215,218,256,260,261,269,280,290,295,319,321,346,276,306][index];
  const fontOnly=number===306;
  const seen=new Set();
  const delayOnly=[5,14,22,184,344].includes(number);
  const guarded=()=>p.evaluate(()=>!document.activeElement?.closest('a,form,input,select,textarea,[contenteditable=true]'));
  for(let j=0;j<(delayOnly?13:8);j++){
   state=await p.evaluate(inspect);
   if(state.blocked){r.state=state.account?"account":state.loadError?"load-error":"blocked";return}
   if(fontOnly)break;
   if(number===346&&r.start&&!r.confirmed&&await guarded()&&await p.evaluate(()=>/fighter|blaze/i.test(document.body?.innerText||""))){
     if(!phone)await p.keyboard.press("Enter");
     else {const choice=p.getByText(/^blaze$/i).first();if(await choice.isVisible()&&!await choice.evaluate(e=>!!e.closest('a,form')||!!e.form))await send(choice).catch(()=>{})}
     r.confirmed=true;await sleep(4300);break;
   }
   if(!r.start && !phone&&[73,48,90].includes(number)&&await guarded()&&(await p.evaluate(()=>/press enter|начать смену|tap to start/i.test(document.body?.innerText||"")))){
     await p.keyboard.press("Enter");r.start=true;await sleep(4100);continue
   }
   let advanced=false;
   for(let name of (acts[w.id]||[])){
    if(seen.has(name))continue;
    let found=await p.evaluate(name=>{
      const clean=x=>x?.toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim();
      for(const e of document.querySelectorAll("button, [role=button], span, div, p, strong, b, li, label")){
       if(e.closest('a,form,input,textarea,select,[contenteditable=true]')||e.form||e.disabled||e.children.length>6||!e.checkVisibility({visibilityProperty:true,opacityProperty:true}))continue;
       let text=clean(e.innerText||e.getAttribute("aria-label")||"");
       if(text!==clean(name)&&!(text.startsWith(clean(name)+" ")&&text.length<=name.length+22))continue;
       let b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
       if(!b.width||!b.height||b.height>innerHeight*.42||!e.contains(document.elementFromPoint(x,y)))continue;
       if(document.elementFromPoint(x,y)?.closest('a,form,input,textarea,select,[contenteditable=true]'))continue;
       return {x,y};
      }
     },name);
     if(found){
      if(phone)await p.touchscreen.tap(found.x,found.y);else await p.mouse.click(found.x,found.y);
      seen.add(name);advanced=true;r.start=true;await sleep(3600);break;
     }
   }
   if(advanced)continue;
   if(r.start && j>=2&&!state.loading&&!state.menu&&state.canvas)break;
   if(j>=4&&!delayOnly&&state.canvas&&!state.loading&&number!==346)break;
   await sleep(delayOnly?3480:2320)
  }
  await sleep(fontOnly?500:delayOnly?4600:2650);
  state=await p.evaluate(inspect);
  if(state.blocked){r.state="blocked";return}
  r.state=state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"no-scene";
  const hud=async()=>await p.evaluate(sampleHud);
  let h=await hud();
  if(!h.scene&&r.state!=="scene"&&!r.start){return}
  const cdp=await context.newCDPSession(p);
  const shot=async()=> (await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:86,fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data;
  let frames=[await shot()];first=frames[0];if(fontOnly){const v=await compose.evaluate(thumbnail,first);if(v){r.cover=true;output('VIEW',key,v)}return}r.s=[h.speed];
  await sleep(830);frames.push(await shot());h=await hud();r.s.push(h.speed);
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
   const [x,y]=pt||[Math.round(640*.12),Math.round(360*.81)];
   if(!r.action)r.action=pt?"joystick":"steer";
   const safe=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&!e.closest("a,form,input,textarea,select,[contenteditable=true]")},[x,y]);
   if(!safe){r.state="no-control";return}
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
   if(r.action!=="button")for(let i=1;i<=6;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:Math.max(1,y-i*10)}]});await sleep(35)}
  } else {
   r.action="right";await p.keyboard.down("d");await p.keyboard.down("ArrowRight");await p.keyboard.down("w");await p.keyboard.down("ArrowUp");
  }
  await sleep(520);r.s.push((await hud()).speed);
  await sleep(1400);final=await shot();frames.push(final,final);r.s.push((await hud()).speed);r.three=true;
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
 for(const w of items){if(batch%2&&w.id==='d800aed5007a')continue;
  let h;try{h=await resolveSite(urlFor(paths[w.id]||w.url),true)}catch{
   for(const k of [batch%2?"m":"d"])console.log("OUTCOME",JSON.stringify({key:w.id+k,state:"dns"}));continue
  }
  await visit(w,h,!!(batch%2),rules,buf);
 }
 }finally{await b.close()}
})().catch(()=>{console.error("Unable to finish the sweep");process.exitCode=1});
