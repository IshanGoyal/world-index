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
 const timer=setTimeout(()=>browser.close().catch(()=>{}),game.known?88000:15200);
 try{
 const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:{width:1024,height:576},serviceWorkers:"block",acceptDownloads:false,permissions:[]});
 await context.routeWebSocket("**/*",s=>s.close());
 const p=await context.newPage();
 p.setDefaultTimeout(4800);
 p.on("popup",s=>s.close().catch(()=>{}));
 let requests=0,bytes=0;
 await context.route("**/*",route=>{
   const req=route.request();
   if(req.url()===shell&&req.isNavigationRequest()&&req.frame()===p.mainFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{border:0;margin:0;width:100vw;height:100vh;overflow:hidden}</style><body></body>'});
   if(++requests>350||bytes>145000000||!allowed(req,site))return route.abort();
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
 await wait(game.known?14600:1100);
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
 await wait(game.known?3100:1750);
 state=await f.evaluate(inspect);
 if(game.known&&!state.blocked){
   await prepareProbe(f,game,mobile).catch(()=>{});
   const pos=games.indexOf(game), kb=p.keyboard;
   const tap=async(name)=>{let el=f.getByText(name).first();if(await el.isVisible()&&!await el.evaluate(e=>!!e.closest("a,form")))await el.click({timeout:1700}).catch(()=>{})}
   if(pos===3)await tap(/^light$/i);
   if([3,9,14,15,17,20,24,26,31,39,40,42,50,54].includes(pos))await tap(/^(play|explore on foot|explore solo|start journey|start|free flight|start engine|play now|start the engine|begin)$/i);
   await wait(5200);
   if(pos===42)await tap(/^first crossing$/i);
   if(pos===41)await tap(/pegar a vara/i);
   if([34,38,44,0].includes(pos))r.input=await probe(f,game,mobile).catch(()=>"unknown");
   if(pos===30){let canvas=await f.locator('canvas').first().boundingBox();if(canvas){
    for(const [color,y] of [["Sand",0.56],["Wall",0.7],["Water",0.32]]){
      await tap(new RegExp("^"+color+"$","i"));let m=p.mouse;
      await m.move(canvas.x+canvas.width*.2,canvas.y+canvas.height*y);await m.down();await m.move(canvas.x+canvas.width*.75,canvas.y+canvas.height*(y-.2),{steps:26});await m.up()
    }
   }}
   if(pos===26)await kb.press('Space');
   try {
   await(await f.frameElement()).focus();
   if(pos===16){await kb.press('f');await wait(1300);await kb.press('f')}
   if(pos===18)for(let name of [/^fly$/i,/^here in the air/i,/^plane$/i])await f.getByText(name).first().click({timeout:1350});
   if(pos===24)await kb.press("v");
   if([32,34,39,40].includes(pos))await kb.press("Space");
   if([33,44].includes(pos))await f.locator('canvas').first().click({timeout:1250});
   if([3,5,6,8,9,11,13,14,15,17,20,21,27,28,31,32,33,35,39,40,43].includes(pos)){
    const key=pos===28?'z':[35,43].includes(pos)?'ArrowUp':[31,32].includes(pos)?'d':'w';
    await kb.down(key);await wait(1650);await kb.up(key);
   }
   }catch{}
   await wait([3,9,14,15,17,20,49,50,54].includes(pos)?17500:4200);
   state=await f.evaluate(inspect);
 }
 r.state=state.blocked?"blocked":state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"document";
 if(state.blocked||mobile||art.path(game,catalog.featured))return;
 if(!game.known&&r.state!=="scene")return;
 const data=await p.screenshot({type:"jpeg",quality:90,timeout:game.known?16000:3800});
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
 const batch=games.filter((_,j)=>[0,3,9,14,15,17,18,20,24,26,30,31,33,34,35,37,38,39,40,41,42,44,46,49,50,54].indexOf(j)%6===i);
 const rules=await Promise.all(cdns.map(resolveHost));
 const compositor=await startChrome().catch(async()=>{await wait(1200);return startChrome()});
 fs.mkdirSync("test-results",{recursive:true});
 try{
 const blank=await compositor.newPage();
 await blank.route("**/*",r=>r.abort());
 for(const game of batch)for(const touch of [false]){
   const r={id:game.id,touch,state:"setup"};
   try{await scan(game,touch,rules,blank,r)}catch{r.incomplete=true}
   fs.appendFileSync("test-results/review.jsonl",JSON.stringify(r)+"\n");
   console.log("AUDIT "+JSON.stringify(r));
 }
 }finally{await compositor.close()}
})().catch(()=>{console.error("Unable to start review");process.exitCode=1});
