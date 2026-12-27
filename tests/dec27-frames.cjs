"use strict";
const {chromium}=require("playwright");
const {publicIP,urlFor,allowed,inspect}=require("../scripts/capture.cjs");
const {resolve4}=require("node:dns").promises;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const touch=process.argv[2]==="touch";
const targets=[
  "https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/",
  "https://meshy.land/s/5rMbk2",
  "https://patch.gg/play/blendi/manhattan",
  "https://claude.ai/artifact/BTZFEzbxvXG497n3DkDDu2",
  "https://radar-normativo.com.mx/cdmx-roam/",
  "https://slop-studios.itch.io/slop-heaven-ascension",
  "https://gutstomper.vercel.app/",
  "https://www.spawn.co/@izkimar/soulgate",
  "https://aikautau.work/labs/sorato/play/",
  "https://iron-maw.vercel.app/?track=frost",
  "https://acoh64.github.io/Boston-Drive/",
  "https://openkfc.com/",
  "https://coldtires.com/",
  "https://meshy.land/g/egret-pier-071-lhqhyzcdewto",
  "https://meshy.land/games/egret-pier-071-lhqhyzcdewto"
];
async function hostRule(host) {
  try {const ips=await resolve4(host); if(ips.length && ips.every(publicIP)) return "MAP "+host+" "+ips[0];}catch{}
}
async function visit(i,rules) {
  const site=urlFor(targets[i]), target=await hostRule(site.hostname);
  const row={i,touch};
  let browser,timer;
  try {
    if(!target)throw Error("dns");
    browser=await chromium.launch({channel:"chrome",chromiumSandbox:true,timeout:9500,
      env:{HOME:process.env.HOME,PATH:process.env.PATH,LANG:"en_US.UTF-8"},
      args:["--mute-audio","--no-proxy-server","--use-angle=swiftshader","--disable-quic","--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--host-resolver-rules="+[target,...rules,"MAP * ~NOTFOUND"].join(", ")]});
    timer=setTimeout(()=>browser.close().catch(()=>{}),21000);
    const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:1120,height:630},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
    await ctx.routeWebSocket("**/*",s=>s.close());
    let bytes=0,count=0;
    await ctx.route("**/*",route=>{
      const q=route.request();
      if(q.url()==="https://review.invalid/"&&q.isNavigationRequest()&&!q.frame().parentFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">'});
      return ++count<=340&&bytes<50000000&&allowed(q,site)?route.continue():route.abort();
    });
    const p=await ctx.newPage();p.setDefaultTimeout(2400);
    p.on("popup",q=>q.close().catch(()=>{}));
    p.on("response",s=>{
      const headers=s.headers();bytes+=Number(headers["content-length"])||0;
      if(s.url()===site.href&&s.request().isNavigationRequest()){
        row.http=s.status();row.frameRule=(headers["x-frame-options"]||headers["content-security-policy"]?.match(/frame-ancestors [^;]+/)?.[0])?.slice(0,90);
        if(s.status()>=300&&s.status()<400 && headers.location)row.redirect=new URL(headers.location,site).origin;
      }
    });
    p.on("pageerror",()=>row.errors=(row.errors||0)+1);
    await p.goto("https://review.invalid/");
    await p.evaluate(u=>{const f=document.createElement("iframe");f.setAttribute("credentialless","");f.sandbox="allow-scripts allow-same-origin allow-pointer-lock";f.allow="autoplay 'none'; fullscreen 'none'; microphone 'none'; camera 'none'; geolocation 'none'; payment 'none'; usb 'none'";f.referrerPolicy="no-referrer";f.src=u;f.style="display:block;width:100vw;height:100vh;border:0";document.body.append(f)},site.href);
    const f=p.frames()[1];await f.waitForURL(site.href,{timeout:7200,waitUntil:"commit"}).catch(()=>{});
    if(f.url()!==site.href){row.failed="frame";return}
    await f.waitForLoadState("domcontentloaded",{timeout:3200}).catch(()=>{});await pause(2100);
    async function state(){
      const {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,320)};
    }
    row.before=await state();
    if(row.before.loading){await pause(2550);row.ready=await state()}
    if((row.ready||row.before).blocked)return;
    const start=f.getByRole('button',{name:/^(start race|start|play|start game|start driving|start run|enter city|start exploring|play offline|single player|free roam|enter world)$/i}).first();
    if(await start.isVisible()&&await start.evaluate(b=>!b.closest("a,form")&&!b.hasAttribute("form"))){
      row.start=await start.innerText();await (touch?start.tap():start.click());await pause(1200);
    }
    const active=await state();if(active.blocked||!active.canvas)return;
    row.active=active;
    if(touch){
      const s=await ctx.newCDPSession(p);
      await s.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:95,y:700}]});
      for(let j=1;j<=8;j++){await pause(120);await s.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:95+j*4,y:700-j*12}]})}
      await s.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});row.input="swipe";
    }else{
      await f.locator("canvas").first().focus({timeout:800}).catch(()=>{});
      await p.keyboard.down("w");await pause(1800);await p.keyboard.up("w");await p.keyboard.down("ArrowRight");await pause(650);await p.keyboard.up("ArrowRight");row.input="W and right";
    }
    row.after=await state();
  }catch(e){row.failed=e.name}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  for(let i=0;i<targets.length;i++)await visit(i,rules);
})();
