"use strict";
const {chromium}=require("playwright");
const {publicIP,urlFor,allowed,inspect}=require("../scripts/capture.cjs");
const {resolve4}=require("node:dns").promises;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const touch=process.argv[2]==="touch";
const targets=["https://kopala.city/drive","https://emk.daniel-green.chatgpt.site/","https://castle-siege-ochre.vercel.app/"];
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
    timer=setTimeout(()=>browser.close().catch(()=>{}),180000);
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
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,1300)};
    }
    row.before=await state(); if(row.before.blocked)return;
    const shot=async(label)=>{
      if(f.url()!==site.href||(await state()).blocked)return; const frame=await p.screenshot({type:"jpeg",quality:42,timeout:12000}).catch(()=>null); if(!frame)return;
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

    const labels=()=>f.locator('button:visible,[role="button"]:visible').evaluateAll(els=>els.map(e=>[e.innerText?.trim()?.slice(0,50),e.ariaLabel?.slice(0,42),e.id?.slice(0,45)]).slice(0,32));
    const okay=async()=>f.url()===site.href&&!(await state()).blocked;
    const safe=async el=>await el.isVisible()&&await el.evaluate(e=>!e.closest('a,form')&&!e.form&&!e.hasAttribute('form')&&!e.hasAttribute('href'));
    await pause(3500);
    row.ready=await state();if(!await okay())return;
    row.labels=await labels();
    await shot("before");
    const start=f.getByRole("button",{name:/^(play|enter|play now|start|play game|start game|start driving|enter city|explore|begin|begin siege|launch game|start siege|start battle|play solo|free roam|single player|enter kansas city|drive|free drive|start tour|explore on foot)$/i}).first();
    if(await okay()&&await safe(start)){row.start=await start.innerText();await act(start);await pause(4200);await shot('entered')}
    for(let i=0;i<6;i++){const r=await state();if(!r.loading||r.blocked)break;await pause(2100)}
    row.active=await state();if(!await okay())return;
    row.controls=await labels();
    if(!row.active.canvas)return;
    const surface=f.locator('canvas:visible').first();
    if(!await safe(surface))return;
    await shot("idle");
    if(!await okay())return;
    if(!touch){
       const shell=await f.frameElement();await shell.focus();await shell.dispose();
       row.input="W";await holdKey("w",3100);
    }else{
       const gas=f.getByRole("button",{name:/^(accelerate|gas|throttle|forward|move forward|drive forward|▲|↑|walk forward|up)$/i}).first();
       if(await safe(gas)){
         const b=await gas.boundingBox();if(!b)return;
         row.input="throttle";await holdTouch(b.x+b.width/2,b.y+b.height/2,3200)
       }else{
         const b=await surface.boundingBox();if(!b||b.width<250||b.height<230)return;
         const x=b.width*.23,y=b.height*.75;
         await surface.tap({position:{x,y},trial:true,timeout:1300});
         if(!await okay())return;
         row.input="drag";await holdTouch(b.x+x,b.y+y,2400,6,-80);
       }
    }
    await pause(500);row.after=await state();await shot("after");
    if(!touch&&await okay()){
      row.secondary="A";await holdKey("a",1850);await pause(200);row.left=await state();await shot("left");
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  await visit(["kopala","kansas","castle"].indexOf(process.argv[3]),rules);
})();
