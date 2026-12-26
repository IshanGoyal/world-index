"use strict";

// Review public landing views which lack a confirmed in-game cover.
// Do not embed these pages in Tab Tourist or promote the output automatically.
const {chromium} = require("playwright");
const {readFileSync}=require("node:fs");
const {runInNewContext}=require("node:vm");
const worlds=runInNewContext(readFileSync("data/catalog.js","utf8")+";catalog.worlds");
const targets = [
  ["030e8a7e2812","https://majilesh.github.io/last-human-driver/","#start-btn"],
  ["63c4c1227933","https://sweepsf.nicolas.dev/","button:has-text('Start Sweep')"],
  ["55d410e92aac","https://sf.thijs.gg/",""],
];
(async()=>{
  const browser = await chromium.launch({args:["--use-angle=swiftshader","--mute-audio"]});
  try {
    for(const [id,url,start] of targets) {
      if(!worlds.some(w=>w.id===id && w.url===url)) throw Error("Stale catalog link");
      const ctx=await browser.newContext({
        viewport:{width:860,height:490},serviceWorkers:"block",acceptDownloads:false,permissions:[]
      });
      try {
        const page=await ctx.newPage();
        page.setDefaultTimeout(35000);
        await ctx.route("**/*", route=>{
          const req=route.request(), target=new URL(req.url());
          if(req.method()!=="GET" || target.protocol!=="https:" ||
             target.origin!==new URL(url).origin && (req.isNavigationRequest() ||
             !["https://unpkg.com","https://cdn.jsdelivr.net","https://esm.sh","https://fonts.gstatic.com","https://fonts.googleapis.com"].includes(target.origin)))
            return route.abort();
          return route.continue();
        });
        await ctx.routeWebSocket("**/*", socket=>socket.close());
        const resp=await page.goto(url,{waitUntil:"domcontentloaded"});
        if(!resp.ok())throw Error("Launch unavailable");
        if(start)await page.locator(start).first().click({timeout:15000}).catch(()=>{});
        await page.waitForTimeout(8000);
        const img=await page.screenshot({type:"jpeg",quality:89,path:id+".jpg",timeout:60000});
        console.log("::group::Check public cover "+id);
        if(process.env.GITHUB_ACTIONS){
          const b=img.toString("base64");
          for(let i=0;i<b.length;i+=6000)console.log("proof-"+id+" "+b.slice(i,i+6000));
        }
        console.log("::endgroup::");
      }catch{console.log(id,"No candidate capture");}
      finally{await ctx.close();}
    }
  } finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
