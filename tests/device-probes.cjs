"use strict";
// Test code only. Bound each action to a reviewed game. Playwright sends
// real taps on touch and never substitutes a mouse or keyboard for them.
// A launch, animation, URL change or image alone is never a control pass.
const budget={timeout:3100};
const starts={
  "e1430a32a099":/^Explore on foot$/i,
  "d968ef881ffb":/^Start journey$/i,
  "9223373b6de0":/^Start run$/i,
  "c81cd424aab1":/^Play$/i,"78bda92a7b2b":/^(Start|Begin shift|Start shift)$/i,
  "dcbb67c3c4d1":/^Start(?: race)?$/i,"e3a013f0e138":/^Play early with reduced detail$/i,
  "0edb36d819f1":/^Play$/i,"dcd5e1c8caad":"#play","973a4e308ee5":"#goBtn",
  "521b762c406f":/^Play$/i,"437cab632505":/^Explore Solo$/i,
  "a823bd2c501a":/^Play$/i,"8d4664dc526e":/^Play$/i,
  "27700db72d06":/^Begin preparations$/i,"757edc90a387":/^Play$/i,
  "19db5f93604c":/^Ride$/i,"ad68fceb7beb":/^Start riding$/i,"ec06ea8e9719":/^Free flight$/i,
  "7da681e56ba3":".start","b34a5e54cfd5":"#startScreen","acc26c5ac5f7":/^Start$/i,
  "80da6175ed3d":/^Play$/i,"b76b7276fa0e":/^Start (the )?engine$/i,
  "ea7dbffeecda":"#btnFreeRoam","f4df86ff8d70":/^Salt Caldera$/i,
  "a78044091925":/^First Crossing$/i,"554076d38d45":/^(Jogar|Começar|Entrar na lagoa)$/i
};
// A command must create a new visible result within the same document.
// Never treat pre-existing control instructions as evidence.
const commands={
  "9da46753e5fd":[/^Fly(?: P)?$/i,/0\s*\/\s*50/,"p"],
  "78bda92a7b2b":[/^Ding$/i,/Puzzled/i],
  "3cea76e8b96a":[/^Explore store$/i,/Store map/i],
  "521b762c406f":[/^Map(?: \(M\))?$/i,/NOT VISITED|LANDMARKS|Close map/i,"m"],
  "437cab632505":[/^Bike$/i,/\bWalk\b/i,"b"],
  "757edc90a387":[/^Walk(?: tap to switch)?$/i,/Run\s+tap to switch/i],
  "27700db72d06":[/^(?:3 )?Practice$/i,/SIMULATED BOSS HEALTH/i,"3"],
  "19db5f93604c":[/^Open the map$/i,/Destinations|Resume ride/i,"m"],
  "ad68fceb7beb":[/^Map and places$/i,/Ride from here/i,"m"],
  "ec06ea8e9719":[/^Soar$/i,/THERMAL ASSIST/i],
  "8d4664dc526e":[/^Map( M)?$/i,/Close map|Fast travel|Landmarks/i,"m"],
  "a823bd2c501a":[/^Map( M)?$/i,/Close map|Resume walk|Fast travel/i,"m"],
  "0edb36d819f1":[/^Map( M)?$/i,/Close map|Fast travel|Landmarks/i],
  "a16ee7a62ec1":[/^Map|^Mapa/i,/Close map|Cerrar mapa|Destinations|Destinos|Fast travel/i,"g"],
  "a7597db7f759":[/^Cruise$/i,/Cruise (on|enabled|active)/i,"Space"],
  "47990716abb4":[/^Take a tour$/i,/Stop tour|End tour|Exit tour|Stop the tour/i],
  "35b3b6dcfb42":["#lightButton.button",/stoke fire/i],
  "6766f90ccc89":[/^Heart$/i,/ventricle|atrium|cardiovascular/i],
  "cbaf088e183e":[/^Mars$/i,/Martian|Phobos|Deimos/i],
  "7da681e56ba3":[/^地图$/,/关闭地图|当前位置/],
  "c81cd424aab1":[/^Vue aérienne$/i,/Vue au sol|Quitter la vue aérienne/i,"v"],
  "e3a013f0e138":[/^Map$/i,/Close map|Fast travel/i],
  "ea7dbffeecda":[/^Solar array$/i,/SOLAR ARRAY DEPLOYING|SOLAR ARRAY DEPLOYED/i,"t"],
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
  const kb=frame.page().keyboard;
  // Focus the actual frame without clicking links or arbitrary coordinates.
  const host=await frame.frameElement();
  try {await host.focus();} finally {await host.dispose();}
  if(!until)return kb.press(key,{delay:80});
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

async function check(frame,game,mobile) {
  const click=cmd=>act(target(frame,cmd),mobile);
  const visible=cmd=>target(frame,cmd).waitFor({...budget,state:"visible"});
  const wait=(fn,arg=null)=>frame.waitForFunction(fn,arg,budget);
  const toggle=async (sel,attr)=>{
    const control=target(frame,sel),value=await control.getAttribute(attr,budget);
    if(!["true","false"].includes(value))return false;
    await act(control,mobile);
    await visible(sel+"["+attr+'="'+(value==="false")+'"]');
    return true;
  };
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
      if(await target(frame,/^C Cab view$/i).isVisible())return false;
      await click(/^C Planning$/i);await visible(/^C Cab view$/i);return true;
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
      const badge=frame.locator("#pilot-badge strong");
      await badge.filter({hasText:/^(Pro|Junior)$/}).waitFor(budget);
      const old=await badge.textContent(budget);
      if(!/^(Pro|Junior)$/.test(old))return false;
      await click('#shortcuts button[data-action="pilot"]');
      await badge.filter({hasText:old==="Pro"?/^Junior$/:/^Pro$/}).waitFor(budget);return true;
    }
    case "hong-kong":
      if(await frame.locator("#nvg.on").count())return false;
      if(mobile)await click("#tNvg");
      else await frame.locator("#app canvas").press("n",budget);
      await frame.locator("#nvg.on").waitFor({...budget,state:"attached"});return true;
  }
  await prepareProbe(frame,game,mobile);
  switch(game.id){
    // New entries are direct probes only until the next reviewed pair
    // of reports. A launch button alone cannot establish playability.
    case "3541ecddd2fd":
      if(!mobile)return speed(frame,"w");
      await click(/^Drop in$/i);
      await visible(/^Tuck$/i);
      await click(/^Tuck$/i);
      return false; // Need the skier's velocity on touch.
    case "d9504b65bcec":
      if(mobile)return false;
      if(await frame.getByText(/^Fast travel$/i).first().isVisible())return false;
      await press(frame,"m");
      await frame.getByText(/^Fast travel$/i).first().waitFor(budget);return true;
    case "e1430a32a099":
      if(mobile || !opened.has(frame))return false;
      await press(frame,"3");
      return speed(frame,"w");
    case "dc5cdf16edc7":
      if(mobile)return false;
      await hold(frame,"Space",850);
      return false; // No reviewed height signal.
    case "6c67e2ca5074":
      if(mobile){await click(/^Play$/i);return false;}
      await click(/^Ride Mobi$/i);
      return speed(frame,"ArrowUp");
    case "a947f6997c9d":
      if(mobile){await click(/^omw$/i);return false;}
      await press(frame,"Enter");
      return speed(frame,"w");
    case "d968ef881ffb":{
      if(!opened.has(frame))return false;
      const advance=target(frame,/^Continue$/i);
      if(await advance.isVisible())return false;
      if(mobile)await click(/^Talk$/i);else await press(frame,"e");
      await advance.waitFor(budget);return true;
    }
    case "9223373b6de0":
      if(!opened.has(frame))return false;
      if(mobile){await click(/^GO$/i);return false;}
      return speed(frame,"w");
    case "5792634e6849":return puzzle(frame,mobile);
    case "973a4e308ee5":
      return sortOne(frame,mobile);
    case "dcd5e1c8caad":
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
      await visible("#toggleMap");
      return toggle("#toggleMap","aria-expanded");
    case "b34a5e54cfd5":
      if(mobile || !opened.has(frame))return false;
      await visible("#wname");
      if((await frame.locator("#wname").innerText(budget)).trim()!=="M4 CARBINE")return false;
      await frame.page().keyboard.press("2");
      await frame.locator("#wname").filter({hasText:/KS-12 PUMP/}).waitFor(budget);
      return true;
    case "91d6ec148314":
      if(mobile)return false;
      await target(frame,"#speed").waitFor({state:"visible",timeout:5000});
      if(Number(await frame.locator("#speed").innerText(budget))!==0)return false;
      await press(frame,"w",()=>frame.waitForFunction(()=>Number(document.querySelector("#speed")?.innerText)>1,null,{timeout:5000}));return true;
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
    case "40d23613bf27":case "a7597db7f759":case "f4df86ff8d70":
      if(mobile)return false;
      if(game.id==="f4df86ff8d70")await press(frame,"Space");
      return speed(frame,"w");
    case "dcbb67c3c4d1":{
      if(mobile)return false;
      const signal=frame.getByText(/^Clinging$/i).first();
      if(await signal.isVisible())return false;
      await press(frame,"Space",()=>signal.waitFor(budget));
      await signal.waitFor({...budget,state:"hidden"});return true;
    }
    case "ea525ea1ee97":{
      if(mobile)return false;
      const objective=frame.getByText(/go to the kitchen|head to the kitchen|walk to the kitchen/i).first();
      if(await objective.isVisible())return false;
      await press(frame,"f");await frame.page().waitForTimeout(350);await press(frame,"f");
      await objective.waitFor(budget);return true;
    }
    case "34ff8537d734":{
      await click(/^Fly$/i);await click(/^Here in the air$/i);await click(/^Plane$/i);
      if(mobile)return false;
      const bank=frame.getByText(/(?:[1-9]\d?|1[0-7]\d)°\s*(?:right|R)\b/i).first();
      if(await bank.isVisible())return false;
      await press(frame,"d",()=>bank.waitFor(budget));return true;
    }
    case "a877a82d3c01":
      if(mobile)return false;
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
      if(mobile)return false;
      await press(frame,"Space");
      await wait(()=>typeof players!=="undefined" && players[0]?.moveInput?.x===0);
      await press(frame,"ArrowRight",()=>wait(()=>players[0]?.moveInput?.x>0));
      await wait(()=>players[0]?.moveInput?.x===0);return true;
    case "899763c321b2":
      if(mobile)return false;
      await click("canvas:visible");
      await wait(()=>typeof player!=="undefined" && player && !player.dashTimer.IsSet());
      await press(frame,"Space",()=>wait(()=>player.dashTimer.IsSet()));return true;
    case "d7f06f2b7cfd":
      if(mobile)return false;
      await wait(()=>typeof titleScreen!=="undefined" && titleScreen);
      await press(frame,"Space");
      await wait(()=>!titleScreen && player?.pos && !player.wasPushingDown);
      await press(frame,"Space",()=>wait(()=>!titleScreen && player.wasPushingDown));
      await wait(()=>!titleScreen && !player.wasPushingDown);
      return true;
    case "b845ba1dff7a":
      if(mobile)return false;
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

async function probe(frame,game,mobile) {
  try {
    const url=frame.url();
    const passed=await check(frame,game,mobile);
    return passed && frame.url()===url && !frame.isDetached()?"confirmed":"unconfirmed";
  } catch {return "unconfirmed";}
}
// Only overrides for catalog entries previously marked desktop-only.
// Membership is insufficient, the current device run must pass as well.
const touchGameplay=new Set(["5792634e6849","973a4e308ee5","554076d38d45","a78044091925","dcd5e1c8caad","35b3b6dcfb42","78c8183ba14d"]);
module.exports={probe,prepareProbe,touchGameplay};
