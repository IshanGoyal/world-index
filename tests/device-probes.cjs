"use strict";
// Test code only. Bound each action to a reviewed game. Playwright sends
// real taps on touch and never substitutes a mouse or keyboard for them.
// A launch, animation, URL change or image alone is never a control pass.
const budget={timeout:15000};
const starts={
  "9e2b7fa1b098":"#go:enabled",
  "e1430a32a099":/^Explore on foot$/i,
  "d968ef881ffb":/^Start journey$/i,
  "9223373b6de0":/^Start run$/i,
  "c81cd424aab1":/^Play$/i,"78bda92a7b2b":/^(Start|Begin shift|Start shift)$/i,
  "dcbb67c3c4d1":/^Start(?: race)?$/i,"e3a013f0e138":/^Play early with reduced detail$/i,
  "0edb36d819f1":/^Play$/i,"dcd5e1c8caad":"#play","973a4e308ee5":"#goBtn",
  "521b762c406f":/^Play$/i,"437cab632505":/^(?:\[\s*)?Explore(?:\s*\])?\s+Solo$/i,
  "a823bd2c501a":/^Play$/i,"8d4664dc526e":/^Play$/i,
  "27700db72d06":/^Begin preparations$/i,"757edc90a387":/^Play$/i,
  "19db5f93604c":/^Ride$/i,"ad68fceb7beb":/^Start riding$/i,"ec06ea8e9719":/^Free flight$/i,
  "7da681e56ba3":".start","b34a5e54cfd5":"#startScreen","acc26c5ac5f7":/^Start$/i,
  "80da6175ed3d":/^Play$/i,"b76b7276fa0e":/^Start (the )?engine$/i,
  "ea7dbffeecda":"#btnPlay","f4df86ff8d70":/^Salt Caldera$/i,
  "a78044091925":/^(First Crossing|Play)$/i,"554076d38d45":/^(Jogar|Começar|Entrar na lagoa|Pegar a vara)$/i
};
// A command must create a new visible result within the same document.
// Never treat pre-existing control instructions as evidence.
const commands={
  "78bda92a7b2b":[/^Ding$/i,/Puzzled/i],
  "521b762c406f":[/^Map(?: \(M\))?$/i,/NOT VISITED|LANDMARKS|Close map/i,"m"],
  "437cab632505":[/^Bike$/i,/\bWalk\b/i,"b"],
  "757edc90a387":[/^Walk(?: tap to switch)?$/i,/Run\s+tap to switch/i],
  "ec06ea8e9719":[/^Soar$/i,/THERMAL ASSIST/i],
  "8d4664dc526e":[/^Map( M)?$/i,/Close map|Fast travel|Landmarks|University Park.*Zoom/i,"m"],
  "a823bd2c501a":[/^Map( M)?$/i,/Close map|Resume walk|Fast travel/i,"m"],
  "0edb36d819f1":[/^Map( M)?$/i,/Close map|Fast travel|Landmarks/i],
  "47990716abb4":[/^Take a tour$/i,/Stop tour|End tour|Exit tour|Stop the tour/i],
  "35b3b6dcfb42":["#lightButton.button",/stoke fire/i],
  "6766f90ccc89":[/^Heart$/i,/ventricle|atrium|cardiovascular/i],
  "7da681e56ba3":[/^地图$/,/关闭地图|当前位置/],
  "0223f3dbc967":[/^Water$/i,/Water selected/i],
  "b76b7276fa0e":[/^Fly$/i,/BARREL ROLL/i,"Space"],
};

function target(frame,cmd) {
  return typeof cmd==="string"?frame.locator(cmd).first():frame.getByRole("button",{name:cmd}).first();
}
const act=(el,mobile)=>mobile?el.tap(budget):el.click(budget);
const opened=new WeakSet();
async function prepareProbe(frame,game,mobile) {
  const cmd=starts[game.id];
  if(!cmd || opened.has(frame))return;
  const el=target(frame,cmd);
  if(!await el.isVisible())return;
  await act(el,mobile);
  opened.add(frame);
}
async function press(frame,key,until) {
  // Focus the actual frame without clicking links or arbitrary coordinates.
  const host=await frame.frameElement();
  try {await host.focus();} finally {await host.dispose();}
  if(!until)return frame.page().keyboard.press(key,{delay:80});
  return holdFocused(frame,key,until);
}
async function holdFocused(frame,key,until) {
  const kb=frame.page().keyboard;
  await kb.down(key);
  try {return await until();} finally {await kb.up(key);}
}
// Real pointer input at a tile in the game. No JS click, event injection,
// coordinate navigation, or bypass of the element's hit target.
async function swipe(frame,canvas,mobile,from,to) {
  const rect=await canvas.boundingBox(budget);
  if(!rect)return false;
  const point=([x,y])=>({x:Math.round(rect.x+x*rect.width),y:Math.round(rect.y+y*rect.height)});
  const a=point(from),b=point(to),page=frame.page();
  await canvas.click({trial:true,position:{x:from[0]*rect.width,y:from[1]*rect.height},...budget});
  if(mobile) {
    // Playwright's touchscreen exposes only tap. Use the same browser input
    // channel for a real touch sequence on the emulated Chromium screen.
    const session=await page.context().newCDPSession(page);
    const touch=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
    try {
      await touch("touchStart",[a]);
      for(let i=1;i<=6;i++)await touch("touchMove",[{x:a.x+(b.x-a.x)*i/6,y:a.y+(b.y-a.y)*i/6}]);
    } finally {
      try {await touch("touchEnd",[]);} finally {await session.detach();}
    }
  }else{
    await page.mouse.move(a.x,a.y);
    await page.mouse.down();
    try{await page.mouse.move(b.x,b.y,{steps:8});}finally{await page.mouse.up();}
  }
  return true;
}

