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
  "https://openkfc.com/?play=1&backend=webgl2&quality=low&decode=main&fullLight=1",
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
    timer=setTimeout(()=>browser.close().catch(()=>{}),252000);
    const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:480,height:320},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
    await ctx.routeWebSocket("**/*",s=>s.close());
    let bytes=0,count=0;
    await ctx.route("**/*",route=>{
      const q=route.request();
      if(q.url()==="https://tabtourist.com/"&&q.isNavigationRequest()&&!q.frame().parentFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">'});
      return ++count<=1700&&bytes<295000000&&allowed(q,site)?route.continue():route.abort();
    });
    const p=await ctx.newPage();p.setDefaultTimeout(11000);
    p.on("popup",q=>q.close().catch(()=>{}));
    p.on("response",s=>{
      const headers=s.headers();bytes+=Number(headers["content-length"])||0;
      if(s.url()===site.href&&s.request().isNavigationRequest()){
        row.http=s.status();row.frameRule=(headers["x-frame-options"]||headers["content-security-policy"]?.match(/frame-ancestors [^;]+/)?.[0])?.slice(0,90);
        if(s.status()>=300&&s.status()<400 && headers.location)row.redirect=new URL(headers.location,site).origin;
      }
    });
    p.on("pageerror",()=>row.errors=(row.errors||0)+1);
    await p.goto("https://tabtourist.com/");
    await p.evaluate(async u=>{const outer=document.createElement('iframe');outer.style='display:block;width:100vw;height:100vh;border:0';outer.referrerPolicy="no-referrer";outer.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+"default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src "+u+'"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';const loaded=new Promise(r=>outer.onload=r);document.body.append(outer);await loaded;const f=outer.contentDocument.createElement("iframe");f.setAttribute("credentialless","");f.sandbox="allow-scripts allow-same-origin allow-pointer-lock";f.allow="autoplay 'none'; fullscreen 'none'; microphone 'none'; camera 'none'; geolocation 'none'; payment 'none'; usb 'none'";f.referrerPolicy="no-referrer";f.src=u;f.style="display:block;width:100vw;height:100vh;border:0";outer.contentDocument.body.append(f)},site.href);
    const f=p.frames()[2];await f.waitForURL(site.href,{timeout:7200,waitUntil:"commit"}).catch(()=>{});
    if(f.url()!==site.href){row.failed="frame";return}
    await f.waitForLoadState("domcontentloaded",{timeout:3200}).catch(()=>{});await pause(2100);
    async function state(){
      const {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,720)};
    }
    row.before=await state();
    const shot=async(label)=>{
      const frame=await p.screenshot({type:"jpeg",quality:38,timeout:10000});
      const data=frame.toString('base64');
      for(let j=0;j<data.length;j+=6800)console.log("SCENE "+i+" "+label+" "+(j/6800)+" "+data.slice(j,j+6800));
    };
    const holdKey=async(key,ms=2400)=>{await p.keyboard.down(key);await pause(ms);await p.keyboard.up(key)};
    const holdTouch=async(x,y,duration=2300,dx=0,dy=0)=>{
       const s=await ctx.newCDPSession(p);
       const send=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
       await send("touchStart",x,y);
       if(dx||dy)for(let j=1;j<=8;j++){await pause(70);await send("touchMove",x+dx*j/8,y+dy*j/8)}
       await pause(duration);await send("touchEnd");
    };
    const act=el=>touch?el.tap({timeout:5000}):el.click({timeout:5000});
    const holdButton=async(text,ms)=>{
      const button=f.getByText(text,{exact:true}).first();
      const b=await button.boundingBox();if(!b)return;
      await holdTouch(b.x+b.width/2,b.y+b.height/2,ms)
    };
    if (i===6) {
      if(row.before.blocked||!row.before.canvas)return;
      await shot("title");
      if(touch)await p.touchscreen.tap(195,729);
      else {await p.mouse.click(150,245);await p.keyboard.press('Enter')}
      await pause(2300);await shot("entered");
      if(touch)await holdTouch(73,728,3200,10,-75);
      else {await holdKey("w");await p.keyboard.press("v")}
      await pause(1300);await shot("moved");return;
    }
    if(i===16){
      const kfc=()=>f.evaluate(()=>["fly","down","period","loading"].map(id=>[document.getElementById(id)?.textContent?.trim().slice(0,48),!!document.getElementById(id)?.offsetWidth]));
      for(let n=0;n<38;n++){
        const got=await kfc();row.got=got;
        console.log("KFC",n,bytes,count,JSON.stringify(got));
        if(!got[3][1])break;await pause(4000);
      }
      row.ready=await state();if(row.ready.blocked||row.got[3][1])return;
      row.prev=await kfc();row.active=await state();
      if(touch){const b=await f.locator("#fly").boundingBox();if(b)await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)}
      else {await p.mouse.click(186,133);await p.keyboard.press("f")}
      await pause(3500);row.next=await kfc();row.after=await state();
      await shot("after");return;
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  await visit(16,rules);
})();
