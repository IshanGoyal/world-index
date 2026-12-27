"use strict";
const {chromium}=require("playwright");
const {publicIP,urlFor,allowed,inspect}=require("../scripts/capture.cjs");
const {resolve4}=require("node:dns").promises;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const touch=process.argv[2]==="touch";
const targets=["https://steel-crawlers.pages.dev/","https://honksaigon.fun/","https://chetaslua.github.io/super-mario-realism/"];
async function hostRule(host) {
  try {const ips=await resolve4(host); if(ips.length && ips.every(publicIP)) return "MAP "+host+" "+ips[0];}catch{}
}
async function visit(i,rules) {
  const site=urlFor(targets[i]), target=await hostRule(site.hostname);
  const row={i,touch};
  let browser,timer;
  try {
    if(!target)throw Error("dns");
    browser=await chromium.launch({channel:"chrome",chromiumSandbox:true,timeout:34000,
      env:{HOME:process.env.HOME,PATH:process.env.PATH,LANG:"en_US.UTF-8"},
      args:["--mute-audio","--no-proxy-server","--use-angle=swiftshader","--disable-quic","--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--host-resolver-rules="+[target,...rules,"MAP * ~NOTFOUND"].join(", ")]});
    timer=setTimeout(()=>browser.close().catch(()=>{}),369000);
    const ctx=await browser.newContext({viewport:touch?{width:320,height:568}:{width:640,height:360},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
    await ctx.routeWebSocket("**/*",s=>s.close());
    let bytes=0,count=0;
    await ctx.route("**/*",route=>{
      const q=route.request();
      if(q.url()==="https://tabtourist.com/"&&q.isNavigationRequest()&&!q.frame().parentFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">'});
      return ++count<=680&&bytes<124000000&&allowed(q,site)?route.continue():route.abort();
    });
    const p=await ctx.newPage();p.setDefaultTimeout(19000);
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
    const then=performance.now();const elapsed=()=>Math.round(performance.now()-then);row.target=site.href;
    await p.evaluate(async u=>{const outer=document.createElement('iframe');outer.style='display:block;width:100vw;height:100vh;border:0';outer.referrerPolicy="no-referrer";outer.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+"default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src "+u+'"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';const loaded=new Promise(r=>outer.onload=r);document.body.append(outer);await loaded;const f=outer.contentDocument.createElement("iframe");f.setAttribute("credentialless","");f.sandbox="allow-scripts allow-same-origin allow-pointer-lock";f.allow="autoplay 'none'; fullscreen 'none'; microphone 'none'; camera 'none'; geolocation 'none'; payment 'none'; usb 'none'";f.referrerPolicy="no-referrer";f.src=u;f.style="display:block;width:100vw;height:100vh;border:0";outer.contentDocument.body.append(f)},site.href);
    const f=p.frames()[2];await f.waitForURL(site.href,{timeout:7200,waitUntil:"commit"}).catch(()=>{});
    if(f.url()!==site.href){row.failed="frame";return}
    await f.waitForLoadState("domcontentloaded",{timeout:3200}).catch(()=>{});await pause(4300);
    async function state(){
      const {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,720)};
    }
    row.before=await state();
    const shot=async(label)=>{
      const frame=await p.screenshot({type:"jpeg",quality:42,timeout:34000});
      const data=frame.toString('base64');
      for(let j=0;j<data.length;j+=6800)console.log("SCENE "+i+" "+label+" "+(j/6800)+" "+data.slice(j,j+6800));
    };
    const holdKey=async(key,ms=2400)=>{await p.keyboard.down(key);await pause(ms);await p.keyboard.up(key)};
    const holdTouch=async(x,y,duration=2300,dx=0,dy=0)=>{
       const s=await ctx.newCDPSession(p);
       const send=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
       await send("touchStart",x,y);
       if(dx||dy)for(let j=1;j<=8;j++){await pause(70);await send("touchMove",x+dx*j/8,y+dy*j/8)}
       row.samples=[];
       for(let k=0;k<19;k++){
          await pause(7200);
          const snap=await state();
          if(snap.account||snap.blocked)break;
          const tally=snap.text.slice(0,80);row.samples.push([elapsed(),tally]);
          if(/^5 [1-9]/.test(tally)){row.pickupMs=elapsed();break}
       }
       await send("touchEnd");
    };
    const act=el=>touch?el.tap({timeout:5000}):el.click({timeout:5000});
    const holdButton=async(text,ms)=>{
      const button=f.getByText(text,{exact:true}).first();
      const b=await button.boundingBox();if(!b)return;
      await holdTouch(b.x+b.width/2,b.y+b.height/2,ms)
    };
    if(row.http!==200||row.before.blocked)return;
    if(row.before.loading)await pause(6000);
    row.ready=await state();
    if(row.ready.blocked)return;
    const buttons=()=>f.locator('button:visible,[role=button]:visible,a[href]:visible').evaluateAll(els=>els.slice(0,30).map(e=>[e.id,e.innerText.trim().slice(0,40),e.getAttribute("aria-label")?.slice(0,40)]));
    row.labels=await buttons();
    const pressAct=async el=>{
      if(!await el.evaluate(e=>!e.closest("a,form")))return;
      const b=await el.boundingBox();if(!b)return;
      const x=b.x+b.width/2,y=b.y+b.height/2;
      if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)
    };
    if(i===0){
      if(!await f.locator("#start").isVisible())return;
      const quality=f.locator("button#quality");
      for(let j=0;j<3&&await quality.isVisible();j++){
        if(/low|lite|performance|eco/i.test(await quality.innerText()))break;
        await pressAct(quality);await pause(400)
      }
      row.quality=await state();
      if(row.quality.blocked)return;
      await pressAct(f.locator("button#start"));row.start="Deploy";await pause(5200);
      row.active=await state();row.activeMs=elapsed();if(row.active.blocked||!row.active.canvas)return;
      row.activeLabels=await buttons();
      await shot("arena").catch(()=>{});
      if(touch){
        row.input="swipe left thumb up";await holdTouch(76,728,3000,4,-72);
      }else{
        row.input="W and fire";await p.mouse.move(340,162);await p.mouse.down();await holdKey("w",3800);await p.mouse.up()
      }
      row.after=await state();row.ms=elapsed();if(row.after.blocked)return;
      await shot("moved");return;
    }
    if(i===2){
      await pause(11000);row.ready=await state();if(row.ready.blocked)return;
      const start=f.locator("#sdr-btn-play");
      if(!await start.isVisible()){await shot("missing");return}
      await pressAct(start);row.start="Start shift";await pause(9500);await f.getByText("Start shift",{exact:true}).waitFor({state:"hidden",timeout:29000}).catch(()=>{});await pause(4000);
      row.active=await state();row.activeMs=elapsed();if(row.active.blocked||!row.active.canvas)return;
      row.activeLabels=await buttons();
      await pause(9600);await shot("aqueduct").catch(()=>{});
      if(touch){
        const right=f.getByRole('button',{name:/^right$|move right|^→$/i}).first();
        if(await right.isVisible()){
          const b=await right.boundingBox();row.input="Right";if(b)await holdTouch(b.x+b.width/2,b.y+b.height/2,20500)
        }else{
          const jump=f.getByRole("button",{name:/^jump$/i}).first();
          if(await jump.isVisible()){row.input="Jump";await pressAct(jump)}
          else {row.input="aim";await p.touchscreen.tap(232,350)}
        }
      }else{row.input="ArrowRight and C";await holdKey("ArrowRight",3600);await p.keyboard.press("c")}
      await pause(2400);row.after=await state();row.ms=elapsed();if(!row.after.blocked)await shot("moved").catch(()=>{});if(!row.after.blocked&&await f.locator("#sdr-t-fire").isVisible()){await pressAct(f.locator("#sdr-t-fire"));await pause(8100);row.fire=await state();row.fireMs=elapsed();if(!row.fire.blocked)await shot("fire")}return;
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  await visit(({steel:0,saigon:1,dario:2})[process.argv[3]],rules);
})();