// The first Black Hole Square puzzle has a 320×416 board, a right arrow
// at cell (2,1), and four moves. Match the game's actual drawn move count.
// No pixel-change heuristic, raw canvas text log or game state mutation.
async function puzzle(frame,mobile) {
  const canvas=frame.locator("canvas").first();
  const observer=await canvas.evaluateHandle(el=>{
    const ctx=el.getContext("2d");
    if(!ctx)throw Error("unexpected puzzle renderer");
    const original=ctx.fillText,own=Object.hasOwn(ctx,"fillText");
    const labels=["Swipe left to start","Swipe left for first puzzle!","The click","4 moves","3 moves"];
    const seen=new Set();
    function draw(value,...rest){
      const result=original.call(this,value,...rest);
      const idx=labels.indexOf(value);
      if(idx>=0) {
        const m=this.getTransform();
        // Ignore incoming labels until their board is on screen.
        if(m.e>=0 && m.e<=this.canvas.width)seen.add(idx);
      }
      return result;
    }
    ctx.fillText=draw;
    return {seen,restore(){
      if(ctx.fillText!==draw)return;
      if(own)ctx.fillText=original;
      else delete ctx.fillText;
    }};
  });
  const awaitDraw=n=>frame.waitForFunction(({state,n})=>state.seen.has(n),{state:observer,n},budget);
  try {
    await awaitDraw(0);
    for(const next of [1,2]){
      // The native intro and transition animations hold the input lock
      // until easing reaches its final pixel. Keep the gesture after it.
      await frame.page().waitForTimeout(1000);
      if(await observer.evaluate((o,i)=>o.seen.has(i),next))return false;
      if(!await swipe(frame,canvas,mobile,[.78,.53],[.22,.53]))return false;
      await awaitDraw(next);
    }
    await awaitDraw(3);
    await frame.page().waitForTimeout(1000);
    const r=await canvas.boundingBox(budget);
    const scale=Math.min(r.width/320,r.height/416);
    const position={x:r.width/2-24*scale,y:r.height/2-74*scale};
    if(await observer.evaluate(o=>o.seen.has(4)))return false;
    if(mobile)await canvas.tap({position,...budget});else await canvas.click({position,...budget});
    await awaitDraw(4);
    return true;
  }finally{
    try{await observer.evaluate(o=>o.restore());}finally{await observer.dispose();}
  }
}
// Read the existing test telemetry of the reviewed Presort build. Do not
// invoke its automation hooks. A genuine sort must credit the actual score.
async function sortOne(frame,mobile){
  const itemHandle=await frame.waitForFunction(()=>{
    const s=window.__state?.();
    if(!s?.running || s.paused || s.dialog || s.pick==null)return;
    const item=s.items.find(i=>i.id===s.pick);
    if(!item)return;
    const bin=s.bins.findIndex(b=>b.cat===item.cat);
    if(bin<0 || bin>4)return;
    const unit=([x,y])=>[x/innerWidth,y/innerHeight];
    return {from:unit(item.screen),to:unit(s.bins[bin].screen),key:bin+1,score:s.score,count:s.firstTry};
  },null,{timeout:5500});
  const state=await itemHandle.jsonValue();
  await itemHandle.dispose();
  if(mobile){
    if(![...state.from,...state.to].every(v=>Number.isFinite(v)&&v>0&&v<1))return false;
    if(!await swipe(frame,frame.locator("html"),true,state.from,state.to))return false;
  }else{
    if(!Number.isInteger(state.key)||state.key<1||state.key>5)return false;
    await press(frame,String(state.key));
  }
  await frame.waitForFunction(({score,count})=>{
    const s=window.__state();
    return s.running && s.score>score && s.firstTry===count+1;
  },state,budget);
  return true;
}

async function hold(frame,key,ms=550) {
  await press(frame,key,()=>frame.page().waitForTimeout(ms));
}
async function speed(frame,key) {
  const kmh=/\b(\d+(?:\.\d+)?)\s*(?:km\/h|kmh|kph|mph)\b/i;
  const text=await frame.locator("body").innerText(budget);
  const initial=Number(text.match(kmh)?.[1]);
  if(initial!==0)return false;
  await press(frame,key,()=>frame.waitForFunction(pattern=>{
    const found=document.body.innerText.match(new RegExp(pattern,"i"));
    return !!found&&Number(found[1])>0;
  },kmh.source,{timeout:5200}));
  return true;
}


// Additional actions follow the recorded sandbox playthroughs. Games
// without an independent result (e.g. camera-only 3D apps) still receive
// input, but must be reviewed visually and cannot auto-qualify.
async function touchHold(frame, el, until, delta=[0,0]) {
  if(!await el.isVisible())await el.waitFor({state:"visible",...budget});
  if(!await el.evaluate(node=>{const r=node.getBoundingClientRect();return node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)) && !node.closest("a,form") && !node.disabled;}))throw Error("Control obscured or disabled");
  const r=await el.boundingBox(budget);
  const p={x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
  const page=frame.page(),session=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  try {
    await send("touchStart",[p]);
    if(delta.some(Boolean))for(let n=1;n<=6;n++)
      await send("touchMove",[{x:p.x+n*delta[0]/6,y:p.y+n*delta[1]/6}]);
    return await until();
  } finally {
    try{await send("touchEnd",[]);}finally{await session.detach();}
  }
}

// Try a gesture on keyboard games, with no pass unless a specific outcome is observed.
async function tryTouch(frame) {
  const board=frame.locator("canvas:visible").first();
  if(await board.isVisible())await swipe(frame,board,true,[.43,.65],[.64,.36]);
  return false;
}

