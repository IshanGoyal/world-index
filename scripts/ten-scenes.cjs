"use strict";
const {startChrome,cdns,inspect,allowed,resolveHost,urlFor}=require("./capture.cjs");
const games=require("../src/hosted-list.js");
const group=Number(process.argv[2]);
const batches=[["ec06ea8e9719"],["437cab632505"]];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function convert(jpeg){
  const img=new Image();img.src="data:image/jpeg;base64,"+jpeg;await img.decode();
  const c=document.createElement('canvas');c.width=480;c.height=270;
  c.getContext('2d').drawImage(img,0,0,480,270);
  return c.toDataURL("image/webp",.86).split(",")[1];
}
async function scan(id,rules,blank){
 const game=games.find(g=>g.id===id);
 const direct={"62bf2fd44375":group===1?"https://acoh64.github.io/Boston-Drive/?season=fall&time=15.4#enter=brattle/yard":"https://acoh64.github.io/Boston-Drive/?time=16.6&season=fall#-347,493,-1.22","a823bd2c501a":"https://maxmbay.github.io/la2point5/play.html","c81cd424aab1":"https://akwa.jiordiviera.me/jouer/?quality=light"};
 const site=urlFor(direct[id]||game.hostedUrl),dest=await resolveHost(site.hostname);
 if(!dest||cdns.includes(site.hostname))return;
 const browser=await startChrome([dest,...rules]);let stage="setup";
 const timer=setTimeout(()=>browser.close().catch(()=>{}),173000);
 const text=id==="35b3b6dcfb42",maze=id==="71b55df338bc",bounce=id==="899763c321b2",akwa=id==="c81cd424aab1",city=id==="e1430a32a099",sky=id==="ec06ea8e9719";
 try{
 const width=id==="437cab632505"?1280:id==="62bf2fd44375"?752:maze?640:bounce?992:city||id==="757edc90a387"?544:id==="a823bd2c501a"?960:text?992:768;
 const ctx=await browser.newContext({viewport:{width,height:width*9/16},serviceWorkers:"block",acceptDownloads:false,permissions:[],locale:"en-US"});
 await ctx.routeWebSocket("**/*",s=>s.close());let reqs=0,bytes=0;
 await ctx.route("**/*",route=>{
   if(++reqs>600||bytes>120000000||!allowed(route.request(),site))return route.abort();
   return route.continue();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(12500);
 p.on("popup",s=>s.close().catch(()=>{}));
 p.on("response",r=>bytes+=Number(r.headers()["content-length"])||0);

 if(id==="0edb36d819f1"){
   // Match the production host policy. No account or form interaction, anonymous solo Play only.
   await p.evaluate(url=>{
     const frame=document.createElement("iframe");document.body.style.margin="0";
     frame.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
     frame.setAttribute("credentialless","");frame.referrerPolicy="no-referrer";
     frame.style.cssText="border:0;width:100vw;height:100vh;display:block";frame.src=url;document.body.appendChild(frame);
   },site.href);
   for(let i=0;i<25&&!p.frame({url:site.href});i++)await wait(1000);
   const f=p.frame({url:site.href});if(!f)return console.log("FAIL frame",id);
   const same=()=>new URL(f.url()).origin===site.origin;
   await wait(8000);
   const intro=await f.evaluate(inspect);if(!same()||intro.loadError||intro.blocked&&!intro.account)return;
   const guard=await f.evaluate(()=>{
      const fields=Array.from(document.querySelectorAll('input,textarea')).filter(el=>el.getBoundingClientRect().width&&el.getBoundingClientRect().height);
      const body=document.body.innerText;
      const onlyDisplayName=fields.filter(el=>el.type==="text").length<=1&&fields.every(el=>el.type!=="text"||/name|nick|player|Bruin|guest|display/i.test([body,el.placeholder,el.id,el.getAttribute('aria-label')].join(" ")));
      const hardAccount=/\b(?:sign.?in|log.?in|password|email|create an account|wallet|sign.?up|captcha|security checkpoint|human verification|access denied|forbidden|username|register|verification code|authenticate|account)\b/i.test(body);
      const form=fields.some(el=>el.form||el.closest("form")||el.required||el.getAttribute("aria-required")==="true");
      const privateInput=fields.some(el=>!["text","range","checkbox","color"].includes(el.type)||el.autocomplete&&el.autocomplete!=="off");
      return {hardAccount,form,privateInput,onlyDisplayName,count:fields.length};
   });
   if(guard.hardAccount||guard.form||guard.privateInput||!guard.onlyDisplayName)return console.log("BLOCKED",id,JSON.stringify(guard));
   const play=f.getByRole("button",{name:/^Play$/i}).first();
   if(!await play.isVisible()||!same()||await play.evaluate(el=>!!el.closest("a,form")||!!el.form||el.hasAttribute("form")||!el.closest("button,[role=button]")))return console.log("BLOCKED",id,"button");
   await play.click({timeout:12500});
   await wait(17000);
   for(let k=0;k<3;k++){
     const st=await f.evaluate(inspect);
     if(!same()||st.blocked)return console.log("BLOCKED",id,"post-play");
     if(k>0){await p.keyboard.down("Shift");await p.keyboard.down("w");await wait(1850);await p.keyboard.up("w");await p.keyboard.up("Shift")}
     await wait(3000);
     const data=await p.screenshot({type:"jpeg",quality:93,timeout:22000});
     if(!same()||(await f.evaluate(inspect)).blocked)return;
     const frame=await blank.evaluate(convert,data.toString("base64"));
     if(frame&&/^[a-zA-Z0-9+/=]+$/.test(frame)){
       const tag=(k?"ALT"+k:"TEN")+"-"+id;
       for(let i=0;i<frame.length;i+=6000)console.log(tag,frame.slice(i,i+6000));
     }
   }
   return;
 }
 stage="navigate";
 const doc=await p.goto(site.href,{waitUntil:"domcontentloaded",timeout:30000});
 if(!doc.ok()||new URL(p.url()).origin!==site.origin){console.log("FAILHTTP",id,doc.status());return;}
 let debug=[];
 const safe=async()=>{
   if(new URL(p.url()).origin!==site.origin)return false;
   const st=await p.evaluate(inspect);
   if(st.blocked)console.log("BLOCKED",id,st.loadError?"load":st.account?"account":"other");
   return !st.blocked;
 };
 async function click(button){
  if(!await button.isVisible()||!await safe()||await button.evaluate(el=>!!el.closest("a,form")||!!el.form||el.hasAttribute("form")))return false;
  return await button.click({timeout:14800}).then(()=>true).catch(()=>false);
 }
 const choose=async re=>click(p.getByRole("button",{name:re}).first());
 async function hold(k,ms){await p.keyboard.down(k);await wait(ms);await p.keyboard.up(k)}
 async function shot(index){
   stage="capture"+index;
   if(!await safe())return;
   const data=await p.screenshot({type:"jpeg",quality:97,timeout:26000,...text?{clip:index===0?{x:16,y:0,width:480,height:270}:index===1?{x:16,y:0,width:560,height:315}:{x:0,y:0,width:992,height:558}}:{}});
   if(!await safe())return;
   const frame=await blank.evaluate(convert,data.toString("base64"));
   if(frame&&/^[a-zA-Z0-9+/=]+$/.test(frame)){
     const tag=(index?"ALT"+index:"TEN")+"-"+id;
     for(let i=0;i<frame.length;i+=6000)console.log(tag,frame.slice(i,i+6000));
   }
 }
 

 if(sky){
    await wait(10800);
    if(!await safe())return;
    const sameFrame=f=>f===p.mainFrame()||f.url()==="about:srcdoc"||f.url()==="about:blank"||new URL(f.url()).origin===site.origin;
    const tryButton=async label=>{
      for(const f of p.frames()){
        if(!sameFrame(f)||(await f.evaluate(inspect)).blocked)return false;
        const buttons=f.getByText(label);
        for(let i=0;i<Math.min(4,await buttons.count());i++){
          const b=buttons.nth(i);
          if(!await b.isVisible()||!await b.evaluate(e=>e.innerText.length<36))continue;
          if(await click(b))return true;
        }
      }
      return false;
    };
    let tookOff=await tryButton(/free\s*flight/i);
    if(!tookOff&&await safe()){
      const x=width*.9,y=width*9/16*.80;
      const ok=await p.evaluate(([x,y])=>{
        const el=document.elementFromPoint(x,y);
        return el&&!el.closest("form,a")&&!el.form&&(el instanceof HTMLCanvasElement||/^free\s*flight$/i.test(el.innerText.trim()));
      },[x,y]);
      if(ok){await p.mouse.click(x,y);tookOff=true}
    }
    console.log("LAUNCH",id,tookOff,p.frames().length);
    await wait(16000);await shot(0);
    if(!tookOff||!await safe())return;
    await p.keyboard.press("v");await wait(7000);await shot(1);
    await tryButton(/^soar$/i);await wait(4500);await shot(2);
    if(!await safe())return;
    await p.keyboard.press("v");await wait(4500);await shot(3);return;
 }
 if(id==="62bf2fd44375"){
    await wait(30000);if(!await safe())return;await shot(0);
    await wait(15000);if(!await safe())return;
    await hold("w",1700);await wait(800);await shot(1);
    if(!await safe())return;
    await hold("ArrowLeft",750);await hold("w",1300);await wait(1300);await shot(2);
    return;
 }
 await wait(5500);stage="launch";
 if(!await safe())return;
 if(text){
   await click(p.getByText(/^disable audio$/i).first());await wait(1000);if(!await click(p.locator("#lightButton.button").first()))return;
   await wait(2600);await click(p.getByText(/^disable audio$/i).first());await wait(1400);
   await click(p.locator(".lightsOff.menuBtn").first());await wait(14600);
   await click(p.locator("#lightButton.button").first());await wait(13000);await shot(0);await shot(1);
   await click(p.locator("#lightButton.button").first());await wait(11000);await shot(2);return;
 }
 if(bounce){
   if(!await click(p.locator("canvas:visible").first()))return;
   await wait(2400);await hold("d",3360);await wait(620);await shot(0);
   await hold("s",1210);await wait(4100);await shot(1);await hold("w",800);await shot(2);
   await hold("d",700);await click(p.locator("canvas:visible").first());await wait(200);await shot(3);return;
 }
 if(maze){
   const byFrames=async (key,n)=>{
      await p.keyboard.down(key);await p.evaluate(n=>new Promise(done=>{const f=()=>--n>0?requestAnimationFrame(f):done();requestAnimationFrame(f)}),n);await p.keyboard.up(key);
      await wait(540);
   };
   await wait(3900);
   await byFrames("ArrowLeft",42);await shot(0);
   await byFrames("ArrowLeft",3);await shot(1);
   await byFrames("ArrowUp",34);await shot(2);
   await byFrames("ArrowLeft",43);await shot(3);
   await byFrames("ArrowUp",22);await shot(4);
   return;
 }
 let launched=!!direct[id];if(city)await wait(28000);
 const start=sky?/^Free flight$/i:city?/^Explore on foot$/i:id==="437cab632505"?/^\[?\s*Explore\s*\]?\s*Solo$/i:/^(Play|Jouer)$/i;
 if(city||akwa)await choose(/^EN$/i);
 for(let i=0;i<12&&!launched;i++){
   if(!await safe())return;
   if(akwa)await choose(/^(Light|Léger|Légère)(\s|$)/i);
   if((id==="757edc90a387"&&await click(p.getByText(/^Play$/i).first()))||(sky&&await click(p.getByText(/^Free Flight$/i).first()))||(id==='437cab632505'&&await click(p.getByText(/^\[?\s*Explore\s*\]?$/i).first()))||await choose(start)){launched=true;break}
   await wait(2500);
 }
 console.log("LAUNCH",id,launched);
 await wait(launched?12500:2500);
 await shot(0);
 if(launched&&await safe()){
   if(id==="a823bd2c501a")await choose(/^Continue$/i);
   if(city){await p.keyboard.press("2");await wait(1500);await p.keyboard.press("3");}
   if(sky){await p.keyboard.press("v");await wait(1200);await click(p.getByText(/^Soar$/i).first());}
   else {
    if(id==="437cab632505")await p.keyboard.press("b");
    if(id==="0edb36d819f1"||id==="757edc90a387"||akwa)await p.keyboard.down("Shift");
    await hold("w",2500);
    if(id==="0edb36d819f1"||id==="757edc90a387"||akwa)await p.keyboard.up("Shift");
   }
   await wait(4500);await shot(1);
   if(id==="a823bd2c501a")await hold("ArrowLeft",550);
   
   if(akwa||sky||id==="437cab632505")await p.keyboard.press("v");
   if(id==="757edc90a387")await click(p.getByText(/^Walk$/i).first());
   await wait(5000);await shot(2);
 }else{await wait(6000);await shot(1)}
 }catch(e){console.log("FAILED",id,stage,e.name==="TimeoutError"?"timeout":"incomplete")}
 finally{clearTimeout(timer);await browser.close().catch(()=>{});}
}
async function main(){
 const rules=await Promise.all(cdns.map(resolveHost)),browser=await startChrome();
 try{
  const blank=await browser.newPage();await blank.route("**/*",r=>r.abort());
  for(const id of batches[group])await scan(id,rules,blank).catch(()=>console.log("cannot start",id));
 }finally{await browser.close()}
}
main().catch(()=>main()).catch(()=>{process.exitCode=1});
