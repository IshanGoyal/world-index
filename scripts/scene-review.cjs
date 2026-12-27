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
const ids=["de995caae043","437cab632505","4abc585884e2","4bf515be2750","c986afa40a3a","7e90bf79e382","92d817bc7fed","929f38fa476a","c33678000d11","86f7bc25fd5c","d5c6380281f6","fb658e6dbfd9","3c42880e6873","8937f5d24ac7","095f1af652e5","b00e98af8217","90ba31eba854","f95c9821338f","eb5a3b6e9e49","6a7c2d98bdb2","46f4415395a7","8db998063647","ec6f0794fe58","30d3baf2251b","ef0cb26f7dcc","03bc21bafb21","20dba7c3101d","e4b6f8ba5cf7","96e9e538f201","5a022f475ab1","10cac96d6514","b65d54684119","a823bd2c501a","978b23c25878","6c1d322b8a2e","949c4bf69c9a","913413445405","bc91752b9ee5","53ac7d8265f4","b025500c294d","b6366e7abcc4","0477278b746a","da564541986e","36f09e08a4dd","8b6ee0adc725","d9fd9a6f0682","a0e8b648f33a","a043cc9692f4","0a4a02d0e30d","1475643dfd6a","302c9c35d3fc","1f2f511c6a02","0039301e0023","48b6991ae2f2","807afcd3d082","849a5e862768","3ecf9e79434f","e3cc3006f865","4d38cde4755d","010f1151ce71","855e69e311ed","91fe186c4ef9","90554bbf6b21","489542439e07","1871be7d1f09","14542ff79f15","76c0bcf4197b","757edc90a387","5c9a8f851425","227755cd2406","b9ae22a093dd","487182739510","f0d742926d96","6b69b13fbcfb","5fec879de0ab","bc8b6ba83d84","928d77a07ef9","26b628a0a623","7d22b5252f1c","418103d2353c","ec06ea8e9719","307a83b841c8","ca235d36747b","58785fe162cc","fc9df8efceec","6779c1695a4e","33166ac2e97e","ef7a8f89730a","f0af66485caf","ae258cae30af","6e6b107d727c","372c27acf127","3b6f3c26cabe","2c712eb426d9","585205411d2a","ce56c2c4d721","ba5c3ff1aec0","364010c23a14","63804435f1d7","bc737f2c4b3f","52d4ba3b77e4","8b5f346be712","7f91fc2258a0","d1bb9dc841c1","0136931156ce","91b861114c45","d4370735a085","89fd306719c3","40ebf1eecdfa","5b78854f7917","ce0a450f5984","ae373729025a","3a7c4228219f","73fe51799e42","ce6e641bef85","085ac81554ab","565487b53578","506ba97e4b3b","9cc670c13170","7d7d0ddbc003","5fa2102a1339","6b5ba14a343e","c7b486a08df7","a05538112662","709f7e55ae3c","d9492cefea67","d9ab36daffa8","af644eb7765a","74ec452ae703","a35eeb790dbe","8f382f04beac","0c6c4699c3c5","b9f7fe7d1341","054464b2dcdd","dc991e438cf8","9ed33174b730","6935ed82df9d","51ed60c45714","e1430a32a099","a08b3532df1a","b5c707cf9a4e","b201cb6d3886","e98e095eb055","5a503b7083b8","c69bdd1522f1","bf8c052e4b88","e609c50aeafc","953c18f60eb3","b60a67ed9a79","6360fcc28667","6c4f82768b4d","569599bb1f1a","b5e280361b5d","b8ba548e4b56","ad94235d4b1f","04c4658efce0","af44e93eb021","4c3ccc42438a","35e33f9adb11","054d06aac140","c5f5f115042c","2a179bf525cc","debad8e93a29","ced8d4f874b4","a4696ddf4334","6b7de9de8f01","86be3e9a25cd","3ea94ee0c02b","617d60bd59d1","8bed108c9b8c","9ecca1056d03","f3728cc74d11","63e9ec9b2676","b21bc6c5ddbc","e2ec04782157","884c82e23865","54de031f192d","dfa349e642b9","9c997ac7c8f6","f5c2c6184b65","47405379ee9a","17da068e1c90","c58702982cac","a662f33b22a8","34f9872e3659","7ef36e8a7150","dc3d49e32702","69e96a1985f8","3b0cecf47eb1","776ec4ebb554","16e32ceef9fa","3aaa3f6ae115","4dd2d9474f20","23830bca57f3","d51941bdc597","2060157afa1c","d8602a756a06","be3c100ded72","e81075144226","df6c87477b56","1d74c6aa0dea","a611d2e180de","65be20dbbad8","452f0e5b8bbd","567b913fe199","69d974ad7edd","c684cf3d9751","1405f2ede8c3","bce6ef71780f","8724d18e9b56","9645f6f202f6","42e418e54a0b","e6d305b251ab","6aca342bc6f5","3844fa92409f","e28254aa6d1f","43e6cece379b","62bf2fd44375","948b4edcae42","84aece4c4e21","c81cd424aab1","899763c321b2","71b55df338bc","35b3b6dcfb42"];const custom={"de995caae043":["button:text-is(\"Start shift\")"],"77241e1e3221":["button:text-is('Click to play')"],"f95c9821338f":["button[data-screen=play]","#goBtn"],"46f4415395a7":["#start-btn"],"fbd49154a2b5":["#ride"],"b4dc44b59f68":["#walk"],"d9fd9a6f0682":["#play"],"e3cc3006f865":["button:text-is(\"Play Downtown St. Louis\")"],"c8f94ac78694":["button:text-is('Start expedition')"],"6779c1695a4e":["button:text-is(\"Quick Start\")"],"a5f326a79f07":["button:has-text('Free roam')"],"07066da3db99":["#start"],"f0af66485caf":["#touch-continue","#just-fly","#home-go"],"dfbb6f601bf6":["#start-race"],"ae258cae30af":["#mode-person","button:text-is('Walk')"],"6e6b107d727c":["#mode-person"],"8d35c51cfe3f":["#mode-person","button:text-is('Walk')"],"2c712eb426d9":["#mode-person","button:text-is('Walk')"],"585205411d2a":["#mode-person","button:text-is('Walk')"],"ce56c2c4d721":["#mode-person","button:text-is('Walk')"],"ba5c3ff1aec0":["#mode-person","button:text-is('Walk')"],"364010c23a14":["#mode-person","button:text-is('Walk')"],"63804435f1d7":["#mode-person","button:text-is('Walk')"],"1b0c9ed4a7ee":["#mode-person","button:text-is('Walk')"],"52d4ba3b77e4":["#mode-person","button:text-is('Walk')"],"4ddb0d2cacfe":["#mode-person","button:text-is('Walk')"],"f500a5a51cf0":["#mode-person"],"8b5f346be712":["#mode-person","button:text-is('Walk')"],"7f91fc2258a0":["#mode-person","button:text-is('Walk')"],"6608cbfc438c":["#mode-person","button:text-is('Walk')"],"f5ad56ae5f23":["#mode-person","button:text-is('Walk')"],"91b861114c45":["#mode-person","button:text-is('Walk')"],"d4370735a085":["#mode-person","button:text-is('Walk')"],"89fd306719c3":["#mode-person","button:text-is('Walk')"],"ce0a450f5984":["#mode-person","button:text-is('Walk')"],"ae373729025a":["#mode-person","button:text-is('Walk')"],"8d519dad6689":["#mode-person","button:text-is('Walk')"],"73fe51799e42":["#mode-person","button:text-is('Walk')"],"30eaf851e9aa":["#mode-person","button:text-is('Walk')"],"8f382f04beac":["button:text-is('English')","button:text-is('Come aboard')"],"39f7c230b3e3":["button:text-is('Play')","button:text-is('Start match')"],"f8b03c9d7f87":["button:text-is('飛ばす')"],"3356cf848794":["#entrygo","#story-play"],"617d60bd59d1":["button:text-is(\"Buffet\")"],"e64ce7920d83":["button:has-text('Play Arcade')"],"a756a9c2e666":["#startBtn"],"8c3d54583ddd":["#startBtn"],"69e96a1985f8":["#fly"],"e81075144226":["button:text-is(\"Play Match\")"],"9865063bbd0c":["#mode-person","button:text-is('Walk')"]};const paths={"c12987599139":"https://hood-sandbox.adam-021.workers.dev?start=car","c33678000d11":"https://dev1niscool.github.io/harvard-simulator/?play=1&camera=first&light=day&start=kirkland-dining","5a022f475ab1":"https://skulitom.github.io/Kuznechnoe/?lang=en&season=summer&time=daytime&sky=clear#walk=61.12238038,29.88223672,201.003,37,72","807afcd3d082":"https://vibe-city-sg.vercel.app/?freeroam=8","bc737f2c4b3f":"https://askonring.github.io/aalborg-twin/?intro=0","e5c8395cc25f":"https://martincollignon.github.io/copenhagen-twin/?time=12:00","62bf2fd44375":"https://acoh64.github.io/Boston-Drive/?season=fall&time=15.4#enter=brattle/yard","b27eaba52730":"https://cdlm-driver.vercel.app/?drive&car=clio&evening","e62865ac2b9b":"https://subotica.pavliukov.com/?time=golden","b9ae22a093dd":"https://ajzz1234.github.io/yavatmal-postal-ground/?mode=normal","617d60bd59d1":"https://moluyao.github.io/sao-dafeiyu/?mode=buffet"};const items=todo.filter(w=>ids.includes(w.id)&&ids.indexOf(w.id)%14===Math.floor(batch/2));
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
  timer=setTimeout(()=>{r.timeout=true;browser.close().catch(()=>{})},45500);
  const context=await browser.newContext({isMobile:phone,hasTouch:phone,
   ...(phone?{userAgent:"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"}:{}),
   viewport:phone?{width:640,height:360}:{width:1024,height:576},deviceScaleFactor:phone?0.8:0.5,permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
  const launch=/^(?:go|enter campus|walk the campus|walk in|walk around|drive around|just walk|start shift|enter campus|campus tour|begin tour|launch game|play demo|start demo|first person|drive car|run game|explore now|start exploring|continue to game|singleplayer|walk the city|start driving|free roam on foot|начать игру|свободная езда|запустить|walk freely|play arcade|skip intro|探索|开始探索|步行|开始体验|自由探索|立即开始|开始漫游|进去看看|はい|ゲーム開始|ひとりで遊ぶ|入る|乗る|시작하기|iniciar jogo|jogar agora|empezar juego|a pie|caminar|iniciar simulación|commencer le jeu|beginnen|los geht.s|zu fuß|spazieren|starten|spielen|start shift|iniciar jornada|quick start|play match|start expedition|play arcade|click to play|click to start|tap to play|tap to start|free roam mode|drive now|take a walk|take flight|just fly|begin game|start match|start racing|walk|walking|walk mode|on foot|free walk|free play|free flight|fly|fly now|enter the city|enter the world|enter the game|start tour|start race|start playing|start mission|get started|play as guest|guest play|continue as guest|lets go|let.s go|come aboard|begin story|let.s explore|take off|race|start flight|start journey|start adventure|enter simulation|start simulation|jogar agora|começar|iniciar jogo|empezar|explorar|iniciar partida|начать|играть|開始|开始|play|start|start game|play game|new game|play now|play solo|solo|start walking|start exploring|start driving|start engine|start ride|begin|begin journey|drive|ride|explore|explore solo|explore on foot|enter|enter world|enter city|free roam|free drive|single player|start run|dive in|jogar|iniciar|jugar|commencer|jouer|spielen|starten|スタート|开始游戏|进入游戏|开始体验|시작)[! ↗→▶︎›»]*$/i;
  for(let j=0;j<6;j++){
   state=await p.evaluate(inspect);
   if(state.blocked){r.state=state.account?"account":state.loadError?"load-error":"blocked";return}
   if(!r.start&&!phone&&await p.evaluate(()=>/press (?:the )?(?:enter|return) (?:key )?to (?:start|play|begin|enter)/i.test(document.body?.innerText||"")&&!document.activeElement?.closest("a,form,input,select,textarea,button,[role=button],[contenteditable=true]"))){await p.keyboard.press("Enter");r.start=true;await sleep(1500);continue}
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
   await sleep(j===0?1600:1760);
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
