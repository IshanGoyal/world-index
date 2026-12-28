"use strict";
// Measure a real, visible response to a reviewed interaction. Every attempted
// world remains in the denominator. These observations never grant a pass.
const {inspect,all,permitted}=require("./matrix-browser.cjs");
const {startChrome,resolveHost,cdns}=require("../scripts/capture.cjs");
const picks=require("../src/tour-picks.js");
const passes=require("../src/device-passes.js");
const {validity,unavailable}=require("../src/hosted.js");
const origin="http://127.0.0.1:8023";
function targets(device,part=0,count=1){
  if(!["desktop","touch"].includes(device)||!Number.isInteger(count)||!Number.isInteger(part)||
    part<0||count<1||part>=count)throw Error("Bad shard");
  const ids=[...new Set([...picks[device],...Object.keys(passes[device])])].filter(id=>!picks.arcade.includes(id));
  if(ids.some(id=>!all.has(id)||!passes[device][id]))throw Error("Missing approved route");
  return ids.filter((_,i)=>i%count===part);
}
function summarize(rows){
  const verified=rows.filter(r=>r.outcome==="interaction-confirmed"&&r.input==="confirmed"&&
    r.colors>4&&Number.isFinite(r.responseMs)&&r.responseMs>0).map(r=>r.responseMs).sort((a,b)=>a-b);
  const median=a=>a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null;
  // Missing confirmations contribute no successes. Avoid claiming a
  // catalog median from a subset when slow titles drop out.
  return {attempts:rows.length,confirmed:verified.length,under1s:verified.filter(n=>n<1000).length,
    confirmedMedian:median(verified),completeMedian:verified.length===rows.length?median(verified):null};
}
// These probes wait for the game's own live HUD/control. Others depend
// on a rendered canvas for targeting, so leave their existing order intact.
const hudControls=new Set([
  "9da46753e5fd","47990716abb4","91d6ec148314","34ff8537d734",
  "19db5f93604c","a7597db7f759","ad68fceb7beb","6c67e2ca5074",
  "ea7dbffeecda","07e0b6a6285e","18ba18bc42fe","62bf2fd44375"
]);
function canValidate(sample,ms){
  return sample?.input==="confirmed" && Number.isFinite(sample.responseMs) &&
    sample.responseMs>0 && sample.responseMs<=ms;
}
async function deadline(work,ms,sample){
  let timer;
  try{return await Promise.race([work,new Promise((_,reject)=>{
    const expire=()=>reject(Object.assign(new Error(),{name:"TimeoutError"}));
    // The software compositor can take seconds even after a verified
    // response. Allow screenshot and stale-route checks to finish, without
    // extending the input window or treating a missing screenshot as a pass.
    timer=setTimeout(()=>{
      if(canValidate(sample,ms))timer=setTimeout(expire,8000);
      else expire();
    },ms);
  })]);}finally{clearTimeout(timer);}
}
async function waitForPedal(frame,ms){
  // Only the timed exercise replaces Sunwind's fixed 4.7 s hold. The
  // original exercise still requires rest before touch, a positive speed
  // after release and an unchanged URL. Keep waiting if the gauge is absent.
  const result=await frame.waitForFunction(()=>{
    const speed=document.body.innerText.match(/\b(\d+(?:\.\d+)?)\s*km\/h\b/i);
    return Number(speed?.[1])>0;
  },null,{timeout:ms});
  await result.dispose();
}
// Reuse the same controls as renewal for routes whose state changes
// cannot be read from the basic HUD probe. Do not retry a dispatched click.
async function control(frame,game,mobile){
  const exact=()=>!frame.isDetached()&&frame.url()===game.hostedUrl;
  if(!game.hostedUrl || !exact())return require("./device-probes.cjs").probe(frame,game,mobile);
  const original=await frame.evaluateHandle(()=>document);
  try{
    const stillHere=async()=>exact()&&await original.evaluate(d=>d===document);
    const known={...game,known:true};
    const {exercise,intakeControl}=require("../scripts/creator-review.cjs");
    const action=intakeControl(known,mobile);
    if(action){
      const pause=action==="pedal"?ms=>waitForPedal(frame,ms):undefined;
      return await exercise(frame,known,mobile,{},pause)&&await stillHere()?"confirmed":"unconfirmed";
    }
    if(game.proof?.provider!=="Tab Tourist"&&!["bf1a3bd6c89f","e9f9dabc73c5","04890dc6125d","5e8af6c9793b"].includes(game.id))
      return await require("./device-probes.cjs").probe(frame,game,mobile);
    if(await frame.locator('input[type="password"],input[type="email"],form[action*=login]').count())return "unconfirmed";
    if(await stillHere()&&await require("./ext-probes.cjs").probe(frame,game,mobile)&&await stillHere())return "confirmed";
    if(!await stillHere()||(await require("./enter-world.cjs").enterWorld(frame,game,mobile)).blocked)return "unconfirmed";
    for(const module of ["city-controls","control-library","scene-controls","optic-motion"]){
      if(!await stillHere())return "unconfirmed";
      const evidence=await require("./"+module+".cjs").probe(frame,game,mobile);
      if(evidence&&await stillHere())return "confirmed";
    }
    return "unconfirmed";
  }finally{await original.dispose();}
}
async function pair(game,device,deps){
  const mobile=device==="touch",id=game.id;
  const policy=passes[device][id];
  const rows=["cold","repeat"].map(phase=>({id,device,phase,policy,shuffle:picks[device].includes(id),outcome:"unattempted"}));
  let browser;
  try{
    const rules=[...deps];
    if(game.hostedUrl){
      const {checked,expires}=validity(game);
      if(Date.now()<checked||Date.now()>=expires||unavailable(game.hostedUrl))return rows;
      if(policy==="creator"){
        const host=await resolveHost(new URL(game.hostedUrl).hostname);
        if(!host)return rows.map(row=>({...row,outcome:"dns"}));
        rules.push(host);
      }
    }
    browser=await startChrome(["EXCLUDE 127.0.0.1",...rules]);
    const context=await browser.newContext({isMobile:mobile,hasTouch:mobile,serviceWorkers:"block",
      viewport:mobile?(game.landscape?{width:844,height:390}:{width:390,height:844}):{width:1280,height:800},
      acceptDownloads:false,permissions:[]});
    await context.routeWebSocket("**/*",socket=>socket.close());
    await context.route("**/*",route=>{
      const req=route.request();
      try{
        const url=new URL(req.url());
        if(permitted(req)&&(url.origin===origin||(!req.isNavigationRequest()&&cdns.includes(url.hostname))||
          policy==="creator"&&url.origin===new URL(game.hostedUrl).origin&&
          (!req.isNavigationRequest()||url.href===new URL(game.hostedUrl).href)))return route.continue();
      }catch{}
      return route.abort();
    });
    for(const row of rows){
      const page=await context.newPage();
      page.setDefaultTimeout(5000);
      const sample={},budget=id==="ea7dbffeecda"?58000:18000;
      try{
        // Playwright routing normally disables the HTTP cache. Keep
        // the request checks and restore caching for this page.
        const cdp=await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.setCacheDisabled",{cacheDisabled:false});
        const start=performance.now();
        await deadline((async()=>{
          await page.goto(origin+"/#world="+id,{waitUntil:"domcontentloaded",timeout:9500});
          await page.waitForFunction(id=>document.querySelector("#player")?.dataset.world===id,id,{timeout:4200});
          sample.selectMs=Math.round(performance.now()-start);
          await inspect(page,game,mobile,sample,start,control,{parallelCanvas:hudControls.has(id)});
          if(sample.input==="confirmed" && !canValidate(sample,budget))sample.outcome="timeout";
          const alternate=policy==="creator" && sample.delivery==="mirror" &&
            await page.evaluate(id=>CreatorMirror.has(id) && CreatorMirror.alternate?.(id),id);
          if(!alternate && (sample.delivery||"pin")!==policy)sample.outcome="route-mismatch";
        })(),budget,sample);
        Object.assign(row,sample);
      }catch(e){
        row.outcome=e.name==="TimeoutError"?"timeout":"unconfirmed";
        // Retain the last completed stage for diagnosing missed responses.
        // Partial attempts never supply a response time for aggregation.
        for(const key of ["selectMs","documentMs","playerMs","canvasMs","probeStartMs","delivery"]){
          if(sample[key]!=null)row[key]=sample[key];
        }
        if(canValidate(sample,budget))row.validationIncomplete=true;
      }finally{await deadline(page.close(),1500).catch(()=>{});}
    }
  }catch{for(const row of rows)if(row.outcome==="unattempted")row.outcome="setup-error";}
  finally{if(browser)await deadline(browser.close(),2400).catch(()=>{});}
  return rows;
}
async function run(device,part,count){
  // Parse the local audit fixtures before starting the browser clocks.
  // Otherwise only the first cold attempt in each shard pays this I/O cost.
  require("../scripts/creator-review.cjs");
  const deps=await Promise.all(cdns.map(resolveHost)), rows=[];
  for(const id of targets(device,part,count)){
    const results=await pair(all.get(id),device,deps);
    for(const row of results){
      rows.push(row);
      console.log("GAMEPLAY_TIME",JSON.stringify(row));
    }
  }
  for(const phase of ["cold","repeat"]){
    const sample=rows.filter(r=>r.phase===phase&&r.shuffle);
    console.log("GAMEPLAY_REPORT",JSON.stringify({device,phase,...summarize(sample)}));
  }
  if(!rows.some(r=>r.selectMs))throw Error("No player selections recorded");
}
if(require.main===module)run(process.argv[2],Number(process.argv[3]),Number(process.argv[4])).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={summarize,targets,canValidate,waitForPedal};
