"use strict";
const {startChrome,cdns,inspect,allowed,resolveHost,urlFor}=require("./capture.cjs");
const games=require("../src/hosted-list.js");
const group=Number(process.argv[2]);
const batches=[["ec06ea8e9719"]];
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function convert(jpeg){
  const img=new Image();img.src="data:image/jpeg;base64,"+jpeg;await img.decode();
  const c=document.createElement('canvas');c.width=480;c.height=270;
  c.getContext('2d').drawImage(img,0,0,480,270);
  return c.toDataURL("image/webp",.86).split(",")[1];
}
async function scan(id,rules,blank){
 const game=games.find(g=>g.id===id);
 const direct={"ec06ea8e9719":"https://skywing.dbilotti.chatgpt.site/play"};
 const site=urlFor(direct[id]||game.hostedUrl),dest=await resolveHost(site.hostname);
 if(!dest||cdns.includes(site.hostname))return;
 const browser=await startChrome([dest,...rules]);let stage="setup";
 const timer=setTimeout(()=>browser.close().catch(()=>{}),173000);
 const text=id==="35b3b6dcfb42",maze=id==="71b55df338bc",bounce=id==="899763c321b2",akwa=id==="c81cd424aab1",city=id==="e1430a32a099",sky=id==="ec06ea8e9719";
 try{
 const width=id==="62bf2fd44375"?752:maze?640:bounce?992:city||id==="757edc90a387"?544:id==="a823bd2c501a"?960:text?992:768;
 const ctx=await browser.newContext({viewport:{width,height:width*9/16},serviceWorkers:"block",acceptDownloads:false,permissions:[],locale:"en-US"});
 await ctx.routeWebSocket("**/*",s=>s.close());let reqs=0,bytes=0;
 await ctx.route("**/*",route=>{
   if(++reqs>600||bytes>120000000||!allowed(route.request(),site))return route.abort();
   return route.continue();
 });
 const p=await ctx.newPage();p.setDefaultTimeout(12500);
 p.on("popup",s=>s.close().catch(()=>{}));
 p.on("response",r=>bytes+=Number(r.headers()["content-length"])||0);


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
    await wait(21000);if(!await safe())return;await shot(0);
    if(!await safe())return;
    await p.keyboard.press("v");await wait(3200);await p.keyboard.press("q");await wait(4500);await shot(1);
    if(!await safe())return;
    await p.keyboard.press("v");await wait(4300);await p.keyboard.press("h");await wait(2500);await shot(2);
    if(!await safe())return;
    await p.keyboard.press("v");await wait(5400);await shot(3);
    if(!await safe())return;
    await p.keyboard.press("r");await wait(6600);await shot(4);return;
 }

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
