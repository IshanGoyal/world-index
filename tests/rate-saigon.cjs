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
    browser=await chromium.launch({channel:"chrome",chromiumSandbox:true,timeout:45000,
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
    const then=performance.now();const elapsed=()=>Math.round(performance.now()-then);row.target=site.href;
    await p.evaluate(async u=>{const outer=document.createElement('iframe');outer.style='display:block;width:100vw;height:100vh;border:0';outer.referrerPolicy="no-referrer";outer.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+"default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src "+u+'"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';const loaded=new Promise(r=>outer.onload=r);document.body.append(outer);await loaded;const f=outer.contentDocument.createElement("iframe");f.setAttribute("credentialless","");f.sandbox="allow-scripts allow-same-origin allow-pointer-lock";f.allow="autoplay 'none'; fullscreen 'none'; microphone 'none'; camera 'none'; geolocation 'none'; payment 'none'; usb 'none'";f.referrerPolicy="no-referrer";f.src=u;f.style="display:block;width:100vw;height:100vh;border:0";outer.contentDocument.body.append(f)},site.href);
    const f=p.frames()[2];await f.waitForURL(site.href,{timeout:7200,waitUntil:"commit"}).catch(()=>{});
    if(f.url()!==site.href){row.failed="frame";return}
    await f.waitForLoadState("domcontentloaded",{timeout:3200}).catch(()=>{});await pause(4300);
    async function state(){
      const {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,1550)};
    }
    row.before=await state();
    const shot=async(label)=>{
      const frame=await p.screenshot({type:"jpeg",quality:42,timeout:23000});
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
    const advisory=async x=>x.canvas&&!x.account&&x.loadError&&await f.evaluate(()=>{
      const t=document.body.innerText||'';
      return t.includes('Slow? Turn on hardware acceleration in your browser.')&&!!document.querySelector("button[data-action='free']")&&!document.querySelector('input,textarea,form')&&!/no 3d graphics|files are missing|reload the page|blocked|captcha|access denied|failed to|verify (you|your)/i.test(t)
    });
    if(row.http!==200||row.before.account||row.before.blocked&&!await advisory(row.before))return;
    if(row.before.loading)await pause(6000);
    row.ready=await state();
    if(row.ready.blocked&&!await advisory(row.ready))return;
    const buttons=()=>f.locator('button:visible,[role=button]:visible,a[href]:visible').evaluateAll(els=>els.slice(0,30).map(e=>[e.id,e.innerText.trim().slice(0,40),e.getAttribute("aria-label")?.slice(0,40)]));
    if (i===1) {
      const ride=f.locator('button[data-action="free"]:visible').first(),gas=f.locator('button[data-t="up"]:visible').first();
      await ride.waitFor({state:'visible',timeout:40000}).catch(()=>{});
      row.ready=await state(); row.advisory=await advisory(row.ready); if(row.ready.blocked&&!row.advisory)return;
      row.labels=await buttons();
      if(!await ride.isVisible()){await shot("menu");return}
      const press=async b=>{if(!await b.evaluate(e=>!e.closest("a,form")))throw Error("non-game element");const box=await b.boundingBox();if(!box)return;const x=box.x+box.width/2,y=box.y+box.height/2;if(!await b.evaluate(e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}))throw Error("button not visible");if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)};
      row.start="Free ride";await press(ride);
      const guest=f.locator('button[data-action="free"]:visible').filter({hasText:/^Play without X$/i}).first();
      await guest.waitFor({state:'visible',timeout:8500}).catch(()=>{});
      if(await guest.isVisible()){
        const gate=await state();
        if(gate.blocked||gate.account||!gate.text?.includes('Before you ride')||await f.locator('input:visible,form:visible,textarea:visible').count())return;
        await press(guest);row.guest='Play without X';
      }
      const speed=f.locator('[data-k="speed"]:visible').first();await speed.waitFor({state:"visible",timeout:49000}).catch(()=>{});
      await pause(2900);row.active=await state();row.activeMs=elapsed();if(row.active.blocked)return;row.activeLabels=await buttons();
      if(!await speed.isVisible()){await shot("wait");return}
      row.speed0=await speed.textContent();row.kmh=[];const controls=await ctx.newCDPSession(p);
      if(touch) {
        const b=await gas.boundingBox({timeout:15000});
        if(!b||!await gas.evaluate(e=>{const b=e.getBoundingClientRect();return !e.closest('a,form')&&e.getAttribute("aria-label")==="Gas"&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}))return;
        row.input="Gas";await controls.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});
      }else{row.input="W";await p.keyboard.down("w")}
      try {
        for(let j=0;j<27;j++){
          await pause(1900);
          if(!await speed.isVisible()) break;
          row.kmh.push((await speed.textContent()).slice(0,9));
          if(Number(row.kmh.at(-1))>7)break;
        }
        row.after=await state();row.ms=elapsed();
        if(!row.after.blocked&&!row.after.account)await shot(touch?"touch":"desktop");
      }finally{if(touch)await controls.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});else await p.keyboard.up('w')}
      return
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  await visit(({steel:0,saigon:1,dario:2})[process.argv[3]],rules);
})();