async function exercise(frame, game, mobile) {
  const page=frame.page(),canvas=frame.locator("canvas:visible").first();
  const pause=ms=>page.waitForTimeout(ms);
  const choose=async selector=>{
    const el=typeof selector==="string"?frame.locator(selector).first():frame.getByText(selector).first();
    await el.waitFor({state:"visible",...budget});
    if(!await el.evaluate(n=>!n.closest("form,a,[form]")))throw Error("Unexpected action target");
    return act(el,mobile);
  };
  const confirm=async(fn,arg=null,timeout=3600)=>{
    const handle=await frame.waitForFunction(fn,arg,{timeout});
    await handle.dispose();return true;
  };
  const read=()=>frame.locator("body").innerText(budget);
  const change=async(pattern,action)=>{
    if(pattern.test(await read()))return false;
    await action();
    return confirm(re=>new RegExp(re,"i").test(document.body.innerText),pattern.source);
  };
  const fire=()=>act(canvas,mobile);
  const attempts=async keys=>{
    if(mobile)return tryTouch(frame);
    for(const key of keys)await hold(frame,key,650);
    return false;
  };
  switch(game.id){
    case "a9c104c7cdf0": // GUTSTOMPER
      await choose(/^Start Engine$/i);
      if(mobile)await swipe(frame,canvas,true,[.2,.82],[.2,.66]);
      else await attempts(["w","v"]);
      return false;
    case "145484a1d89a":{ // IRON MAW
      await choose(/^Start Race$/i);
      const movement=()=>confirm(()=>/\b[1-9]\d*\s*km\/h/i.test(document.body.innerText),null,9000);
      await confirm(()=>/\b0\s*km\/h/i.test(document.body.innerText));
      return mobile?touchHold(frame,frame.getByText(/^↑$/).first(),movement):press(frame,"w",movement);
    }
    case "f4bfda3a1cda": // Building sunlight
    case "6cc673c536aa": // Hexapod
      await swipe(frame,canvas,mobile,[.37,.43],[.71,.66]);
      await swipe(frame,canvas,mobile,[.65,.61],[.24,.28]);
      return false;
    case "8fbed4a5c87d": // Rubik's Cube
      await confirm(()=>document.body.innerText.includes("恭喜"));
      return change(/加油/,()=>swipe(frame,canvas,mobile,[.44,.51],[.67,.48]));
    case "d67aff657c44": // Minesweeper
      await choose(/^New Game$/i);
      if(await frame.locator(".cell.number").count())return false;
      await act(frame.locator(".cell.unknown").nth(11),mobile);
      return confirm(()=>document.querySelectorAll(".cell.number").length>0);
    case "522a2ecb795d":
      await confirm(()=>document.querySelector(".satoshiAmount")?.textContent==="0");
      for(let i=0;i<3;i++)await choose("img.bitcoin");
      return confirm(()=>document.querySelector(".satoshiAmount").textContent==="3");
    case "e7f0b4066809":
      for(const ms of [610,800,450,350]){await fire();await pause(ms);}
      return confirm(()=>/\b[1-9]\d*\s+\d+\s+TAP TO RESTART/i.test(document.body.innerText));
    case "6bb8c8a35650":
      await fire();return attempts(["ArrowUp","ArrowLeft","ArrowDown"]);
    case "cc0b834577d2":
      await choose(/^Start game$/i);
      return change(/Margin of error:\s*\d+/i,()=>choose(/^Confirm$/i));
    case "34594e6bccd9":{
      const view=frame.locator("#topo-canvas");
      await confirm(()=>/SELECT TARGET/.test(document.body.innerText));
      return change(/TARGET:\s*SOL-[IVX]+\b/i,async()=>{
        if(!mobile)await swipe(frame,view,false,[.3,.55],[.83,.61]);
        else{
          const r=await view.boundingBox(budget);
          await view.tap({position:{x:r.width*.71,y:r.height*.46},...budget});
        }
      });
    }
    case "13541391c27e":
      await choose(/^gaearon$|^torvalds$/i);
      await confirm(()=>/contributions.*all time/i.test(document.body.innerText));
      await choose(/Bird.s Eye/i);
      return change(/contributions\s*·\s*(this )?week/i,()=>choose(/^Week$/i));
    case "9fb8210f2ab8":{
      await confirm(()=>/add a planet in orbit/i.test(document.body.innerText));
      const r=await canvas.boundingBox(budget),opts={position:{x:r.width*.3,y:r.height*.34},...budget};
      return change(/add a planet in orbit\s*\(done\)/i,()=>mobile?canvas.tap(opts):canvas.click(opts));
    }
    case "65f5806f06a4":
    case "ba0456bb789b":{
      const r=await canvas.boundingBox(budget);
      for(const x of [.28,.68]){
        if(mobile)await swipe(frame,canvas,true,[x,.48],[x,.65]);
        else await canvas.click({position:{x:x*r.width,y:r.height*.45},delay:1300,...budget});
      }
      return false;
    }
    case "b3d8f30579fb":
      await choose(/^Random$/i);
      return change(/Your first words/i,()=>choose(/^Age$/i));
    case "dc2ddf2c50b4":
      for(const re of [/^Workday$/i,/^Monday$/i,/Ignore procedure/i,/^Start the workday$/i])await choose(re);
      return change(/COFFEE ROOM|coworker.*apple|coffee machine/i,()=>mobile?choose(/^Coffee\b/i):press(frame,"q"));
    case "c0fed2a98fe8":
    case "d28a430b315a":{
      await fire();
      const mine=game.id==="c0fed2a98fe8";
      if(mobile)return attempts([]);
      await attempts(mine?["a","d"]:["c"]);
      const re=mine?/Speed 0\.00/:/\b0 MPH/;
      if(!re.test(await frame.title()))return false;
      return press(frame,"w",()=>confirm(m=>m?/Speed (?:0\.(?:0[1-9]|[1-9]\d)|[1-9])/.test(document.title):
        /\b[1-9]\d* MPH/.test(document.title),mine));
    }
    case "ec2da7d06df2":{
      await confirm(()=>/Foraging/i.test(document.body.innerText));
      const ok=await change(/Following scent|Searching for scent/i,fire);
      await choose(/^Clear food$/i);
      return ok;
    }
    case "7d339ff561f3":
      if(await frame.getByText(/^\[hide\]$/i).count())await choose(/^\[hide\]$/i);
      await choose(/^Generate New City$/i);
      await swipe(frame,canvas,mobile,[.28,.58],[.62,.35]);
      return false;
    case "173071c20943":
      await fire();return attempts(["Space"]);
    case "680e0f38ba56":
      await fire();
      if(mobile)return attempts([]);
      await pause(3400);await hold(frame,"ArrowUp",2300);
      return attempts(["ArrowRight","ArrowLeft"]);
    case "4a569afa87e8":
      await fire();return attempts(["7","r","ArrowUp"]);
    case "9bbfe0fcdb62":{
      await fire();
      if(mobile)return attempts([]);
      const input=frame.locator(".lil-gui input, .dg input").nth(2);
      if(!await input.count())return attempts(["w","a"]);
      const old=Number(await input.inputValue());
      return press(frame,"w",()=>confirm(z=>Number(document.querySelectorAll(".lil-gui input, .dg input")[2]?.value)<z-.1,old));
    }
    case "bc498366182f":{
      await fire();
      if(mobile || !await frame.evaluate(()=>typeof game!=="undefined"&&!!game?.camera))return attempts(["ArrowDown"]);
      const old=await frame.evaluate(()=>game.camera.y);
      return press(frame,"ArrowDown",()=>confirm(y=>game.camera.y>y,old));
    }
    case "7ea2b5507c02":
      await fire();return attempts(["Space","ArrowUp","ArrowLeft"]);
    case "bf561ef3888d":{
      await fire();if(mobile)return attempts([]);
      await press(frame,"Space");
      const old=await frame.evaluate(()=>player.x);
      return press(frame,"ArrowRight",()=>confirm(x=>player.isMovingRight&&player.x>x,old));
    }
    case "4839bf7f1714":{
      const tile=frame.locator("g.tile").nth(1);
      const old=await tile.locator("g.pipe").evaluate(n=>n.style.transform);
      await act(tile,mobile);
      return confirm(previous=>{
        const angle=document.querySelectorAll("g.tile")[1]?.querySelector("g.pipe")?.style.transform;
        return angle&&angle!==previous;
      },old);
    }
    case "56f98d549a44":{
      await confirm(()=>!!window.game?.scene?.scenes?.some(s=>s.blocks&&s.cat));
      const cell=await frame.evaluate(()=>{
        const s=window.game.scene.scenes.find(s=>s.blocks&&s.cat);
        const t=s.blocks.slice(3,7).flat().find(t=>t.j>=3&&t.j<7&&!t.isWall&&(t.i!==s.cat.i||t.j!==s.cat.j));
        const c=document.querySelector("canvas");
        return {i:t.i,j:t.j,x:t.x/c.width,y:t.y/c.height,walls:s.blocks.flat().filter(t=>t.isWall).length};
      });
      const r=await canvas.boundingBox(budget),opts={position:{x:cell.x*r.width,y:cell.y*r.height},...budget};
      if(mobile)await canvas.tap(opts);else await canvas.click(opts);
      return confirm(({i,j,walls})=>{
        const s=window.game.scene.scenes.find(s=>s.blocks&&s.cat);
        return s.blocks[i][j].isWall&&s.blocks.flat().filter(t=>t.isWall).length===walls+1;
      },cell);
    }
    case "cb839dc659c0":{
      await choose(/^Tutorial$/i);
      const tile=frame.getByText(/^4$/).first();
      const b=await tile.boundingBox(budget);
      const body=frame.locator("body"),r=await body.boundingBox(budget);
      const x=(b.x+b.width/2-r.x)/r.width,y=(b.y+b.height/2-r.y)/r.height;
      await swipe(frame,body,mobile,[x,y],[x+150/r.width,y]);
      return false;
    }
    case "bb0a32917f2d":{
      await choose("#pause");
      const old=await frame.evaluate(()=>player.x);
      const moved=()=>confirm(x=>state==="playing"&&player.x>x,old);
      return mobile?touchHold(frame,frame.locator("#right"),moved):press(frame,"ArrowRight",moved);
    }
    case "6ebae4e10e97":{
      await frame.locator(".player").first().waitFor(budget);
      const before=Number(await frame.locator(".bullets-counter .icon").first().innerText(budget));
      await fire();await pause(105);await fire();
      return confirm(n=>Number(document.querySelector(".bullets-counter .icon").textContent)<n,before);
    }
    case "09dcf8538fa0":
      return attempts(["ArrowLeft","Space","ArrowRight","Space"]);
    case "c00a148eecba":
      await confirm(()=>/You have [1-9]\d* cand/i.test(document.body.innerText));
      return change(/eaten [1-9]\d* cand/i,()=>choose("#eat"));
    case "fc11d447604b":{
      await choose(/^1$/);
      const cell=frame.locator('[data-testid*="cell"],.cell,[role="gridcell"]').first();
      await act(cell,mobile);await act(cell,mobile);
      return false;
    }
    case "46dd5eb74fd7":
    case "cc4457f7f0a2":
      return attempts(["Enter","ArrowRight","ArrowDown"]);
    case "9217c0dd7278":
      return change(/\$\s*1\b/,()=>choose(/Prioritize objectives/i));
    case "1208e1c1f36d":
      await choose(/^Ant$/i);
      return change(/\b1\s*(?:\/s|per second)/i,()=>choose(/^Hire\b/i));
    case "179721a9d841":
      await choose('[class*="present"]:visible,[class*="gift"]:visible,img[src*="gift"]');
      return false;
    case "3d51b479c5f2":
      await choose(/^Start$/i);
      if(mobile)return attempts([]);
      return change(/Score\s*:?\s*[1-9]\d*/i,()=>attempts(["q","Space","Space"]));
    case "0c41fe623d9c":{
      const r=await canvas.boundingBox(budget),opts={position:{x:r.width*.22,y:r.height*.45},...budget};
      for(let n=0;n<3;n++)if(mobile)await canvas.tap(opts);else await canvas.click(opts);
      return false;
    }
    case "efd8d69221a1":{
      await confirm(()=>!!window.game?.tether?.position?.x);
      const old=await frame.evaluate(()=>({started:game.started,x:game.tether.position.x,y:game.tether.position.y}));
      if(old.started!==false)return false;
      const board=frame.locator("#game"),r=await board.boundingBox(budget);
      await swipe(frame,board,mobile,[old.x/r.width,old.y/r.height],[(old.x-55)/r.width,(old.y-80)/r.height]);
      return confirm(({x,y})=>game.started&&!game.tether.locked&&game.tether.position.x<x-30&&game.tether.position.y<y-40,old);
    }
    case "6d45e42a5b07":
      return attempts(["Space","Space","ArrowLeft","ArrowDown"]);
    case "66766ec3bff7":
      await choose("#tool_2");await choose("#fg");
      return confirm(()=>map.flat().some(([i,j])=>i!==0||j!==0));
    case "ec29a4483ca8":
      await choose(/^Shuffle$/i);
      await choose(".tile:visible,.piece:visible");
      return false;
    case "4a950477897c":{
      if(mobile){await choose("#input");return false;}
      const word=(await frame.locator("#word").innerText(budget)).trim();
      if(!/^[a-z]{1,20}$/i.test(word))return false;
      await frame.locator("#input").pressSequentially(word,{delay:75,...budget});
      return confirm(old=>Number(document.querySelector("#score").innerText)>0&&document.querySelector("#word").innerText!==old,word);
    }
    case "540df0761243":
      if(await frame.locator("#board .cell").count()!==9)return false;
      return change(/Move:\s*1\b/i,()=>choose('#board .cell[data-index="4"]'));
    case "1b80f37552a0":{
      const tiles=frame.locator(".grid-item");
      const n=await tiles.evaluateAll(nodes=>nodes.findIndex((a,i)=>{
        const b=nodes[i+1],img=a.querySelector("img");
        return b&&img&&!a.classList.contains("hidden")&&!b.classList.contains("hidden")&&
          img.src===b.querySelector("img")?.src&&Math.abs(a.getBoundingClientRect().y-b.getBoundingClientRect().y)<2;
      }));
      if(n<0)return false;
      await act(tiles.nth(n),mobile);await act(tiles.nth(n+1),mobile);
      return confirm(i=>[i,i+1].every(j=>document.querySelectorAll(".grid-item")[j]?.classList.contains("hidden")),n);
    }
    case "d8c6a3bd4e72":
      await choose(/^Close$|^Skip$|^Got it$/i);
      await choose(/^Building$/i);
      return change(/Build Home\s*(?:Lv\.?|Level)\s*2/i,()=>choose(/^Build Home$/i));
    case "221c941bad9f":
      await choose("#newGameBtn");await choose("#tutPgStartGameBtn");
      await confirm(()=>document.querySelector("#gmStatsScore")?.innerText==="0");
      await choose(".tpbl-circle.c-blue:visible:not(#tutPgStartGameBtn)");
      return confirm(()=>Number(document.querySelector("#gmStatsScore").innerText)>=3);
  }
}

