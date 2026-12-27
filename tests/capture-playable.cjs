"use strict";

// Capture only reviewed, pinned in-player builds from the local preview.
// No external catalog URLs are opened. Review the capture before promotion.
const {chromium} = require("playwright");
const {lineup} = require("../src/player.js");
const path = require("node:path");
const fs = require("node:fs");

(async () => {
  const missing = lineup.filter(g => process.argv.includes("--refresh") || !fs.existsSync(path.resolve(__dirname,"../play/art",g.id+".webp")));
  if(!missing.length) return;
  const browser = await chromium.launch({args:["--use-angle=swiftshader"]});
  try {
    for(const g of missing.sort((a,b)=>Number(b.id==="5c0c18eb5431")-Number(a.id==="5c0c18eb5431"))){
      const page = await browser.newPage({viewport:{width:960,height:604},serviceWorkers:"block"});
      try{
        await page.goto("http://127.0.0.1:8023/#world="+g.id);
        await page.waitForFunction(()=>document.getElementById("loading").hidden,null,{timeout:125000});
        const game = page.locator("#screen iframe");
        const box = await game.boundingBox();
        if(!box || box.width < 480 || box.height < 250)throw Error("Expected a playable scene");
        const frame = await (await game.elementHandle()).contentFrame();
        await frame.evaluate(async()=>{for(let i=0;i<18;i++)await new Promise(resolve=>requestAnimationFrame(()=>resolve()))});
        const file = g.id+".jpg";
        const data = await page.screenshot({path:file, clip:box, type:"jpeg",quality:88,timeout:90000});
        if(process.env.GITHUB_ACTIONS){
          console.log("::group::Review "+file+" from "+g.repo+"@"+g.ref);
          const b=data.toString("base64");
          for(let i=0;i<b.length;i+=6000)console.log("proof-"+g.id+" "+b.slice(i,i+6000));
          console.log("::endgroup::");
        }
      } finally { await page.close(); }
    }
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

