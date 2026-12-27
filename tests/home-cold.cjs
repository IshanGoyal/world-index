"use strict";
// node tests/home-cold.cjs desktop 15  (or touch 15)
// Disposable Chromium process per production home visit. Never set an
// opener, navigate directly, replace game code, prefetch, or retry a miss.
// Times include navigation, trusted input and the game's observable change.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {all,inspect}=require("./matrix-browser.cjs");
const picks=require("../src/tour-picks.js");
const device=process.argv[2],n=Number(process.argv[3]||15),touch=device==="touch";
assert(["desktop","touch"].includes(device)&&Number.isSafeInteger(n)&&n>0&&n<=100);
const origin="https://tabtourist.com";
const approved=new Set(picks[device].map(id=>all.get(id)?.hostedUrl).filter(Boolean));
const sites=new Set([origin,...[...approved].map(url=>new URL(url).origin),
  "https://fonts.googleapis.com","https://fonts.gstatic.com","https://cdn.jsdelivr.net",
  "https://cdnjs.cloudflare.com","https://unpkg.com","https://esm.sh"]);

async function visit(sample){
  const browser=await chromium.launch({channel:"chrome",headless:true,chromiumSandbox:true,env:{PATH:process.env.PATH,HOME:process.env.HOME},
    args:["--use-angle=swiftshader","--mute-audio","--disable-background-networking"]});
  const row={sample,device,ms:null};
  const timeout=setTimeout(()=>browser.close().catch(()=>{}),65000);
  try{
    const context=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:960,height:600},
      serviceWorkers:"block",acceptDownloads:false});
    const page=await context.newPage();
    page.setDefaultTimeout(12000);
    await context.routeWebSocket("**/*",ws=>ws.close());
    await context.route("**/*",route=>{
      const req=route.request(),url=new URL(req.url());
      if(req.method()!=="GET"||!sites.has(url.origin)||req.redirectedFrom()||url.pathname.startsWith("/_vercel/")||
         (req.isNavigationRequest()&&url.href!==origin+"/"&&!approved.has(url.href)))return route.abort();
      return route.continue();
    });
    const start=performance.now();
    const response=await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200);
    row.homeMs=Math.ceil(performance.now()-start);
    row.id=await page.locator("#player[data-world]").getAttribute("data-world");
    const game=all.get(row.id);
    assert(game && picks[device].includes(row.id),"Unexpected opener");
    await inspect(page,game,touch,row,start);
    if(row.input!=="confirmed"){
      const frame=page.frames().find(r=>r.url()===game.hostedUrl);
      if(frame)row.signal=await frame.evaluate(()=>({
        canvas:document.querySelectorAll("canvas").length,
        webglUnavailable:/webgl.*(unavailable|disabled|enable|not supported|required)|hardware acceleration|no webgl|graphics.*unavailable/i.test(document.body.innerText),
        stalled:/loading|preparing/i.test(document.body.innerText),
        controls:document.querySelectorAll("button").length
      })).catch(()=>null);
    }
    row.gameDocumentMs=row.documentMs??row.playerMs;
    assert.equal(await page.locator("#player").getAttribute("data-world"),row.id);
    assert.equal(row.outcome,"interaction-confirmed");
    assert.equal(context.pages().length,1);
    // The proof screenshot is validated but is not part of response time.
    row.ms=row.responseMs;
  }catch(error){row.failure=String(error.message).split("\n")[0].slice(0,100);}
  finally{clearTimeout(timeout);await browser.close();}
  return row;
}

(async()=>{
  const rows=[];
  for(let i=0;i<n;i++){
    const row=await visit(i+1);
    console.log(JSON.stringify(row));
    rows.push(row);
  }
  // Missing confirmations are right-censored. Never drop them to lower p50.
  const times=rows.map(row=>row.ms??Infinity).sort((a,b)=>a-b);
  const median=(times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2;
  console.log(JSON.stringify({device,n,confirmed:times.filter(Number.isFinite).length,under1s:times.filter(t=>t<1000).length,
    medianMs:Number.isFinite(median)?median:null,p90Ms:times[Math.ceil(n*.9)-1]??null}));
  console.log(JSON.stringify({device,under200ms:times.filter(t=>t<=200).length,all:n}));
  if(median>=1000||rows.some(row=>row.failure))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