async function check(frame,game,mobile) {
  const click=cmd=>act(target(frame,cmd),mobile);
  const visible=cmd=>target(frame,cmd).waitFor({...budget,state:"visible"});
  const wait=(fn,arg=null)=>frame.waitForFunction(fn,arg,budget);
  switch(game.credit){
    case "madrid":
      if(!mobile){
        if(await frame.locator('#btnWing[aria-pressed="true"]').count())return false;
        await click("#btnWing");
        await visible('#btnWing[aria-pressed="true"]');
        return true;
      }
      if(Number(await frame.locator("#alt").innerText(budget))!==0)return false;
      await click("#tFlip");
      await wait(()=>Number(document.querySelector("#alt")?.innerText)>0);
      return true;
    case "oakland":
      if(mobile){
        // In the pinned phone build the crane waits indefinitely at lock.
        // A real tap takes the sim into transit and exposes the thumb rail.
        await wait(()=>window.__touch?.status?.phase==="lock" && window.__game?.telemetry?.().ready);
        await click("#touchAct");
        await wait(()=>window.__touch?.status?.phase==="move" && window.__touch.status.active);
        await visible("#touchRail");
        return true;
      }
      // Hoisting must actually shorten the cable.
      {
        const length=await frame.evaluate(()=>window.__game?.state?.L);
        if(!Number.isFinite(length))return false;
        await press(frame,"ArrowUp",()=>frame.waitForFunction(old=>
          window.__game.state.started && window.__game.state.L<old-.02,length,budget));
        return true;
      }
    case "harbin":
      if(mobile){
        if(await frame.evaluate(()=>window.__game?.jumpY>0))return false;
        await click(/^Jump$/);await wait(()=>window.__game?.jumpY>0);
      }else{
        if(await frame.getByText("17:35",{exact:true}).isVisible())return false;
        await act(frame.getByLabel("东林漫游游戏画面"),false);
        await frame.page().keyboard.press("t");
        await frame.getByText("17:35",{exact:true}).waitFor(budget);
      }
      return true;
    case "san-francisco": {
      // Read bucket tooth speed, not the selected pilot or stick animation.
      if(mobile)await click('#shortcuts button[data-action="pilot"]');
      await wait(()=>document.body.dataset.mode==="play"&&document.querySelector("#live-speed")?.textContent==="0.0");
      const moving=()=>wait(()=>Number(document.querySelector("#live-speed")?.textContent)>.1);
      if(mobile)await touchHold(frame,frame.locator('[data-joystick="0"]'),moving,[0,-42]);
      else await press(frame,"w",moving);
      return true;
    }
    case "hong-kong":
      if(await frame.locator("#nvg.on").count())return false;
      if(mobile)await click("#tNvg");
      else await frame.locator("#app canvas").press("n",budget);
      await frame.locator("#nvg.on").waitFor({...budget,state:"attached"});return true;
  }
  await prepareProbe(frame,game,mobile);
  if(starts[game.id]&&!opened.has(frame)){
    const button=target(frame,starts[game.id]);
    await button.waitFor({state:"visible",timeout:24500}).catch(()=>{});
    await prepareProbe(frame,game,mobile);
  }
  // Keep one uninterrupted gesture until the reviewed in-game indicator
  // changes. An active-looking button or a motionless speedometer fails.
  const gesture=(key,el,until,delta)=>mobile?touchHold(frame,el,until,delta):press(frame,key,until);
  const text=re=>frame.getByText(re).first();
  const observed=async(fn,arg=null,timeout=14500)=>{
    const state=await frame.waitForFunction(fn,arg,{timeout});
    await state.dispose();return true;
  };
  const accelerate=async (key,el,delta)=>{
    // Require the same speed reading to change from rest. A second
    // readout such as a posted limit must never make a parked car pass.
    const gauge=expected=>{
      const matches=[...document.body.innerText.matchAll(/\b(\d+(?:\.\d+)?)\s*(?:km\/h|kmh|kph|mph)\b/gi)];
      return matches.length===1 && (expected?Number(matches[0][1])>0:Number(matches[0][1])===0);
    };
    await observed(gauge,false);
    return gesture(key,el,()=>observed(gauge,true),delta);
  };
  switch(game.id){
    // New entries are direct probes only until the next reviewed pair
    // of reports. A launch button alone cannot establish playability.
    case "9da46753e5fd":{
      const flying=()=>[...document.querySelectorAll("button")].some(n=>n.offsetWidth && /^(Land|Biplane)/i.test(n.innerText||n.ariaLabel||""));
      if(await frame.evaluate(flying))return false;
      // On touch the control is icon-only. On desktop the keyboard
      // shortcut can be consumed before the map has focus.
      await act(frame.locator('#planeBtn[aria-label^="Fly a plane"]'),mobile);
      return observed(flying);
    }
    case "3541ecddd2fd":{
      if(mobile)await click(/^Drop in$/i);else {await press(frame,"t");await hold(frame,"w",1800);}
      await observed(()=>/\b\d+\s*km\/h/i.test(document.body.innerText));
      const start=await frame.evaluate(()=>Number(document.body.innerText.match(/\b(\d+)\s*km\/h/i)?.[1]));
      // Confirm response to braking, since downhill acceleration is automatic.
      return gesture("s",text(/^Skid$/i),()=>observed(v=>Number(document.body.innerText.match(/\b(\d+)\s*km\/h/i)?.[1])<v,start));
    }
    case "d9504b65bcec":
      await text(/Enter Vikram/i).waitFor({state:"visible",timeout:26500});
      if(mobile){
        await act(text(/Enter Vikram/i),true);
        await observed(()=>/\bDRIVE\b/.test(document.body.innerText));
        await act(target(frame,/city map/i),true);
      }else await press(frame,"m");
      await act(text(/Paltan Bazaar/i),mobile);
      return observed(()=>/Paltan Bazaar/i.test(document.body.innerText) &&
        ![...document.querySelectorAll("button")].some(x=>x.offsetWidth&&/Paltan Bazaar/i.test(x.innerText)) &&
        /\b(WALK|DRIVE)\b/.test(document.body.innerText));
    case "e1430a32a099":
      if(!opened.has(frame))return false;
      if(mobile){await act(text(/^Drive(?: 3)?$/i),true);return tryTouch(frame);}
      await press(frame,"3");
      return speed(frame,"w");
    case "dc5cdf16edc7":{
      await act(text(/^Let go$/i),mobile);
      // The lantern rises on its own. Read steering from the game, never
      // call simulation controls or count an unaided altitude increase.
      await observed(()=>Number(document.querySelector("#rAlt")?.innerText)>=1);
      const pos=await frame.evaluate(()=>window.__ln.app.game.x);
      const sky=frame.locator("#gl");
      await gesture("d",sky,()=>observed(x=>window.__ln.app.game.x>x+.4,pos),[100,-25]);
      const right=await frame.evaluate(()=>window.__ln.app.game.x);
      return gesture("a",sky,()=>observed(x=>window.__ln.app.game.x<x-.4,right),[-100,-25]);
    }
    case "6c67e2ca5074":{
      // On phones the label is only in the accessible name of the icon.
      const bike=mobile?target(frame,/^Ride Mobi\b/i):text(/^Ride Mobi$/i);
      if(await text(/Mobi unlocked/i).isVisible())return false;
      await act(bike,mobile);
      return observed(()=>document.querySelector("button#bike")?.getAttribute("aria-pressed")==="true" &&
        /Mobi unlocked.*3\.3/i.test(document.body.innerText));
    }
    case "a947f6997c9d":
      if(mobile)await act(text(/^omw$/i),true);else await press(frame,"Enter");
      return accelerate("w",frame.locator('[class*="pad" i]:visible,[id*="pad" i]:visible').first(),[0,-80]);
    case "d968ef881ffb":{
      if(!opened.has(frame))return false;
      await text(/Talk.*Mira/i).waitFor({state:"visible",timeout:22000});
      if(await text(/After the shift/i).isVisible())return false;
      if(mobile)await act(text(/Talk.*Mira/i),true);else await press(frame,"e");
      return observed(()=>/After the shift|\+\s*4 coins/i.test(document.body.innerText));
    }
    case "9223373b6de0":{
      if(!opened.has(frame))return false;
      // The boat moves immediately on Start. Confirm both braking and
      // acceleration against the same visible gauge, never automatic motion.
      const speed=async (atLeast,limit)=>{
        const value=await frame.waitForFunction(([up,n])=>{
          const el=document.querySelector("#speed");
          if(!el?.offsetWidth || !el.innerText.trim())return false;
          const v=Number(el.innerText);
          return Number.isFinite(v) && (up?v>=n:v<=n) && {speed:v};
        },[atLeast,limit],{timeout:5000});
        try {return (await value.jsonValue()).speed;} finally {await value.dispose();}
      };
      const initial=await speed(true,50);
      const brake=frame.locator('button[data-key="ArrowDown"]'),go=frame.locator('button[data-key="ArrowUp"]');
      // Start already focuses the game. Refocusing its iframe triggers
      // blur and pauses the boat before the first key reaches it.
      if(!mobile && !await frame.evaluate(()=>document.hasFocus()))return false;
      const drive=(key,pad,until)=>mobile?touchHold(frame,pad,until):holdFocused(frame,key,until);
      const low=await drive("s",brake,()=>speed(false,initial-6));
      await drive("w",go,()=>speed(true,low+12));
      return true;
    }
    case "ea7dbffeecda":
      if(await text(/^begin descent$/i).isVisible())await act(text(/^begin descent$/i),mobile);
      await frame.locator("#cardGo").waitFor({state:"visible",timeout:18000});
      await click("#cardGo");
      if(await text(/solar array deploy/i).isVisible())return false;
      if(mobile)await click('button[data-k="KeyT"]');else await press(frame,"t");
      return observed(()=>/solar array deploy(?:ing|ed)/i.test(document.body.innerText));
    case "19db5f93604c":
    case "a7597db7f759":
      return accelerate("w",target(frame,/^Pedal$/i));
    case "ad68fceb7beb":{
      const stick=frame.locator('[aria-label*="steer" i]:visible,[class*="joystick" i]:visible,[id*="stick" i]:visible').first();
      const moving=expected=>{
        const match=document.body.innerText.match(/\b(\d+)\s*(?:km\s*\/\s*h|kmh|kph)\b/i);
        return !!match && (expected?Number(match[1])>1:Number(match[1])===0);
      };
      await observed(moving,false,26000);
      return gesture("w",stick,()=>observed(moving,true),[0,-65]);
    }
    case "a16ee7a62ec1":
      const english=text(/^English$/i);
      if(await english.isVisible())await act(english,mobile);
      if(!mobile)await frame.locator("#action").waitFor({state:"visible",timeout:23000});
      if(mobile)await act(text(/Get in the car/i),true);
      else await click("#action");
      await visible("#speed");
      await observed(()=>document.querySelector("#km")?.innerText==="0");
      return gesture("w",target(frame,"#go"),()=>observed(()=>Number(document.querySelector("#km")?.innerText)>0));
    case "3cea76e8b96a":{
      if(!mobile){
        await act(text(/^Explore store$/i),false);
        await observed(()=>/Books and Records/i.test(document.body.innerText));
        await hold(frame,"w",1600);
        return press(frame,"d",()=>observed(()=>/Home and Furniture/i.test(document.body.innerText)&&!/Books and Records/i.test(document.body.innerText)));
      }
      await act(text(/View sticker/i),true);
      const peel=frame.locator('canvas:visible').first();
      const removed=()=>/REMOVED\s*[1-9]\d*%/i.test(document.body.innerText);
      if(await frame.evaluate(removed))return false;
      await swipe(frame,peel,true,[.62,.43],[.28,.76]);
      return observed(removed);
    }
    case "27700db72d06":{
      if(mobile)await act(text(/^(?:3\s*)?Practice$/i),true);else await press(frame,"3");
      await observed(()=>/simulated boss health|strike/i.test(document.body.innerText));
      if(await text(/direct hit/i).isVisible())return false;
      for(let i=0;i<2;i++){
        if(mobile)await act(text(/^Strike$/i),true);else await press(frame,"Space");
        await frame.page().waitForTimeout(280);
        if(await text(/direct hit/i).isVisible())return true;
      }
      return observed(()=>/direct hit/i.test(document.body.innerText));
    }
    case "c81cd424aab1":{
      await observed(()=>/\b13\s*m\b/i.test(document.body.innerText));
      const stick=frame.locator('[class*="joystick" i]:visible,[class*="stick" i]:visible,[id*="stick" i]:visible').first();
      return gesture("w",stick,()=>observed(()=>/\b1[45]\s*m\b/i.test(document.body.innerText)&&!/\b13\s*m\b/i.test(document.body.innerText)),[0,-60]);
    }
    case "e3a013f0e138":
      if(mobile)return tryTouch(frame);
      await observed(()=>/\b15\s*m\b/i.test(document.body.innerText));
      return press(frame,"w",()=>observed(()=>/\b(?:1[01234]|[5-9])\s*m\b/i.test(document.body.innerText)&&!/\b15\s*m\b/i.test(document.body.innerText)));
    case "9e2b7fa1b098":{
      if(frame.url()!=="about:srcdoc")return false;
      if(!opened.has(frame))await prepareProbe(frame,game,mobile);
      const before=await frame.evaluate(()=>{
        const g=window.kicksled;
        if(!document.querySelector('meta[name="tt-mirror"]') || g?.mode!=="play" || g.auto)return;
        const {x,z,steer}=g.sim.sled;
        return Math.abs(steer)<.1?{x,z}:null;
      });
      if(!before)return false;
      const moved=()=>observed(({x,z})=>{
        const g=window.kicksled,s=g.sim.sled;
        return !g.auto && g.mode==="play" && s.kick===1 && s.steer>.3 && Math.hypot(s.x-x,s.z-z)>.4;
      },before);
      if(mobile)return touchHold(frame,frame.locator("#view"),moved,[105,0]);
      return press(frame,"w",async()=>{
        const kb=frame.page().keyboard;
        await kb.down("d");
        try {return await moved();} finally {await kb.up("d");}
      });
    }
    case "5792634e6849":return puzzle(frame,mobile);
    case "973a4e308ee5":
      return sortOne(frame,mobile);
    case "dcd5e1c8caad":
      if(await text(/^Drive$/i).isVisible())await act(text(/^Drive$/i),mobile);
      if(mobile) {
        // The driving game only reports Brake to cancel after its
        // assisted cruise starts moving. Blocked traffic cannot pass.
        const selector='button[data-speed="5"]';
        await visible(selector+'[aria-pressed="false"]');
        await click(selector);
        await visible(selector+'[aria-pressed="true"]');
        await frame.locator("#cruiseTip").filter({hasText:/^Brake to cancel$/}).waitFor(budget);
        return true;
      }
      await visible("#exit");
      if(await target(frame,"#enter").isVisible())return false;
      await press(frame,"x");
      await visible("#enter");
      return observed(()=>/\d+/.test(document.querySelector("#clearance")?.innerText));
    case "b34a5e54cfd5":
      if(!opened.has(frame))return false;
      if(mobile)return tryTouch(frame);
      await visible("#wname");
      if((await frame.locator("#wname").innerText(budget)).trim()!=="M4 CARBINE")return false;
      await frame.page().keyboard.press("2");
      await frame.locator("#wname").filter({hasText:/KS-12 PUMP/}).waitFor(budget);
      return true;
    case "91d6ec148314":
      await target(frame,/^Pause$/i).waitFor({state:"visible",timeout:17500});
      if(Number(await frame.locator("#speed").innerText(budget))!==0)return false;
      return gesture("w",frame.locator('[data-hold="throttle"]'),()=>observed(()=>Number(document.querySelector("#speed")?.innerText)>1));
    case "78c8183ba14d":{
      const can=frame.locator("canvas:visible").first();
      if(await frame.getByText(/Lifting|Collected/i).first().isVisible())return false;
      if(mobile) {
        const rect=await can.boundingBox(budget);
        await can.tap({trial:true,...budget});
        const page=frame.page(),session=await page.context().newCDPSession(page);
        try {
          await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]});
          await frame.getByText(/Lifting|Collected/i).first().waitFor({timeout:5300});
        } finally {
          try {await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});}
          finally {await session.detach();}
        }
        return true;
      }
      await can.hover(budget);
      await frame.page().mouse.down();
      try {await frame.getByText(/Lifting|Collected/i).first().waitFor({timeout:5300});}
      finally {await frame.page().mouse.up();}
      return true;
    }
    case "f4df86ff8d70":
      if(mobile)return accelerate("w",target(frame,/^Throttle$/i));
      await press(frame,"Space");
      return speed(frame,"w");
    case "cbaf088e183e":{
      // The current creator app routes to #/ and renders two Mars labels.
      // A changing simulation clock and the pause icon prove actual playback.
      if(frame.url()!=="https://evan-moon.github.io/solarsystemts/#/")return false;
      const clock=before=>{
        const value=document.body.innerText.match(/^\d{4}-\d\d-\d\d \d\d:\d\d/)?.[0];
        const visible=selector=>document.querySelector("button.playing-button "+selector)?.offsetWidth>0;
        if(!value || !visible(before?".xi-pause":".xi-play") || visible(before?".xi-play":".xi-pause"))return false;
        return before?value!==before:value;
      };
      const initial=await frame.evaluate(clock,null);
      if(!initial)return false;
      await act(frame.locator("button.playing-button:visible"),mobile);
      return observed(clock,initial);
    }
    case "40d23613bf27":{
      if(mobile || await text(/^Systems$/i).isVisible())await act(text(/^Systems$/i),mobile);
      const docked=()=>/SCOUT ROTORCRAFT\s+DOCKED/i.test(document.body.innerText) && !/TAKEOFF/i.test(document.body.innerText);
      await observed(docked);
      await act(text(/^Scout Rotorcraft$/i),mobile);
      return observed(()=>/SCOUT ROTORCRAFT\s+(?:READY|TAKEOFF)/i.test(document.body.innerText) &&
        /TAKEOFF/i.test(document.body.innerText));
    }
    case "dcbb67c3c4d1":{
      const signal=frame.getByText(/^Clinging$/i).first();
      if(await signal.isVisible())return false;
      await gesture("Space",text(/^Cling$/i),()=>signal.waitFor(budget));
      await signal.waitFor({...budget,state:"hidden"});return true;
    }
    case "ea525ea1ee97":{
      const objective=frame.getByText(/go to the kitchen|head (?:down )?to the kitchen|walk to the kitchen/i).first();
      if(await objective.isVisible())return false;
      if(mobile){
        await act(text(/^Begin$/i),true);
        await text(/Get out of bed/i).waitFor(budget);
        await act(frame.locator("canvas:visible").first(),true);
      }else{
        await press(frame,"f");await frame.page().waitForTimeout(350);await press(frame,"f");
      }
      return observed(()=>/head down to the kitchen|go to the kitchen|head to the kitchen|walk to the kitchen/i.test(document.body.innerText));
    }
    case "34ff8537d734":{
      await click(/^Fly$/i);await click(/^Here in the air$/i);await click(/^Plane$/i);
      if(mobile){
        await observed(()=>/\b45\s*m\b/i.test(document.body.innerText));
        const stick=frame.locator('[class*="stick" i]:visible,[id*="stick" i]:visible,[aria-label*="pitch" i]:visible').last();
        return touchHold(frame,stick,()=>observed(()=>/\b4[6789]\s*m\b/i.test(document.body.innerText)),[0,52]);
      }
      const bank=frame.getByText(/(?:[1-9]\d?|1[0-7]\d)°\s*(?:right|R)\b/i).first();
      if(await bank.isVisible())return false;
      await press(frame,"d",()=>bank.waitFor(budget));return true;
    }
    case "a877a82d3c01":
      if(mobile)return tryTouch(frame);
      // Keep canvas-only flight instruments unverified unless HUD
      // instrumentation actually reports a matching speed increase.
      return speed(frame,"z");
    case "71b55df338bc":{
      // The game draws a red player cell in its independent mini-map.
      // Require that specific cell to move following a forward input.
      const map=frame.locator("#miniMap");
      const marker=el=>{
        const c=el.getContext("2d");
        if(el.width>800||el.height>800)return -1;
        const data=c.getImageData(0,0,el.width,el.height).data;
        for(let i=0;i<data.length;i+=4)if(data[i]===255&&!data[i+1]&&!data[i+2])return i;
        return -1;
      };
      const old=await map.evaluate(marker);
      if(old<0)return false;
      if(mobile)await click("#keyup");else await hold(frame,"ArrowUp",850);
      const next=await map.evaluate(marker);
      return next>=0&&next!==old;
    }
    case "554076d38d45":{
      const lesson=frame.getByText(/1\s*\/\s*7/).first();
      if(!await lesson.isVisible())return false;
      await click("canvas:visible");
      await lesson.waitFor({...budget,state:"hidden"});
      await frame.getByText(/2\s*\/\s*7/).first().waitFor(budget);
      return true;
    }
    case "6766f90ccc89":case "5f7cef06cb26":{
      const field=frame.locator("canvas:visible").first();
      await swipe(frame,field,mobile,[.72,.5],[.26,.5]);
      await swipe(frame,field,mobile,[.26,.5],[.72,.5]);
      // No sanctioned view-state readout. Animation alone cannot pass.
      return false;
    }
    case "b3936d4fa7eb":
      await click("canvas:visible");await frame.page().waitForTimeout(300);
      await click("canvas:visible");return false;
    case "a78044091925":{
      const cost=frame.getByText(/\$1,?800\b/).first();
      if(await cost.isVisible())return false;
      await swipe(frame,frame.locator("canvas:visible").first(),mobile,[.32,.5],[.68,.5]);
      await cost.waitFor(budget);return true;
    }
    case "01a1f2ed759f":
      if(mobile)return tryTouch(frame);
      await press(frame,"Space");
      await wait(()=>typeof players!=="undefined" && players[0]?.moveInput?.x===0);
      await press(frame,"ArrowRight",()=>wait(()=>players[0]?.moveInput?.x>0));
      await wait(()=>players[0]?.moveInput?.x===0);return true;
    case "899763c321b2":
      if(mobile)return tryTouch(frame);
      await click("canvas:visible");
      await wait(()=>typeof player!=="undefined" && player && !player.dashTimer.IsSet());
      await press(frame,"Space",()=>wait(()=>player.dashTimer.IsSet()));return true;
    case "d7f06f2b7cfd":
      if(mobile){
        const board=frame.locator("canvas:visible").first();
        await act(board,true);
        await wait(()=>typeof titleScreen!=="undefined"&&!titleScreen&&player?.pos&&!player.wasPushingDown);
        await touchHold(frame,board,()=>wait(()=>!titleScreen&&player.wasPushingDown));
        await wait(()=>!titleScreen&&!player.wasPushingDown);
        return true;
      }
      await wait(()=>typeof titleScreen!=="undefined" && titleScreen);
      await press(frame,"Space");
      await wait(()=>!titleScreen && player?.pos && !player.wasPushingDown);
      await press(frame,"Space",()=>wait(()=>!titleScreen && player.wasPushingDown));
      await wait(()=>!titleScreen && !player.wasPushingDown);
      return true;
    case "b845ba1dff7a":
      if(mobile){
        await act(frame.locator("canvas:visible").first(),true);
        return tryTouch(frame);
      }
      await wait(()=>typeof titleScreenMode!=="undefined" && titleScreenMode);
      await press(frame,"Space");
      if(await frame.evaluate(()=>!!titleScreenMode))await press(frame,"Space");
      await frame.waitForFunction(()=>!titleScreenMode && !startCountdown && playerVehicle.throttle===0,
        null,{timeout:5800});
      await press(frame,"ArrowUp",()=>wait(()=>!titleScreenMode && playerVehicle.throttle>0));
      return true;
  }
  const spec=commands[game.id];
  if(!spec) {
    const extra=await exercise(frame,game,mobile);
    if(extra!==undefined)return extra;
    if(mobile && opened.has(frame))return tryTouch(frame);
    if(!mobile&&opened.has(frame)){
      // Title-specific controls with no verified signal yet. Exercise
      // them in diagnostics without promoting on a sent-only input.
      if(game.id==="acc26c5ac5f7" || game.id==="7da681e56ba3" || game.id==="80da6175ed3d")
        await hold(frame,"d");
    }
    return false;
  }
  const [cmd,response,key]=spec;
  const match=frame.getByText(response).first();
  if(await match.isVisible())return false;
  if(game.id==="78bda92a7b2b"&&!mobile) {
    await press(frame,"Enter");
    const feed=target(frame,/^Feed$/i);
    if(await feed.isVisible())await act(feed,false);
    if(await match.isVisible())return false;
  }
  if(key && !mobile && !await target(frame,cmd).isVisible())await press(frame,key);
  else await click(cmd);
  await match.waitFor({...budget,state:"visible"});
  return true;
}

