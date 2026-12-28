"use strict";
const fs=require("node:fs");
const {parseCatalog,inspect,thumbnail,startChrome,resolveHost,allowed,urlFor,cdns}=require("./capture.cjs");
const {probe,prepareProbe}=require("../tests/device-probes.cjs");
const list=require("../src/hosted-list.js");
const art=require("../play/art.js");
const supply=require("./supply.cjs");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const wait=n=>new Promise(r=>setTimeout(r,n));
const {rotate,externalCandidates}=require("./discover.cjs");
const {unavailable}=require("../src/hosted.js");
const games=list.filter(w=>!unavailable(w.hostedUrl)).map(g=>({...g,url:g.hostedUrl,known:true}));
const extra=externalCandidates();
const shell="https://tabtourist.com/";

// Passive until the exact route is present in the reviewed creator list.
// Only the on-demand intake uses the longer Boston startup window.
function intakeControl(game,mobile){
 if(!game.known||game.lead||game.url!==game.hostedUrl)return;
 if(game.id==="62bf2fd44375"&&game.url==="https://acoh64.github.io/Boston-Drive/")return "exit-car";
 if(game.id==="07e0b6a6285e"&&game.url==="https://castle-siege-ochre.vercel.app/")return "castle-horn";
 if(game.id==="18ba18bc42fe"&&game.url==="https://tomreilly.dev/break-the-dam/")return "crack-dam";
 if(mobile&&game.id==="a7597db7f759"&&game.url==="https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/")return "pedal";
}
async function observe(frame){
 const state=await frame.evaluate(inspect);
 // Cold Tires can leave a full-size canvas behind its error message.
 if(!state.loadError&&await frame.getByText(/no compatible graphics card was found/i).first().isVisible()){
   state.loadError=true;
   state.blocked=true;
 }
 return state;
}
function blockedState(state){
 return state.account?"account":state.loadError?"graphics":"blocked";
}
async function exercise(frame,game,mobile,report={},pause=wait){
 const control=intakeControl(game,mobile);
 if(!control||frame.url()!==game.url)return false;
 const page=frame.page();
 report.phase="ready";
 if(control==="castle-horn"||control==="crack-dam"){
   const guarded=async()=>{
     const state=await observe(frame);
     return frame.url()===game.url&&state.canvas&&!state.blocked;
   };
   const choose=async name=>{
     const button=frame.getByRole("button",{name}).first();
     await button.waitFor({state:"visible",timeout:14500});
     if(!await guarded()||!await button.evaluate(el=>el.tagName==="BUTTON"&&!el.closest("form,a")&&!el.form))return false;
     if(mobile)await button.tap({timeout:6000});
     else await button.click({timeout:6000});
     return true;
   };
   const visible=pattern=>frame.getByText(pattern).first().isVisible();
   if(control==="castle-horn"){
     if(!await choose(/^Begin the siege$/i)||!await choose(/^Skip the lesson$/i))return false;
     report.phase="day";
     if(!await visible(/Build and mend/i)||await visible(/Dusk falls/i))return false;
     if(!await choose(/^Sound the horn and begin the night$/i))return false;
     report.phase="night";
     await frame.getByText(/Dusk falls/i).first().waitFor({state:"visible",timeout:15000});
     return await guarded()&&!await visible(/Build and mend/i);
   }
   // The water level (e.g. 98%) persists throughout play. Require a new
   // flood HUD, not a change in that value or the mere presence of a canvas.
   report.phase="dam";
   const crack=frame.getByRole("button",{name:/^Crack it$/i}).first();
   await crack.waitFor({state:"visible",timeout:18000});
   if(!await guarded()||await visible(/Rebuild the dam|Speed of the flood/i))return false;
   const box=await crack.boundingBox();
   if(!box||!await crack.evaluate(el=>{
     const b=el.getBoundingClientRect();
     return !el.closest("a,form,input,select,textarea,[contenteditable]")&&!el.form&&
       el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
   })||frame.url()!==game.url)return false;
   const x=box.x+box.width/2,y=box.y+box.height/2;
   if(mobile)await page.touchscreen.tap(x,y);
   else await page.mouse.click(x,y);
   report.phase="flood";
   await frame.getByText(/Rebuild the dam/i).first().waitFor({state:"visible",timeout:25000});
   return await guarded()&&await visible(/Speed of the flood/i)&&!await visible(/^Crack it$/i);
 }
 if(control==="exit-car"){
   const exit=frame.getByText(/Get out/i).first();
   const enter=frame.getByText(/Get in\b/i).first();
   await exit.waitFor({state:"visible",timeout:150000});
   report.phase="city";
   // A transparent loading layer can linger after the city appears.
   await frame.waitForFunction(()=>!/\d\s*%/.test(document.body.innerText),null,{polling:1600,timeout:74000});
   if(!(await exit.isVisible())||await enter.isVisible())return false;
   const state=await observe(frame);
   if(state.blocked||!state.canvas||frame.url()!==game.url)return false;
   report.phase="leave-car";
   if(mobile){
     const b=await exit.boundingBox();
     if(!b)return false;
     await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
   }else{
     const b=await frame.locator("canvas:visible").first().boundingBox();
     if(!b)return false;
     await page.mouse.click(b.x+b.width/2,b.y+b.height/2);
     await page.keyboard.press("e");
   }
   report.phase="walking";
   await enter.waitFor({state:"visible",timeout:30000});
   return frame.url()===game.url&&!(await exit.isVisible());
 }
 const pedal=frame.getByText(/^Pedal$/i).first();
 await pedal.waitFor({state:"visible",timeout:22000});
 await frame.getByText(/Opening the valley/i).first().waitFor({state:"hidden",timeout:18000});
 const state=await observe(frame);
 if(state.blocked||!state.canvas)return false;
 const box=await pedal.boundingBox();
 if(!box||frame.url()!==game.url)return false;
 const speed=async()=>Number((await frame.locator("body").innerText()).match(/\b(\d+(?:\.\d+)?)\s*km\/h\b/i)?.[1]);
 if(await speed()!==0)return false;
 report.phase="pedal";
 const session=await page.context().newCDPSession(page);
 try{
   await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]});
   await pause(4700);
 }finally{
   try{await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]})}
   finally{await session.detach()}
 }
 report.phase="speed";
 return (await speed())>0&&frame.url()===game.url;
}
async function scan(game,mobile,rules,blank,r){
 const site=urlFor(game.url);
 const ip=await resolveHost(site.hostname);
 if(!ip||site.origin===new URL(shell).origin||cdns.includes(site.hostname)){r.state="dns";return}
 const browser=await startChrome([ip,...rules]);
 const control=!blank&&intakeControl(game,mobile);
 const limit=control==="exit-car"?285000:control==="crack-dam"?115000:game.known&&!blank?75000:game.known?32500:15200;
 const timer=setTimeout(()=>{r.timedOut=true;browser.close().catch(()=>{})},limit);
 try{
 const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,viewport:mobile?{width:390,height:844}:control==="exit-car"?{width:640,height:360}:{width:800,height:450},serviceWorkers:"block",acceptDownloads:false,permissions:[]});
 await context.routeWebSocket("**/*",s=>s.close());
 const p=await context.newPage();
 p.setDefaultTimeout(control==="exit-car"?22000:game.known&&!blank?12000:4800);
 p.on("popup",s=>s.close().catch(()=>{}));
 const launch=req=>req.isNavigationRequest()&&req.url().split("#")[0]===site.href.split("#")[0];
 // A response header can be permissive. Distinguish browser refusal from
 // HTTP failures, redirects and an unobserved document.
 let stop;
 const stopped=new Promise(resolve=>{stop=()=>resolve(false)});
 p.on("requestfailed",req=>{
   if(!launch(req))return;
   if(/ERR_BLOCKED_BY_RESPONSE/.test(req.failure()?.errorText||""))r.refused=true;
   stop();
 });
 let requests=0,bytes=0;
 await context.route("**/*",route=>{
   const req=route.request();
   if(req.url()===shell&&req.isNavigationRequest()&&req.frame()===p.mainFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{border:0;margin:0;width:100vw;height:100vh;overflow:hidden}</style><body></body>'});
   if(++requests>(control==="exit-car"?680:350)||bytes>(control==="exit-car"?124000000:64000000)||!allowed(req,site))return route.abort();
   return route.continue();
 });
 p.on("response",resp=>{
   const h=resp.headers();bytes+=Number(h["content-length"])||0;
   if(launch(resp.request())){
     r.http=resp.status();r.policy=!!(h["x-frame-options"]||/frame-ancestors/i.test(h["content-security-policy"]||""));
     if(r.http>=300)stop();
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
 if(!await Promise.race([stopped,f.waitForURL(u=>u.origin===site.origin,
    {waitUntil:"domcontentloaded",timeout:8200}).then(()=>true)]))return;
 r.document=Date.now()-then;
 if(r.http<200||r.http>=300||!r.http){r.state="http";return}
 r.state="document";
 await wait(game.known?2300:1100);
 let state=await observe(f);
 if(state.blocked){r.state=blockedState(state);return}
 if(game.contentAdvisory||game.unconfirmed||game.interstitial){r.state="held";return}
 if((game.known||game.lead)&&f.url()!==site.href){r.state="changed";return}
 if(game.known&&!control)await prepareProbe(f,game,mobile).catch(()=>{});
 else if(!game.lead&&!control){
   const b=f.getByRole("button",{name:/^(?:play|start|start game|begin|enter world|start driving|explore|single player|free roam|start run|dive in)$/i}).first();
   if(await b.isVisible()&&!await b.evaluate(e=>!!e.closest("a,form")||!!e.form||e.hasAttribute("form"))){
     await (mobile?b.tap({timeout:900}):b.click({timeout:900})).then(()=>r.start=true).catch(()=>{});
   }
 }
 await wait(game.known?3100:1750);
 state=await observe(f);
 if(game.known&&!state.blocked){
   if(f.url()!==site.href){r.state="changed";return}
   if(control){
     r.control=control;
     if(control==="pedal"||control==="crack-dam")await wait(10500);
     r.input=await exercise(f,game,mobile,r).catch(()=>false)?"confirmed":"unconfirmed";
   }else r.input=await probe(f,game,mobile);
   await wait(450);
   if(f.url()!==site.href){r.state="changed";return}
   state=await observe(f);
 }
 if(control==="crack-dam"&&r.input==="confirmed"&&state.canvas&&!state.blocked&&!state.menu)state.loading=false;
 if(game.lead&&f.url()!==site.href){r.state="changed";return}
 r.state=state.blocked?blockedState(state):state.loading?"loading":state.menu?"menu":state.canvas||state.svg?"scene":"document";
 const listing=catalog.worlds.find(w=>w.id===game.id)||game;
 if(!blank||game.lead||state.blocked||(!state.canvas&&!state.svg)||mobile||art.path(listing,catalog.featured))return;
 if(!game.known&&r.state!=="scene")return;
 const data=await p.screenshot({type:"jpeg",quality:90,timeout:game.known?10000:3800});
 if((await observe(f)).blocked||new URL(f.url()).origin!==site.origin)return;
 const frame=await blank.evaluate(thumbnail,data.toString("base64"));
 if(frame&&/^[a-zA-Z0-9+/=]+$/.test(frame)){
  r.image=true;
  fs.writeFileSync("test-results/"+game.id+".webp",Buffer.from(frame,"base64"));
 }
 }finally{clearTimeout(timer);await browser.close().catch(()=>{})}
}
// Read-only. Unknown projects get a frame check without any clicks.
function sample(report,week=Math.floor(Date.now()/604800000),additional=[]){
 const popular=new Set(report.observations.filter(r=>r.stars>=25).map(r=>r.id));
 // Keep the baseline rotation independent of fluctuating repo popularity.
 const rest=rotate(extra,4,week);
 const priority=extra.filter(g=>popular.has(g.id) && !rest.includes(g));
 const leads=supply.leads(report.suggestions,additional,[...catalog.worlds,...list],week);
 return [...rotate(games,3,week),...rotate(priority,2,week),...rest,...leads];
}
async function main(){
 const report=JSON.parse(fs.readFileSync("test-results/discovery.json","utf8"));
 const extraFeed=supply.supplemental();
 const batch=sample(report,undefined,extraFeed.rows);
 const results=[];
 fs.mkdirSync("test-results",{recursive:true});
 fs.writeFileSync("test-results/queue.json",JSON.stringify(batch.map(({id,url})=>({id,url})),null,2));
 fs.writeFileSync("test-results/review.jsonl","");
 let compositor;
 try{
 const rules=await Promise.all(cdns.map(resolveHost));
 compositor=await startChrome().catch(async()=>{await wait(1200);return startChrome()});
 const blank=await compositor.newPage();
 await blank.route("**/*",r=>r.abort());
 for(const game of batch)for(const touch of [false,true]){
   const r={id:game.id,touch,device:touch?"touch":"desktop",state:"setup"};
   try{await scan(game,touch,rules,blank,r)}catch{r.incomplete=true}
   fs.appendFileSync("test-results/review.jsonl",JSON.stringify(r)+"\n");
   results.push(r);
   console.log("AUDIT "+JSON.stringify(r));
 }
 }finally{
   await compositor?.close().catch(()=>{});
   const release=supply.reconcile(batch,results,report.renewals);
   fs.writeFileSync("test-results/release-review.json",JSON.stringify({...release,additional:extraFeed.source},null,2)+"\n");
   if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
     "\n### Release review by device\n\n"+release.counts["review-control"]+" control responses to inspect, "+
     release.counts["test-control"]+" scenes needing input tests, "+release.counts.retry+" retries, "+
     release.counts["check-host"]+" host checks. See release-review.json. Supplemental source "+extraFeed.source+".\n");
 }
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
   "\n### Frame review\n\n"+batch.length+" candidates checked on both profiles. "+
   results.filter(r=>r.document).length+" frame documents reached. "+
   results.filter(r=>r.input==="confirmed").length+" controls confirmed. "+
   "Review queue.json and review.jsonl before updating the directory. No automatic promotions.\n");
 if(!results.some(r=>r.document))throw Error("No frame reached");
}
if(require.main===module)main().catch(()=>{console.error("Review incomplete");process.exitCode=1});
module.exports={rotate,sample,scan,intakeControl,exercise,observe};
