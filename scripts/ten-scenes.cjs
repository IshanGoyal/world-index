"use strict";
// Only still review frames from the public Skywing clip linked on the creator's Astra Games entry.
const {startChrome,inspect,allowed,resolveHost,urlFor}=require("./capture.cjs");
const listing=urlFor("https://astra-games.ycombinator.com/g/skywing-iy");
const clip=urlFor("https://astra-games.ycombinator.com/g/skywing-iy/clip.mp4");
async function main(){
 const dest=await resolveHost(listing.hostname);
 if(!dest)return;
 const chrome=await startChrome([dest]);const timer=setTimeout(()=>chrome.close().catch(()=>{}),65000);
 try{
  const ctx=await chrome.newContext({serviceWorkers:"block",acceptDownloads:false,permissions:[]});
  await ctx.routeWebSocket("**/*",s=>s.close());
  await ctx.route("**/*",r=>{
    const req=r.request();
    if(!allowed(req,listing))return r.abort();
    if(req.isNavigationRequest()&&req.url()===listing.href)return r.fulfill({status:200,contentType:"text/html",body:"<!doctype html><title>Still review</title>"});
    if(req.url()!==clip.href||req.resourceType()!=="fetch")return r.abort();
    return r.continue();
  });
  const page=await ctx.newPage();await page.goto(listing.href);
  const shots=await page.evaluate(async href=>{
    const response=await fetch(href,{redirect:"error",credentials:"omit",referrerPolicy:"no-referrer"});
    if(!response.ok||response.headers.get("content-type")?.split(";")[0]!=="video/mp4"||Number(response.headers.get("content-length"))>70000000)return [];
    const reader=response.body.getReader(),chunks=[];let n=0;
    for(;;){const {value,done}=await reader.read();if(done)break;
      n+=value.length;if(n>70000000){await reader.cancel();return []}chunks.push(value)}
    const video=document.createElement("video");
    video.muted=video.defaultMuted=true;
    video.preload="metadata";
    const once=k=>new Promise((ok,fail)=>{video.addEventListener(k,ok,{once:true});video.onerror=fail});
    const ready=once("loadedmetadata");
    video.src=URL.createObjectURL(new Blob(chunks,{type:"video/mp4"}));
    await ready;
    if(!Number.isFinite(video.duration)||video.videoWidth<480||video.videoHeight<270)return [];
    const c=document.createElement("canvas");c.width=480;c.height=270;
    const res=[],w=video.videoWidth,h=video.videoHeight,scale=Math.max(480/w,270/h);
    for(const t of [.19,.36,.57,.81]){
      const done=once("seeked");video.currentTime=video.duration*t;await done;
      c.getContext("2d").drawImage(video,(480-w*scale)/2,(270-h*scale)/2,w*scale,h*scale);
      res.push(c.toDataURL("image/webp",.9).split(",")[1]);
    }
    URL.revokeObjectURL(video.src);
    return res;
  },clip.href);
  if(!shots.length)console.log("FAIL no stills");
  shots.forEach((s,k)=>{if(s.length>200000||!/^[A-Za-z0-9+/=]+$/.test(s))return;
    const tag=(k?"ALT"+k:"TEN")+"-ec06ea8e9719";
    for(let i=0;i<s.length;i+=6000)console.log(tag,s.slice(i,i+6000))
  });
 }finally{clearTimeout(timer);await chrome.close().catch(()=>{})}
}
main().catch(()=>console.log("FAIL no public clip"));