async function probe(frame,game,mobile,onError) {
  try {
    const url=frame.url();
    // tinygyn writes the map coordinates into its fragment. Require
    // the exact creator root and the same live document across input.
    const map=/^https:\/\/tinygyn\.com\/(?:#-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,\d+(?:\.\d+)?)?$/;
    // ER-6 changes its own URL when launching the scout. The query may
    // appear after the input, never on the initial launch or a new page.
    const rover=game.id==="40d23613bf27";
    if(rover && url!=="https://fable-rover.vercel.app/")return "unconfirmed";
    const original=rover || game.id==="9da46753e5fd" && map.test(url)
      ? await frame.evaluateHandle(()=>document) : null;
    try {
      if(!await check(frame,game,mobile) || frame.isDetached())return "unconfirmed";
      if(original)return (rover?frame.url()===url+"?on=scout":map.test(frame.url())) && await original.evaluate(doc=>doc===document)
        ? "confirmed" : "unconfirmed";
      return frame.url()===url?"confirmed":"unconfirmed";
    } finally { if(original)await original.dispose(); }
  } catch(e) {onError?.(e);return "unconfirmed";}
}
// Only overrides for catalog entries previously marked desktop-only.
// Membership is insufficient, the current device run must pass as well.
const touchGameplay=new Set(["9e2b7fa1b098","5792634e6849","973a4e308ee5","554076d38d45","a78044091925","dcd5e1c8caad","35b3b6dcfb42","78c8183ba14d"]);
module.exports={probe,prepareProbe,touchGameplay,touchHold};
