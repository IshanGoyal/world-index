const {chromium}=require("playwright");
const assert=require("node:assert/strict");
async function inspect(browser,mobile){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},isMobile:mobile,hasTouch:mobile,serviceWorkers:"block"});
 await ctx.route("**/*",r=>{
   const u=new URL(r.request().url());
   if(u.origin!=="https://tabtourist.com"||r.request().method()!=="GET"||u.pathname.startsWith("/api/")||u.pathname.includes("insights"))return r.abort();
   return r.continue();
 });
 const page=await ctx.newPage();
 page.setDefaultTimeout(14000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.name));
 await page.goto("https://tabtourist.com/",{waitUntil:"domcontentloaded"});
 await page.locator("#leave").click();
 await page.locator("#directory").waitFor();
 await page.waitForFunction(()=>document.querySelectorAll(".shelf button.withCover").length>=49);
 const stats=await page.evaluate(()=>({
   eligible: Object.keys(DevicePasses[matchMedia("(pointer: coarse)").matches?"touch":"desktop"]).filter(id=>Travel.qualified(id,matchMedia("(pointer: coarse)").matches)).length,
   count:document.querySelectorAll(".shelf button.tile").length,
   pictured:document.querySelectorAll(".shelf button.withCover").length,
   first:[...document.querySelectorAll(".shelf button.withCover")].slice(0,5).map(b=>b.dataset.world),
   width:document.getElementById("scroll").scrollWidth<=document.getElementById("scroll").clientWidth,
   local:typeof Travel.preferences==="function"
 }));
 console.log("LIVE",mobile?"touch":"desktop",JSON.stringify(stats));
 assert(stats.width && stats.local && stats.count>=63);
 assert(!stats.first.includes("d732d04c8f02"));
 await page.locator(".gallery img").evaluateAll(imgs=>Promise.all(imgs.slice(0,10).map(img=>{img.loading="eager";return img.decode()})));
 const d=(await page.screenshot({type:"jpeg",quality:86})).toString("base64");
 for(let i=0;i<d.length;i+=6000)console.log("directory-proof "+d.slice(i,i+6000));
 assert.equal(errors.length,0);
 await ctx.close();
}
(async()=>{const browser=await chromium.launch({channel:"chrome",chromiumSandbox:true});try{await inspect(browser,process.argv[2]==="touch")}finally{await browser.close()}})().catch(e=>{console.log(e.message.slice(0,250));process.exitCode=1});
