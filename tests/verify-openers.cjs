"use strict";
// Direct-link control checks only. Never include these in random arrival timing.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const origin="https://tabtourist.com";
const urls=[
  "https://hexapipes.vercel.app/hexagonal/5",
  "https://ganlvtech.github.io/phaser-catch-the-cat/",
  "https://susam.net/invaders.html",
  "https://spacecraft.vercel.app/",
  "https://tether-game.web.app/",
];
const games=new Map(urls.map(url=>[createHash("sha256").update(url).digest("hex").slice(0,12),url]));
games.set("35b3b6dcfb42","https://adarkroom.doublespeakgames.com/");
const approved=new Set(games.values());
const sites=new Set([origin,...urls.map(url=>new URL(url).origin),"https://adarkroom.doublespeakgames.com",
  "https://fonts.googleapis.com","https://fonts.gstatic.com","https://cdn.jsdelivr.net","https://cdnjs.cloudflare.com"]);
const device=process.argv[2],n=Number(process.argv[3]||15),touch=device==="touch";
assert(["desktop","touch"].includes(device)&&Number.isSafeInteger(n)&&n>0&&n<=100);

async function check(page, frame, id) {
  const act=target=>touch?target.tap():target.click();
  const session=()=>page.context().newCDPSession(page);
  if(id==="35b3b6dcfb42"){
    const light=frame.locator("#lightButton.button");
    const result=frame.getByText(/stoke fire/i).first();
    assert(!await result.isVisible());
    await act(light);
    await result.waitFor();
    return "light fire to stoke fire";
  }
  if(id==="4839bf7f1714"){
    const tile=frame.locator("g.tile").nth(1),pipe=tile.locator("g.pipe");
    const before=await pipe.evaluate(n=>n.style.transform);
    await act(tile);
    await frame.waitForFunction(old=>{
      const node=document.querySelectorAll("g.tile")[1]?.querySelector("g.pipe");
      return node?.style.transform && node.style.transform!==old;
    },before);
    return [before,await pipe.evaluate(n=>n.style.transform)];
  }
  if(id==="56f98d549a44"){
    await frame.waitForFunction(()=>window.game?.scene?.scenes?.find(s=>s.blocks&&s.cat)?.blocks?.[4]?.[4]);
    const cell=await frame.evaluate(()=>{
      const s=window.game.scene.scenes.find(s=>s.blocks&&s.cat);
      const t=s.blocks.slice(3,7).flat().find(t=>t.j>=3&&t.j<7&&!t.isWall&&(t.i!==s.cat.i||t.j!==s.cat.j));
      const canvas=document.querySelector("canvas");
      return {i:t.i,j:t.j,x:t.x/canvas.width,y:t.y/canvas.height,walls:s.blocks.flat().filter(t=>t.isWall).length};
    });
    const rect=await frame.locator("canvas").boundingBox();
    const x=rect.x+cell.x*rect.width,y=rect.y+cell.y*rect.height;
    if(touch)await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await frame.waitForFunction(({i,j})=>window.game.scene.scenes.find(s=>s.blocks&&s.cat).blocks[i][j].isWall,cell);
    const after=await frame.evaluate(()=>window.game.scene.scenes.find(s=>s.blocks&&s.cat).blocks.flat().filter(t=>t.isWall).length);
    assert.equal(after,cell.walls+1);
    return [cell.walls,after];
  }
  if(id==="bb0a32917f2d"){
    await act(frame.locator("#pause"));
    const before=await frame.evaluate(()=>player.x);
    if(touch){
      const b=await frame.locator("#right").boundingBox(),s=await session();
      await s.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}]});
      try{await frame.waitForFunction(x=>state==="playing"&&player.x>x,before);}
      finally{await s.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
    }else{
      await page.keyboard.down("ArrowRight");
      try{await frame.waitForFunction(x=>state==="playing"&&player.x>x,before);}
      finally{await page.keyboard.up("ArrowRight");}
    }
    return [before,await frame.evaluate(()=>player.x)];
  }
  if(id==="6ebae4e10e97"){
    const counter=frame.locator(".bullets-counter .icon").first();
    await frame.locator(".player").waitFor();
    const before=await counter.innerText(),rect=await frame.locator("canvas").boundingBox();
    const x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    const fire=()=>touch?page.touchscreen.tap(x,y):page.mouse.click(x,y);
    await fire();
    await page.waitForTimeout(105);
    await fire();
    await frame.waitForFunction(x=>+document.querySelector(".bullets-counter .icon").textContent<+x,before);
    return [before,await counter.innerText()];
  }
  if(id==="efd8d69221a1"){
    await frame.waitForFunction(()=>window.game?.tether?.position?.x);
    const box=await frame.locator("#game").boundingBox();
    const read=()=>frame.evaluate(()=>({started:game.started,x:game.tether.position.x,y:game.tether.position.y}));
    const before=await read();
    assert.equal(before.started,false);
    const a={x:Math.round(box.x+before.x),y:Math.round(box.y+before.y)};
    const s=await session(),drag=(type,touchPoints)=>s.send("Input.dispatchTouchEvent",{type,touchPoints});
    if(touch)await drag("touchStart",[a]);
    else {await page.mouse.move(a.x,a.y);await page.mouse.down();}
    try {
      await page.waitForTimeout(70);
      if(touch)for(let i=1;i<=5;i++)await drag("touchMove",[{x:a.x-i*11,y:a.y-i*16}]);
      else await page.mouse.move(a.x-55,a.y-80,{steps:6});
      await frame.waitForFunction(({x,y})=>game.started&&!game.tether.locked&&game.tether.position.x<x-30&&game.tether.position.y<y-40,before);
      return [before,await read()];
    } finally {
      if(touch)await drag("touchEnd",[]);
      else await page.mouse.up();
    }
  }
  throw Error("No action probe for this world");
}

