"use strict";
const fs=require("node:fs");
const {parseCatalog,inspect,thumbnail,startChrome,resolveHost,allowed,urlFor,cdns}=require("./capture.cjs");
const {probe,prepareProbe}=require("../tests/device-probes.cjs");
const list=require("../src/hosted-list.js");
const art=require("../play/art.js");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const wait=n=>new Promise(r=>setTimeout(r,n));
const games=list.map(g=>({...g,url:g.hostedUrl,known:true}));
const extra=catalog.worlds.filter(w=>w.added===catalog.latest&&!games.some(a=>a.id===w.id));
const shell="https://tabtourist.com/";
async function scan(game,mobile,rules,blank,r){
 const site=urlFor(game.url);
 const ip=await resolveHost(site.hostname);
 if(!ip||site.origin===new URL(shell).origin||cdns.includes(site.hostname)){r.state="dns";return}
 const browser=await startChrome([ip,...rules]);
 const timer=setTimeout(()=>browser.close().catch(()=>{}),game.known?80000:82000);
 try{
 const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:800,height:450},serviceWorkers:"block",acceptDownloads:false,permissions:[]});
 await context.routeWebSocket("**/*",s=>s.close());
 const p=await context.newPage();
 p.setDefaultTimeout(4800);
 p.on("popup",s=>s.close().catch(()=>{}));
 let requests=0,bytes=0;
 await context.route("**/*",route=>{
   const req=route.request();
   if(req.url()===shell&&req.isNavigationRequest()&&req.frame()===p.mainFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{border:0;margin:0;width:100vw;height:100vh;overflow:hidden}</style><body></body>'});
   if(++requests>350||bytes>125000000||!allowed(req,site))return route.abort();
   return route.continue();
 });
 p.on("response",resp=>{
   const h=resp.headers();bytes+=Number(h["content-length"])||0;
   if(resp.request().isNavigationRequest()&&resp.url().split("#")[0]===site.href.split("#")[0]){
     r.http=resp.status();r.policy=!!(h["x-frame-options"]||/frame-ancestors/i.test(h["content-security-policy"]||""));
   }
 });
 await p.goto(shell);
 const then=Date.now();
 await p.evaluate(url=>{
   const f=document.createElement('iframe');
   f.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
   f.setAttribute("credentialless","");
   f.referrerPolicy="no-referrer";
   f.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
   f.src=url;document.body.append(f);
 },site.href);
 const f=await (await p.locator("iframe").elementHandle()).contentFrame();
 r.state="no-document";
 await f.waitForURL(u=>u.origin===site.origin,{waitUntil:"domcontentloaded",timeout:8200});
 r.document=Date.now()-then;
 if(r.http<200||r.http>=300||!r.http){r.state="http";return}
 r.state="document";
 await wait(game.known?2300:7200);
 let state=await f.evaluate(inspect);
 if(state.blocked){r.state=state.account?"account":state.loadError?"graphics":"blocked";return}
 if(game.contentAdvisory||game.unconfirmed||game.interstitial){r.state="held";return}
 if(game.known)await prepareProbe(f,game,mobile).catch(()=>{});
 else{
   const b=f.getByRole("button",{name:/^(?:play|start|start game|begin|enter world|start driving|explore|single player|free roam|start run|dive in)$/i}).first();
   if(await b.isVisible()&&!await b.evaluate(e=>!!e.closest("a,form")||!!e.form||e.hasAttribute("form"))){
     await (mobile?b.tap({timeout:900}):b.click({timeout:900})).then(()=>r.start=true).catch(()=>{});
   }
 }
 await wait(game.known?3100:6500);
 state=await f.evaluate(inspect);
 if(game.known&&!state.blocked){
   r.input=await probe(f,game,mobile);
   await wait(450);
   state=await f.evaluate(inspect);
 }
 r.state=state.blocked?"blocked":state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"document";
 if(state.blocked||mobile)return;
 if(!["16e32ceef9fa","66aa85e95e9d","0d5b215b8628","af644eb7765a","39f7c230b3e3"].includes(game.id))return;
 async function snap(index){
   const jpeg=await p.screenshot({type:"jpeg",quality:90,timeout:8000});
   if((await f.evaluate(inspect)).blocked||new URL(f.url()).origin!==site.origin)return;
   const shot=await blank.evaluate(thumbnail,jpeg.toString('base64'));
   if(shot&&/^[a-zA-Z0-9+/=]+$/.test(shot))for(let i=0;i<shot.length;i+=6000)console.log("proof"+index+"-"+game.id+" "+shot.slice(i,i+6000));
 }
 await snap(0);
 await (await f.frameElement()).focus();
 if(["0d5b215b8628","66aa85e95e9d","16e32ceef9fa"].includes(game.id)){
 const k=p.keyboard;const key=game.id==="16e32ceef9fa"?"d":"w";
 await k.down(key);await wait(3900);await k.up(key);await snap(1);
 if(game.id==="16e32ceef9fa"){await k.down('Tab');await wait(1200);await snap(2);await k.up('Tab')}
 if(game.id==="0d5b215b8628"){await k.press('r');await wait(1900);await snap(2)}
 }
 return;
 const data=await p.screenshot({type:"jpeg",quality:90,timeout:game.known?10000:3800});
 if((await f.evaluate(inspect)).blocked||new URL(f.url()).origin!==site.origin)return;
 const frame=await blank.evaluate(thumbnail,data.toString("base64"));
 if(frame&&/^[a-zA-Z0-9+/=]+$/.test(frame)){
  r.image=true;
  fs.writeFileSync("test-results/"+game.id+".webp",Buffer.from(frame,"base64"));
  if(process.env.FRAMES==="1")for(let i=0;i<frame.length;i+=6000)console.log("shot-"+game.id+" "+frame.slice(i,i+6000));
 }
 }finally{clearTimeout(timer);await browser.close().catch(()=>{})}
}
(async()=>{
 const i=Number(process.argv[2]);
 const batch=extra.filter(g=>["a05538112662","af644eb7765a","66aa85e95e9d","f6d3b00eba72","0d5b215b8628","1c9d90627c10","0c1a0c087bab","c69bdd1522f1","39f7c230b3e3","16e32ceef9fa"].indexOf(g.id)%5===i);
 const rules=await Promise.all(cdns.map(resolveHost));
 const compositor=await startChrome().catch(async()=>{await wait(1200);return startChrome()});
 fs.mkdirSync("test-results",{recursive:true});
 try{
 const blank=await compositor.newPage();
 await blank.route("**/*",r=>r.abort());
 for(const game of batch)for(const touch of [false,true]){
   const r={id:game.id,touch,state:"setup"};
   try{await scan(game,touch,rules,blank,r)}catch{r.incomplete=true}
   fs.appendFileSync("test-results/review.jsonl",JSON.stringify(r)+"\n");
   console.log("AUDIT "+JSON.stringify(r));
 }
 }finally{await compositor.close()}
})().catch(()=>{console.error("Unable to start review");process.exitCode=1});
