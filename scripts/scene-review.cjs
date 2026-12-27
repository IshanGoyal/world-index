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
const items=todo.filter((_,i)=>i%23===batch);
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
 let timer,browser;
 try{
  const {site,ip}=host;
  browser=await startChrome([ip,...rules]);
  timer=setTimeout(()=>{r.timeout=true;browser.close().catch(()=>{})},37000);
  const context=await browser.newContext({isMobile:phone,hasTouch:phone,
   ...(phone?{userAgent:"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"}:{}),
   viewport:phone?{width:720,height:405}:{width:800,height:450},permissions:[],serviceWorkers:"block",acceptDownloads:false});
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
  let state;
  const send=async el=>phone?el.tap({timeout:1300}):el.click({timeout:1300});
  const launch=/^(?:play|start|start game|play game|new game|play now|play solo|solo|start walking|start exploring|start driving|start engine|start ride|begin|begin journey|drive|ride|explore|explore solo|explore on foot|enter|enter world|enter city|free roam|free drive|single player|start run|dive in|jogar|iniciar|jugar|commencer|jouer|spielen|starten|スタート|开始游戏|进入游戏|开始体验|시작)[! →▶︎›»]*$/i;
  for(let j=0;j<5;j++){
   state=await p.evaluate(inspect);
   if(state.blocked){r.state=state.account?"account":state.loadError?"load-error":"blocked";return}
   const btn=p.getByRole("button",{name:launch}).first();
   if(!r.start&&await btn.isVisible()&&!await btn.evaluate(e=>!!e.closest('a,form')||!!e.form||e.hasAttribute('form'))){
    await send(btn).then(()=>r.start=true).catch(()=>{});await sleep(2000);continue
   }
   if((state.canvas||state.svg)&&!state.loading&&!state.menu&&j>0)break;
   await sleep(j===0?1900:1680);
  }
  state=await p.evaluate(inspect);
  if(state.blocked){r.state="blocked";return}
  r.state=state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"no-scene";
  const hud=async()=>await p.evaluate(sampleHud);
  let h=await hud();
  if(!h.scene&&r.state!=="scene"){return}
  const cdp=await context.newCDPSession(p);
  const shot=async()=> (await cdp.send("Page.captureScreenshot",{format:"jpeg",quality:86,fromSurface:true,captureBeyondViewport:false,optimizeForSpeed:true})).data;
  let frames=[await shot()];r.s=[h.speed];
  await sleep(560);frames.push(await shot());h=await hud();r.s.push(h.speed);
  if(!await p.evaluate(()=>!document.activeElement?.matches("input,textarea,select,[contenteditable=true]")))return;
  if(phone){
   let pt=h.stick;
   if(!Array.isArray(pt)||pt.length!==2||!pt.every(z=>typeof z==="number"&&z>10&&z<900))pt=null;
   const accel=p.getByRole("button",{name:/^(accelerate|throttle|gas|forward|move forward|pedal|accelerator|jump|↑|▲)$/i}).first();
   if(!pt&&await accel.isVisible()&&!await accel.evaluate(e=>!!e.closest("a,form")||!!e.form)){
     const b=await accel.boundingBox();if(b)pt=[b.x+b.width/2,b.y+b.height/2];
     r.action="button";
   }
   const [x,y]=pt||[105,310];
   if(!r.action)r.action=pt?"joystick":"drag";
   const safe=await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);return e&&!e.closest("a,form,input,textarea,select,[contenteditable=true]")},[x,y]);
   if(!safe){r.state="no-control";return}
   await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
   if(r.action!=="button")for(let i=1;i<=6;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:Math.max(1,y-i*10)}]});await sleep(35)}
  } else {
   r.action="forward";await p.keyboard.down("w");await p.keyboard.down("ArrowUp");
  }
  await sleep(660);frames.push(await shot());r.s.push((await hud()).speed);
  await sleep(700);frames.push(await shot());r.s.push((await hud()).speed);
  if(phone)await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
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
 }catch{r.incomplete=true}finally{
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
  let h;try{h=await resolveSite(urlFor(w.url),redirects.has(w.id))}catch{
   for(const k of ["d","m"])console.log("OUTCOME",JSON.stringify({key:w.id+k,state:"dns"}));continue
  }
  await Promise.all([visit(w,h,false,rules,buf),visit(w,h,true,rules,buf)]);
 }
 }finally{await b.close()}
})().catch(e=>{console.error("Unable to finish the sweep",e.name,String(e.code||"").slice(0,12));process.exitCode=1});