async function visit(sample){
  const browser=await chromium.launch({channel:"chrome",headless:true,chromiumSandbox:true,env:{PATH:process.env.PATH,HOME:process.env.HOME},
    args:["--mute-audio","--disable-background-networking"]});
  const row={sample,device,ms:null};
  const timeout=setTimeout(()=>browser.close().catch(()=>{}),12000);
  try{
    const context=await browser.newContext({isMobile:touch,hasTouch:touch,viewport:touch?{width:390,height:844}:{width:960,height:600},
      serviceWorkers:"block",acceptDownloads:false});
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    await context.routeWebSocket("**/*",ws=>ws.close());
    await context.route("**/*",route=>{
      const req=route.request(),url=new URL(req.url());
      if(req.method()!=="GET"||!sites.has(url.origin)||req.redirectedFrom()||url.pathname.startsWith("/_vercel/")||
         (req.isNavigationRequest()&&url.href!==origin+"/"&&!approved.has(url.href)))return route.abort();
      return route.continue();
    });
    const finished=[];
    page.on("requestfinished",req=>finished.push(req));
    const start=performance.now();
    const expected=[...games.keys()][sample-1];
    const response=await page.goto(origin+"/#world="+expected,{waitUntil:"domcontentloaded"});
    assert.equal(response.status(),200);
    row.documentMs=Math.ceil(performance.now()-start);
    row.id=await page.locator("#player[data-world]").getAttribute("data-world");
    assert.equal(row.id,expected);
    const url=games.get(row.id);
    if(!url)throw Error("Unsupported or unexpected opener");
    const match=f=>f.url()===url&&f.parentFrame()?.parentFrame()===page.mainFrame();
    const game=page.frames().find(match)||await page.waitForEvent("framenavigated",{predicate:match});
    await game.waitForLoadState("domcontentloaded");
    row.gameDocumentMs=Math.ceil(performance.now()-start);
    row.change=await check(page,game,row.id);
    await game.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    const elapsed=performance.now()-start;
    assert.equal(game.url(),url);
    assert.equal(await page.locator("#player").getAttribute("data-world"),row.id);
    assert.equal(context.pages().length,1);
    row.ms=Math.ceil(elapsed);
    const net={id:row.id,device,shellKB:0,gameKB:0,shellCount:0,gameCount:0};
    for (const req of finished) {
      const u=new URL(req.url()), key=u.origin===origin ? "shell":"game";
      const s=await req.sizes().catch(()=>null);
      if(s)net[key+"KB"]+=s.responseBodySize/1024;
      net[key+"Count"]++;
      if(req.isNavigationRequest() && (u.origin===origin || u.href===url)){
        const t=req.timing();
        net[key+"Connect"]=Math.round(t.connectEnd-t.connectStart);
        net[key+"FirstByte"]=Math.round(t.responseStart);
        net[key+"Response"]=Math.round(t.responseEnd);
      }
    }
    for (const key of ["gameKB","shellKB"])net[key]=Math.round(net[key]);
    console.log("PROFILE "+JSON.stringify(net));
  }catch(error){row.failure=String(error.message).split("\n")[0].slice(0,100);}
  finally{clearTimeout(timeout);await browser.close();}
  return row;
}

(async()=>{
  const rows=[];
  for(let i=0;i<n;i++){
    const row=await visit(i+1);
    console.log(JSON.stringify(row));
    rows.push(row);
  }
  // Missing confirmations are right-censored. Never drop them to lower p50.
  const times=rows.map(row=>row.ms??Infinity).sort((a,b)=>a-b);
  const median=(times[Math.floor((n-1)/2)]+times[Math.floor(n/2)])/2;
  console.log(JSON.stringify({device,n,confirmed:times.filter(Number.isFinite).length,under1s:times.filter(t=>t<1000).length,
    medianMs:Number.isFinite(median)?median:null,p90Ms:times[Math.ceil(n*.9)-1]??null}));
  console.log(JSON.stringify({device,under200ms:times.filter(t=>t<=200).length,all:n}));
  if(rows.some(row=>row.failure))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
