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
      let {canvas,menu,account,loading,blocked,loadError}=await f.evaluate(inspect);
      if(i===0&&account&&canvas&&!loadError&&f.url()===site.href){
        const flags=await f.evaluate(()=>{
          const shown=e=>{const b=e.getBoundingClientRect();return b.width&&b.height&&b.bottom>0&&b.right>0&&b.left<innerWidth&&b.top<innerHeight&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})};
          const fields=[...document.querySelectorAll("input:not([type=hidden]),textarea,[contenteditable=true],form")].filter(shown);
          const map=e=>e.tagName==="INPUT"&&["text","search"].includes(e.type)&&!e.form&&/^place or km code$/i.test(e.placeholder);
          const warning=/password|sign ?in|sign ?up|log ?in|nickname|username|your (?:name|email)|account|wallet|captcha|access denied|security checkpoint|forbidden/i.test(document.body.innerText);
          return {fields:fields.length,map:fields.filter(map).length,warning};
        });
        row.fieldCheck=flags;
        if(flags.fields===1&&flags.map===1&&!flags.warning){account=false;blocked=false}
      }
      return {canvas,menu,account,loading,blocked,loadError,title:(await f.title()).slice(0,90),text:account?undefined:(await f.locator("body").innerText()).replace(/\s+/g," ").slice(0,1300)};
    }
    const siteStill=()=>{const u=new URL(f.url());return u.origin===site.origin&&u.pathname===site.pathname&&u.search===site.search};
    row.before=await state(); if(row.before.blocked){await pause(4200);row.settled=await state();if(row.settled.blocked)return;}
    const shot=async(label)=>{
      if(!siteStill()||(await state()).blocked)return; const frame=await p.screenshot({type:"jpeg",quality:42,timeout:12000}).catch(()=>null); if(!frame)return;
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
    const act=el=>touch?el.tap({timeout:10000}):el.click({timeout:10000});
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
    if(i===1){
       row.start=await interact(f.locator('#cover-explore'));
       await pause(2100);if(!await okay())return;
       row.active=await state();row.controls=await list();await shot("entered");
       if(!row.start)return;
       if(await choose(/^Harrison Boulevard\b/i))row.place="Harrison";
       else if(await choose(/^(Kansas City|Kauffman Stadium|Harrison|Ewing.s home|Farmhouse|Kauffman Center|The farm|19[12]\d .{0,20}(?:Missouri|Kansas))/i))row.place="Landmark";
       await pause(4600);
       for(let j=0;j<10;j++){const s=await state();if(s.blocked)return;if(s.canvas&&!s.loading&&!s.text.includes("Opening the view"))break;await pause(1100)}
       row.idle=await state();row.views=await list();await shot("idle");if(!await okay())return;
       row.input=await look()?"drag":null;
       await pause(1400);row.after=await state();await shot("after");if(!await okay())return;
       if(touch)row.secondary=await choose(/^(?:All views|Show all views|Views|All places|Free walk|Walk freely)\b/i);
       else {const el=await f.frameElement();await el.focus();await el.dispose();row.secondary="V";await p.keyboard.press("v")}
       await pause(1600);row.more=await state();row.picks=await list();await shot("views");
       if(!await okay())return;
       if(await choose(/^(Kauffman Stadium|Harrison Boulevard|Kauffman Center|The farm|The ballpark|The barn|The front door)\b/i)){
          await pause(3200);row.changed=await state();await shot("new");
       }
       return;
    }

    if(i===0){
      const start=f.getByText(/^Free drive$/i).first();
      for(let j=0;j<25;j++){
        if(!await okay())return;
        const status=await state();
        if(!status.loading&&(!status.text.includes("Loading Kitwe")||await start.isVisible()))break;
        await pause(1550);
      }
      row.mode=await state();row.options=await list();
      await shot("ready");
      row.start=await choose(/^Free drive\b/i);
      await pause(3200);if(!await okay())return;
      row.active=await state();row.controls=await list();await shot("entered");
      if(!row.active.canvas)return;
      if(touch){
         const go=f.getByText("↑",{exact:true}).first();
         if(await safe(go)){
           const b=await go.boundingBox();
           if(b){row.input="up";await holdTouch(b.x+b.width/2,b.y+b.height/2,5000)}
         }
      }else{
         const el=await f.frameElement();await el.focus();await el.dispose();row.input="W";await holdKey("w",5600)
      }
      await pause(250);row.after=await state();await shot("after");
      if(!await okay())return;
      row.camera=await choose(/^Camera$/i);await pause(1000);row.next=await state();await shot("camera");
    }
  }catch(e){row.failed=e.name;row.note=String(e.message).split("\n")[0].slice(0,105)}
  finally{clearTimeout(timer);await browser?.close().catch(()=>{});console.log("RESULT "+JSON.stringify(row).replace(/::/g,"--"))}
}
(async()=>{
  const rules=(await Promise.all(["cdn.jsdelivr.net","unpkg.com","esm.sh","fonts.gstatic.com","fonts.googleapis.com","cdnjs.cloudflare.com","threejs.org"].map(hostRule))).filter(Boolean);
  for (const i of [1,0])await visit(i,rules);
})();
