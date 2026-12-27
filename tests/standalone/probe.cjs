"use strict";
const {readFileSync,writeFileSync,mkdirSync}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {sha256,id}=require("./potku.json");
async function test(browser,file,device,dir) {
  const touch=device==="touch", width=touch?390:960, height=touch?844:600;
  const context=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,deviceScaleFactor:1});
  const page=await context.newPage();
  const t=Date.now();
  const report={id,device,sha256,errors:[],requests:[],result:"inconclusive"};
  try {
    const bytes=readFileSync(file); assert.equal(createHash("sha256").update(bytes).digest("hex"),sha256);
    mkdirSync(dir,{recursive:true});
    await context.route("**/*",route=>{report.requests.push(route.request().url);return route.abort();});
    page.on("pageerror",err=>report.errors.push(String(err)));
    await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>*{margin:0;border:0}iframe{display:block;width:100vw;height:100vh}</style><iframe sandbox="allow-scripts"></iframe>');
    await page.locator("iframe").evaluate((el,html)=>{el.srcdoc=html;},bytes.toString("utf8"));
    const frame=page.frames().find(f=>f.parentFrame());
    const start=frame.locator("#go:enabled");
    await start.waitFor({timeout:60000});
    await (touch ? start.tap() : start.click());
    await frame.waitForSelector('body[data-mode="play"]');
    const state=()=>frame.evaluate(()=>{const {x,z,a,steer,kick}=window.kicksled.sim.sled;return {x,z,a,steer,kick,mode:window.kicksled.mode};});
    const shot=label=>page.screenshot({path:join(dir,device+"-"+label+".png"),timeout:15000});
    await shot("before"); report.before=await state();
    const session=touch?await context.newCDPSession(page):null;
    const drag=(type,x)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x,y:425,id:1}]:[]});
    if(touch){await drag("touchStart",130);await drag("touchMove",175);await drag("touchMove",240);}
    else {await page.keyboard.down("KeyW");await page.keyboard.down("KeyD");}
    await frame.waitForFunction(({x,z})=>{
      const s=window.kicksled.sim.sled;
      return s.steer>0.3 && s.kick===1 && Math.hypot(s.x-x,s.z-z)>0.4;
    },report.before,{timeout:25000});
    report.after=await state(); await shot("after");
    if(touch)await drag("touchEnd");else{await page.keyboard.up("KeyW");await page.keyboard.up("KeyD");}
    assert.equal(report.after.mode,"play"); assert.equal(report.requests.length,0); assert.equal(report.errors.length,0);
    report.ms=Date.now()-t;
    report.colors=await colors(page,20000);
    assert.ok(report.colors>4);
    if(!touch)await cover(page,id);
    report.result="movement-confirmed";
  } catch(error) {
    report.error=String(error).slice(0,650);
    await page.screenshot({path:join(dir,device+"-failed.png"),timeout:5000}).catch(()=>{});
  } finally {await context.close();}
  writeFileSync(join(dir,device+".json"),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  return report;
}
module.exports={test};
if(require.main===module)(async()=>{
  const [file="potku.html",dir="evidence",profile]=process.argv.slice(2);
  const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:["--enable-unsafe-swiftshader","--use-angle=swiftshader","--disable-background-networking"]});
  try{for(const device of profile?[profile]:["desktop","touch"])if((await test(browser,file,device,dir)).result!=="movement-confirmed")process.exitCode=1;}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

async function colors(page,timeout=7000) {
  // Sample the composited screen, not just canvas dimensions. Never persist
  // images or raw creator text in the report. A nonblank view can be a menu.
  const {width,height}=page.viewportSize();
  const shot=await page.screenshot({type:"png",timeout,clip:{
    x:Math.floor(width*.25),y:Math.floor(height*.3),width:Math.floor(width*.5),height:Math.floor(height*.4)
  }});
  return page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=48;c.height=32;ctx.drawImage(image,0,0,48,32);image.close();
    const p=ctx.getImageData(0,0,48,32).data, values=new Set();
    for(let i=0;i<p.length;i+=4)values.add((p[i]>>3)*1024+(p[i+1]>>3)*32+(p[i+2]>>3));
    return values.size;
  },shot.toString("base64"));
}


async function cover(page,id){
  const img=await page.screenshot({type:"jpeg",quality:85,timeout:13000});
  const raw=await page.evaluate(async encoded=>{
    const image=await createImageBitmap(new Blob([Uint8Array.from(atob(encoded),ch=>ch.charCodeAt())]));
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    c.width=480;c.height=270;
    const k=Math.max(480/image.width,270/image.height),w=image.width*k,h=image.height*k;
    ctx.drawImage(image,(480-w)/2,(270-h)/2,w,h);image.close();
    return c.toDataURL("image/webp",.68).split(",")[1];
  },img.toString("base64"));
  const chunks=raw.match(/.{1,7200}/g);
  chunks.forEach((s,i)=>console.log("TT_ART",id,i,chunks.length,s));
}
