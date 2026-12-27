"use strict";
const {chromium}=require("playwright"),net=require('node:net'),fs=require('node:fs');
const cases=require('./creator-cases.json')[Number(process.env.BATCH)];
const wait=n=>new Promise(r=>setTimeout(r,n));
const root='https://tabtourist.com/__qa__';
const out=(i,label,data)=>console.log('QA|'+i+'|'+label+'|'+Buffer.from(JSON.stringify(data)).toString('base64'));
const short=e=>String(e.message||e).split('\n')[0].slice(0,130);
const limit=async(p,ms)=>{let t;try{return await Promise.race([p,new Promise((_,rej)=>{t=setTimeout(()=>rej(Error("deadline")),ms)})])}finally{clearTimeout(t)}};
async function trial(i,url,seq,width=848,height=510,scale=.43) {
 const started=Date.now(),time=()=>Math.round((Date.now()-started)/100)/10;
 const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-unsafe-webgpu','--enable-features=Vulkan','--use-vulkan=swiftshader','--ignore-gpu-blocklist','--mute-audio','--disable-background-networking','--no-pings']});
 let bytes=0,errors=[],snap=0,blocked=0;
 let timer;
 try{
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:scale,serviceWorkers:'block',permissions:[],acceptDownloads:false});
 await ctx.routeWebSocket('**/*',ws=>ws.close());
 const page=await ctx.newPage();page.setDefaultTimeout(4800);
 const report=e=>{if(errors.length<5)errors.push(short(e))};
 page.on('dialog',d=>d.dismiss());page.on('pageerror',report);
 page.on('requestfinished',async req=>{let s=await req.sizes().catch(()=>null);if(s)bytes+=s.responseBodySize});
 page.on('response',r=>{if(r.request().isNavigationRequest()&&r.url()!==root)out(i,"nav",[time(),r.url().split('?')[0],r.status(),r.headers()['x-frame-options']||"",r.headers()['content-security-policy']?.match(/frame-ancestors [^;]+/)?.[0]||''])});
 await ctx.route("**/*",route=>{
    const r=route.request(),u=new URL(r.url());
    if(r.url()===root&&r.isNavigationRequest()&&r.frame()===page.mainFrame())return route.fulfill({contentType:"text/html",headers:{"Permissions-Policy":"camera=(), microphone=(), geolocation=(), payment=(), usb=()","Referrer-Policy":"no-referrer"},body:'<!doctype html><style>body,iframe{margin:0;border:0;width:100vw;height:100vh;overflow:hidden}</style><body></body>'});
    const h=u.hostname;
    if(!['GET','HEAD','OPTIONS'].includes(r.method())||u.protocol!=='https:'||u.port||u.username||u.password||!h.includes('.')||net.isIP(h)||h.includes('[')||/localhost|\.local$|\.internal$|googletag|analytics|cloudflareinsights|doubleclick|sentry|hotjar|posthog|clarity\.ms|tabtourist\.com|github\.com$|githubusercontent\.com\/.*token|actions\.github|metadata\.google/.test(h)||bytes>320000000||
       (r.isNavigationRequest() && u.href.split('#')[0]!==new URL(url).href.split('#')[0])){
       blocked++;return route.abort();
    }
    return route.continue();
 });
 out(i,'init',[new Date().toISOString(),url,browser.version(),width,height,scale,seq]);
 await page.goto(root);
 await page.evaluate(url=>{
   const box=document.createElement("iframe");
   box.referrerPolicy="no-referrer";
   box.setAttribute("allow","fullscreen 'none'; display-capture 'none'; clipboard-read 'none'; clipboard-write 'none'");
   box.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="' +
    "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline'; frame-src " +
    url + '"><style>body,iframe{display:block;width:100vw;height:100vh;border:0;margin:0}</style><body>';
   box.onload=()=>{
    const d=box.contentDocument,child=d.createElement('iframe');
    child.referrerPolicy="no-referrer";
    child.setAttribute("sandbox","allow-scripts allow-same-origin allow-pointer-lock");
    child.setAttribute("allow","autoplay 'none'; fullscreen 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; usb 'none'");
    child.setAttribute("credentialless","");
    child.src=url;
    d.body.append(child);
   };
   document.body.append(box);
 },url);
 const f=()=>page.frames().find(f=>f.url().startsWith("https:")&&f.url()!==root);
 const keys=seq.split(' ');
 for(const step of keys){
  const [op,a,b,c,d]=step.split(':');
  try{
   if(op==='w')await wait(+a);
   if(op==='f')await page.frameLocator("iframe").locator("iframe").focus({timeout:2400});
   if(op==='k'){for(let k of a.split('+'))await page.keyboard.down(k);await wait(+b||190);for(let k of a.split('+'))await page.keyboard.up(k);await wait(450)}
   if(op==='m')await page.mouse.click(+a,+b,{delay:+c||120});
   if(op==='drag'){await page.mouse.move(+a,+b);await page.mouse.down();await page.mouse.move(+c,+d,{steps:15});await page.mouse.up()}
   if(op==='btn'||op==='txt'){
    const re=new RegExp(a.replaceAll('_',' '),'i');
    let t=op==='btn'?f().getByRole('button',{name:re}):f().getByText(re);
    await t.first().click({timeout:3800});out(i,'click',[step,time()]);
   }
   if(op==='#'||op==='doc'){
    snap++;
    const state=await limit(f().evaluate(()=>({title:document.title.slice(0,90),body:document.body?.innerText.trim().replace(/\s+/g,' ').slice(0,680),
       buttons:[...document.querySelectorAll('button,[role=button]')].filter(e=>e.getClientRects().length).slice(0,14).map(e=>{const r=e.getBoundingClientRect();return [(e.innerText||e.ariaLabel||'').slice(0,32),Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)]}),
       canvas:Array.from(document.querySelectorAll('canvas')).slice(0,4).map(e=>[e.width,e.height]),focus:document.hasFocus()})),4800).catch(e=>({error:short(e)}));
    out(i,"s"+snap,{time:time(),...state});
    if(op==='#'){const b=await page.screenshot({type:'jpeg',quality:47,timeout:6200});console.log('IMG|'+i+'|'+snap+'|'+b.toString('base64'))}
   }
  }catch(e){report(step+' '+short(e))}
 }
 }finally{out(i,"end",{time:time(),errors,bytes,blocked});await limit(browser.close(),4000).catch(()=>{});}
}
(async()=>{for(const row of cases){try{await limit(trial(...row),102000)}catch(e){out(row[0],"error",short(e))}}process.exit(0)})();
