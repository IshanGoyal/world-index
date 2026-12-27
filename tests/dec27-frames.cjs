"use strict";
const {chromium}=require("playwright");
const {publicIP,urlFor,allowed,inspect}=require("../scripts/capture.cjs");
const {resolve4}=require("node:dns").promises;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const touch=process.argv[2]==="touch";
const targets=["https://tomreilly.dev/break-the-dam/","https://noflyzonegame.com/","https://map.racing/","https://games.snktcodes.com/junk-car/"];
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
    timer=setTimeout(()=>browser.close().catch(()=>{}),68000);
    const ctx=await browser.newContext({viewport:touch?{width:390,height:844}:{width:900,height:530},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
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
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,1200)};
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
    await pause(2400);
    const labels=()=>f.locator("button:visible,[role=button]:visible").evaluateAll(els=>els.map(e=>[e.textContent.trim().slice(0,45),e.getAttribute('aria-label')?.slice(0,45),e.id?.slice(0,32)]).slice(0,26));
    row.ready=await state(); if(row.ready.blocked||row.ready.account)return;
    row.labels=await labels();
    await shot("before").catch(()=>{});
    const safe=async (el)=>await el.isVisible()&&await el.evaluate(b=>!b.closest("a,form,input,select,textarea,[contenteditable]"));
    const choose=async (pattern)=>{const el=f.getByRole("button",{name:pattern}).first();if(await safe(el)){row.start=await el.innerText();await act(el);return true}};
    await choose(/^(play|begin|start|play now|start game|single player|drive|free drive|free roam|start race|time trial|play offline|start mission|tap to start|start engine|race|launch game|launch)$/i);
    if(row.start)await pause(3600);
    row.active=await state();if(row.active.blocked||row.active.account)return;
    row.next=await labels();
    if(row.active.canvas){
      if(touch){
        const button=f.getByRole("button",{name:/^(up|gas|accelerate|throttle|fire|shoot|brake|drop|go|▲)$/i}).first();
        if(await safe(button)){
          const b=await button.boundingBox();row.input="touch "+(await button.innerText());
          await holdTouch(b.x+b.width/2,b.y+b.height/2,2600)
        }else if(await f.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.tagName==="CANVAS")){
          row.input="center canvas";await holdTouch(195,422,1200,0,-45)
        }
      }else{
        if(await f.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2)?.tagName==="CANVAS")){
          await p.mouse.click(450,265);row.input="canvas click";
        }
        if((i===2||i===3)&&await f.evaluate(()=>!document.activeElement.closest("a,form,input,select,textarea,[contenteditable]"))){
          row.input=(row.input||"")+" W";await holdKey("w",2600)
        }
      }
    }
    await pause(1200);row.after=await state();
    if(!row.after.account&&!row.after.blocked)await shot("after");
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  for(const i of ({air:[0,1],cars:[2,3]})[process.argv[3]])await visit(i,rules);
})();
