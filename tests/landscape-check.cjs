"use strict";
const {chromium}=require("playwright");
const {publicIP,urlFor,allowed,inspect}=require("../scripts/capture.cjs");
const {resolve4}=require("node:dns").promises;
const pause=ms=>new Promise(r=>setTimeout(r,ms));

const targets=[null,null,"https://castle-siege-ochre.vercel.app/"];
async function hostRule(host) {
  try {const ips=await resolve4(host); if(ips.length && ips.every(publicIP)) return "MAP "+host+" "+ips[0];}catch{}
}
async function visit(i,rules,touch) {
  const site=urlFor(targets[i]), target=await hostRule(site.hostname);
  const row={i,touch};
  let browser,timer;
  try {
    if(!target)throw Error("dns");
    browser=await chromium.launch({channel:"chrome",chromiumSandbox:true,timeout:24000,
      env:{HOME:process.env.HOME,PATH:process.env.PATH,LANG:"en_US.UTF-8"},
      args:["--mute-audio","--no-proxy-server","--use-angle=swiftshader","--disable-quic","--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--host-resolver-rules="+[target,...rules,"MAP * ~NOTFOUND"].join(", ")]});
    timer=setTimeout(()=>browser.close().catch(()=>{}),232000);
    const ctx=await browser.newContext({viewport:touch?{width:844,height:390}:{width:1024,height:576},hasTouch:touch,isMobile:touch,acceptDownloads:false,serviceWorkers:"block",permissions:[]});
    await ctx.routeWebSocket("**/*",s=>s.close());
    let bytes=0,count=0;
    await ctx.route("**/*",route=>{
      const q=route.request();
      if(q.url()==="https://tabtourist.com/"&&q.isNavigationRequest()&&!q.frame().parentFrame())return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0">'});
      return ++count<=680&&bytes<124000000&&allowed(q,site)?route.continue():route.abort();
    });
    const p=await ctx.newPage();p.setDefaultTimeout(16000);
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
    await f.waitForLoadState("domcontentloaded",{timeout:3200}).catch(()=>{});await pause(2100);
    async function state(){
      let {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,1300)};
    }
    const siteStill=()=>{const u=new URL(f.url());return u.origin===site.origin&&u.pathname===site.pathname&&u.search===site.search};
    row.before=await state(); if(row.before.blocked){await pause(4200);row.settled=await state();if(row.settled.blocked)return;}
    const shot=async(label)=>{
      if(!siteStill()||(await state()).blocked)return; const frame=await p.screenshot({type:"jpeg",quality:34,timeout:20000}).catch(()=>null); if(!frame)return;
      const data=frame.toString('base64');
      for(let j=0;j<data.length;j+=6800)console.log("SCENE "+(touch?'T':'D')+i+" "+label+" "+(j/6800)+" "+data.slice(j,j+6800));
    };
    const holdKey=async(key,ms=2400)=>{await p.keyboard.down(key);await pause(ms);await p.keyboard.up(key)};
    const holdTouch=async(x,y,duration=2300,dx=0,dy=0)=>{
       const s=await ctx.newCDPSession(p);
       const send=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
       await send("touchStart",x,y);
       if(dx||dy)for(let j=1;j<=8;j++){await pause(70);await send("touchMove",x+dx*j/8,y+dy*j/8)}
       await pause(duration);await send("touchEnd");
    };
    const act=async el=>{const b=await el.boundingBox();if(!b)return;const x=b.x+b.width/2,y=b.y+b.height/2;if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y)};
    const holdButton=async(text,ms)=>{
      const button=f.getByText(text,{exact:true}).first();
      const b=await button.boundingBox();if(!b)return;
      await holdTouch(b.x+b.width/2,b.y+b.height/2,ms)
    };

    const labels=()=>f.locator('button:visible,[role="button"]:visible').evaluateAll(els=>els.map(e=>[e.innerText?.trim()?.slice(0,50),e.ariaLabel?.slice(0,42),e.id?.slice(0,45)]).slice(0,32));
    const okay=async()=>siteStill()&&!(await state()).blocked;
    const safe=async el=>await el.isVisible()&&await el.evaluate(e=>!e.closest('a,form')&&!e.form&&!e.hasAttribute('form')&&!e.hasAttribute('href'));
    const interact=async el=>{
      if(!await okay()||!await el.isVisible())return false;
      const valid=await el.evaluate(e=>{
         if(e.closest("form")||e.form||e.hasAttribute('form'))return false;
         const link=e.closest("a[href]");
         return !link||(!link.target&&link.origin===location.origin&&link.pathname===location.pathname&&link.search===location.search&&link.hash);
      });
      if(!valid)return false;
      await act(el);return true;
    };
    const list=async()=>f.locator('a[href]:visible,button:visible,[role="button"]:visible').evaluateAll(els=>els.map(e=>[e.innerText?.trim()?.slice(0,65),e.ariaLabel?.slice(0,45),e.id?.slice(0,35),e.tagName,e.pathname?.slice(0,65),e.hash?.slice(0,65)]).slice(0,28));
    await pause(3000);row.ready=await state();if(!await okay())return;
    row.labels=await list();

    const choose=async(name)=>{
      for(const sel of [f.getByRole("button",{name}).first(), f.getByText(name).first()]){
        if(await interact(sel))return true;
      }
      return false;
    };
    const look=async()=>{
       const b={x:(touch?390:640)*.62,y:(touch?844:360)*.43};
       const target=await f.evaluate(({x,y})=>{const n=document.elementFromPoint(x,y);return !!n&&!n.closest("a,form,input,button,textarea,select,[role='button']")},b);
       if(!target||!await okay())return false;
       if(touch)await holdTouch(b.x,b.y,420,-120,5);
       else{
         await p.mouse.move(b.x,b.y);await p.mouse.down();await p.mouse.move(b.x-125,b.y,{steps:8});await p.mouse.up();
       }
       return true;
    };
    if(i===2){
      await f.getByRole("button",{name:/^Begin the siege$/i}).first().waitFor({state:'visible',timeout:55000}).catch(()=>{});await pause(4400);if(!await okay())return;row.start=await choose(/^Begin the siege$/i);
      await pause(2800);if(!row.start||!await okay())return;
      row.tutorial=await choose(/^Skip the lesson$/i);
      await pause(1100);if(!await okay())return;
      
      await pause(7000);
      row.active=await state();row.activeMs=elapsed();await shot("day");
      if(!await okay()||!row.active.canvas)return;
      const tool=f.getByRole("button",{name:/^Archer Tower, 120 gold$/i}).first();
      const valid=async button=>await safe(button)&&await button.evaluate(e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))});
      row.archerReachable=await valid(tool);
      row.buildButtons=await f.locator("button[aria-label*='gold' i]").evaluateAll(els=>els.map(e=>{
        const b=e.getBoundingClientRect();return [e.getAttribute('aria-label'),e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))];
      }));
      const cannon=f.getByRole("button",{name:/^Cannon Tower, 240 gold$/i}).first();
      const mage=f.getByRole("button",{name:/^Mage Tower, 360 gold$/i}).first();
      const chosen=row.archerReachable?tool:(await valid(cannon)?cannon:(await valid(mage)?mage:null));
      if(chosen&&await interact(chosen)){
        await pause(1600);if(!await okay())return;
        row.tool=await state();row.toolMs=elapsed();await shot("tool");
        for(const [x,y] of (touch?[[283,247],[534,242],[210,176],[418,272],[550,166],[312,184],[331,225],[470,221],[278,184],[385,193],[456,170],[315,252],[219,208],[496,242]]:[[364,331],[665,322],[514,408],[728,295],[453,295],[590,262],[259,253],[591,327]])){
          if(!await okay())return;
          if(!await f.evaluate(([x,y])=>document.elementFromPoint(x,y)?.tagName==="CANVAS",[x,y]))continue;
          if(touch)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
          await pause(1050);row.placed=await state();row.placedMs=elapsed();
          if(parseInt(row.placed.text)<parseInt(row.tool.text)-50)break;
        }
        await shot("result");
      }
      if(!await okay())return;
      const horn=f.getByRole("button",{name:/^Sound the horn and begin the night$/i});
      if(await safe(horn))row.input=await interact(horn).catch(()=>false);
      if(!row.input&&!touch&&await okay()){
        const el=await f.frameElement();await el.focus();await el.dispose();
        await p.keyboard.press("n");row.input="N";
      }
      await pause(3200);if(!await okay())return;row.after=await state();row.ms=elapsed();await shot("night");
      if(!await okay())return;
      if(await choose(/^(?:Begin (?:the )?night|Yes|Start night|Continue|Sound the horn)$/i).catch(()=>false))row.confirm=true;
      await pause(3300);if(!await okay())return;
      row.more=await state();row.moreMs=elapsed();await shot("battle");
      return;
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  await visit(2,rules,process.argv[2]==="touch");
})();
