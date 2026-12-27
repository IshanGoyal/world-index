"use strict";
const {chromium}=require("playwright");
const {probe}=require("./device-probes.cjs");
const {lineup,cargo}=require("../src/player.js");
const picks=require("../src/tour-picks.js");
const assert=require("node:assert/strict");
const games=lineup.filter(g=>!g.disabled&&picks.desktop.includes(g.id)&&picks.touch.includes(g.id));
assert.deepEqual(games.map(g=>g.credit),["oakland","san-francisco"]);

// Measure physical input to an actual game state change. Never inject input
// or alter a game's code, time, state, HUD, or rendering.
function instrument(touch){
  if(self===top) {
    Object.defineProperties(navigator,{
      hardwareConcurrency:{get:()=>8},deviceMemory:{get:()=>8},
      connection:{get:()=>({saveData:false,effectiveType:"4g"})}
    });
    return;
  }
  const now=()=>performance.timeOrigin+performance.now();
  const record=window.__bench={};
  function begin(e){
    if(!e.isTrusted||record.input)return;
    const crane=window.__game?.state;
    const cable=crane?.L;
    const sf=()=>Number(document.querySelector("#live-speed")?.textContent);
    if(touch){
      if(!e.target.closest?.('#touchAct,[data-joystick="0"]'))return;
    } else if(!["ArrowUp","w"].includes(e.key))return;
    const oak=touch ? !!e.target.closest?.("#touchAct") : e.key==="ArrowUp";
    record.input=now();
    record.initial=oak?(touch?window.__touch?.status?.phase:cable):sf();
    function poll(){
      const moved=oak?(touch?(record.initial==="lock" && window.__touch?.status?.phase==="move" && window.__touch.status.active &&
        document.getElementById("touchRail")?.getClientRects().length>0):
        (window.__game.state.started && window.__game.state.L<cable-.02)):
        (record.initial===0 && document.body.dataset.mode==="play" && sf()>.1);
      if(moved){record.changed=now();record.value=oak?(touch?"move":window.__game.state.L):sf();}
      else if(now()-record.input<20000)requestAnimationFrame(poll);
    }
    requestAnimationFrame(poll);
  }
  window.addEventListener(touch?"touchstart":"keydown",begin,{capture:true,passive:true});
}
async function visit(build,touch,index,trial){
  const root="http://127.0.0.1:"+(build==="base"?8024:8023);
  const b=await chromium.launch({args:["--use-angle=swiftshader","--mute-audio"]});
  const row={build,touch,index,trial};
  let errors=0;
  try{
    const context=await b.newContext({isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:960,height:600},
      serviceWorkers:"block",acceptDownloads:false});
    await context.addInitScript(instrument,touch);
    const policy=Object.fromEntries(games.map(g=>[g.id,"pin"]));
    const fixture={
      "/src/tour-picks.js":"const TourPicks="+JSON.stringify({desktop:Object.keys(policy),touch:Object.keys(policy)})+";",
      "/src/device-passes.js":"const DevicePasses="+JSON.stringify({desktop:policy,touch:policy})+";",
      "/src/hosted-list.js":"const HostedList=[];"
    };
    await context.route("**/*",r=>{
      const u=new URL(r.request().url());
      if(u.origin!==root||r.request().method()!=="GET")return r.abort();
      if(fixture[u.pathname])return r.fulfill({body:fixture[u.pathname],contentType:"application/javascript"});
      return r.continue();
    });
    const page=await context.newPage();
    page.setDefaultTimeout(30000);
    page.on("pageerror",e=>console.log("Page",e.message.slice(0,80)));
    const first=games[index];
    let wall=Date.now();
    await page.goto(root+"/#world="+first.id,{waitUntil:"domcontentloaded"});
    for(const step of [0,1]){
      const g=games[index^step];
      const s={...row,step,credit:g.credit};
      try {
        let expected;
        if(step){
          if(!touch){
            const el=await page.locator("#standby[data-primed] iframe").elementHandle({timeout:40000});
            expected=await el.contentFrame();
            wall=Date.now();
            await page.keyboard.press("Tab");
          }else{
            const next=page.locator("#liveNext");
            await next.waitFor({state:"visible"});
            wall=Date.now();
            await next.tap();
          }
        }
        const mark=await page.waitForFunction(id=>{
          const m=performance.getEntriesByName("world-ready").at(-1);
          if(!document.getElementById("retry").hidden)throw Error("retry");
          if(m?.detail?.id!==id||!document.getElementById("loading").hidden||
             document.querySelector("#player")?.dataset.world!==id)return false;
          const h=document.querySelector("#screen iframe");
          if(!h||!h.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
          return {ready:performance.timeOrigin+m.startTime+m.duration,path:m.detail.path,download:m.detail.download,
            graphics:m.detail.graphics,player:m.detail.total,
            js:performance.getEntriesByType("resource").filter(r=>r.initiatorType==="script").length,
            downloads:performance.getEntriesByType("resource").filter(r=>r.name.includes("/_worlds/")).map(r=>[r.name.split("/").pop().slice(0,7),r.encodedBodySize])};
        },g.id,{timeout:60000});
        const data=await mark.jsonValue();
        Object.assign(s,data,{ready:Math.round(data.ready-wall)});
        const frame=await (await page.locator("#screen iframe").elementHandle()).contentFrame();
        if(expected)assert(expected===frame && s.path==="primed","lost standby");
        const result=await probe(frame,g,touch,e=>s.error=e.message.split("\n")[0].slice(0,100));
        const r=await frame.evaluate(()=>window.__bench);
        assert.equal(result,"confirmed");
        assert(r?.changed>=r?.input && r.input>=data.ready-2,"missing trusted motion");
        assert.equal(await page.locator("#player").getAttribute("data-world"),g.id);
        s.control=Math.round(r.changed-wall);
        s.input=Math.round(r.input-wall);
        s.motion=Math.round(r.changed-r.input);
        s.effect=[r.initial,r.value];
        s.ok=true;
      }catch(e){errors++;s.error??=e.message.split("\n")[0].slice(0,115);}
      console.log("PLAY",JSON.stringify(s));
    }
  } finally {await b.close();}
  return errors;
}
(async()=>{
 let errors=0;
 for(const touch of [false,true])for(const t of [0,1])for(const i of [0,1]){
   for(const build of (t^i^Number(touch))?["base","pr"]:["pr","base"]){
     errors+=await visit(build,touch,i,t);
   }
 }
 if(errors)process.exitCode=1;
})().catch(e=>{console.log(e);process.exitCode=1;});