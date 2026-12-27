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
  "https://meshy.land/games/egret-pier-071-lhqhyzcdewto",
  "https://openkfc.com/home/index.html",
  "https://openkfc.com/?play=1",
  "https://boston-drive.aecohen.chatgpt.site/"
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
    timer=setTimeout(()=>browser.close().catch(()=>{}),23000);
    const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:640,height:360},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
    await ctx.routeWebSocket("**/*",s=>s.close());
    let bytes=0,count=0;
    await ctx.route("**/*",route=>{
      const q=route.request();
      if(q.url()==="https://tabtourist.com/"&&q.isNavigationRequest()&&!q.frame().parentFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">'});
      return ++count<=680&&bytes<124000000&&allowed(q,site)?route.continue():route.abort();
    });
    const p=await ctx.newPage();p.setDefaultTimeout(11000);
    p.on("popup",q=>q.close().catch(()=>{}));
    p.on("response",s=>{
      const headers=s.headers();bytes+=Number(headers["content-length"])||0;
      if(s.url()===site.href&&s.request().isNavigationRequest()){
        row.http=s.status();row.frameRule=(headers["x-frame-options"]||headers["content-security-policy"]?.match(/frame-ancestors [^;]+/)?.[0])?.slice(0,90);
        if(s.status()>=300&&s.status()<400 && headers.location)row.redirect=new URL(headers.location,site).origin+new URL(headers.location,site).pathname.slice(0,90);
      }
    });
    p.on("pageerror",()=>row.errors=(row.errors||0)+1);
    await p.goto(site.href,{waitUntil:"commit",timeout:11000}).catch(()=>{});
    const f=p.mainFrame();
    if(f.url()!==site.href){row.failed="no-document";return}
    await f.waitForLoadState("domcontentloaded",{timeout:5000}).catch(()=>{});
    await pause(4200);
    async function state(){
      const {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,720)};
    }
    row.before=await state();
    if(!row.before.blocked){
     row.links=await f.locator('button:visible, a[href]:visible').evaluateAll(els=>els.filter(e=>/play|embed|start|guest|games|source/i.test(e.innerText)).slice(0,6).map(e=>[e.innerText.slice(0,35),e.pathname?.slice(0,67)]))
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  for(const i of ({originals:[6,9,14,2,3,4,5,7,8,12]})[process.argv[3]])await visit(i,rules);
})();
