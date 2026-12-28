"use strict";
// Opt-in evidence run. The creator URL remains the default unless both
// profiles independently confirm the exact local package and it is reviewed.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const candidate=require("../data/regolith-candidate.json");
const {verifiedBuild}=require("../scripts/creator-mirror.cjs");
async function colors(page,timeout=7000) {
  // Sample the composited screen, not just canvas dimensions. Never persist
  // images or raw creator text in the report. A nonblank view can be a menu.
  const {width,height}=page.viewportSize();
  const shot=await page.screenshot({type:"png",timeout,clip:{
    x:Math.floor(width*.25),y:Math.floor(height*.3),width:Math.floor(width*.5),height:Math.floor(height*.4)
  }});
  return page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=48;c.height=32;ctx.drawImage(image,0,0,48,32);image.close();
    const p=ctx.getImageData(0,0,48,32).data, values=new Set();
    for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
    return values.size;
  },shot.toString("base64"));
}
async function check(browser,build,touch){
  const ctx=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:touch?{width:844,height:390}:{width:960,height:540},
    permissions:[],serviceWorkers:"block",acceptDownloads:false});
  try{
    let blocked=false,errors=0;
    await ctx.route("**/*",r=>{blocked=true;return r.abort();});
    await ctx.routeWebSocket("**/*",s=>{blocked=true;return s.close();});
    const p=await ctx.newPage();
    p.setDefaultTimeout(60000);
    p.on("pageerror",()=>{errors++;});
    await p.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><style>*{margin:0;border:none}iframe{display:block;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>');
    const t=performance.now(),ms=()=>Math.round(performance.now()-t);
    await p.locator("iframe").evaluate((n,d)=>{n.srcdoc=d;},build.bytes.toString("utf8"));
    const f=p.frames().find(f=>f.parentFrame());
    const act=sel=>f.locator(sel)[touch?"tap":"click"]();
    await act("#btnPlay");
    const startMs=ms();
    await act("#cardGo");
    const response=f.getByText(/solar array deploy(?:ing|ed)/i).first();
    assert(!await response.isVisible());
    const inputMs=ms();
    if(touch)await act('button[data-k="KeyT"]');else await p.keyboard.press("t");
    await response.waitFor({state:"visible"});
    const responseMs=ms();
    const count=await colors(p,30000);
    assert(count>4 && await f.locator("canvas#stage").isVisible());
    assert.equal(f.url(),"about:srcdoc");
    assert(!blocked && errors===0 && !f.isDetached());
    console.log("LUNAR_CONTROL",JSON.stringify({id:candidate.id,sha256:build.meta.sha256,device:touch?"touch":"desktop",
      startMs,inputMs,responseMs,colors:count,action:touch?"Tap Array":"Press T",result:"Solar array deploying"}));
  } finally {await ctx.close();}
}
(async()=>{
  const build=await verifiedBuild(candidate,fetch,{bytes:4*1024*1024,until:performance.now()+60000});
  assert(build && build.meta.sha256===candidate.sha256,"Candidate unavailable");
  const browser=await chromium.launch({channel:"chrome",chromiumSandbox:true,args:["--use-angle=swiftshader","--mute-audio"]});
  try {
    for(const touch of [false,true]){
      try {await check(browser,build,touch);}
      catch(e){console.error("Lunar input unconfirmed on",touch?"touch":"desktop",e.name);process.exitCode=1;}
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
