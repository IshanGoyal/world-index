"use strict";
// Test code only. Bound each action to a reviewed game. Playwright sends
// real taps on touch and never substitutes a mouse or keyboard for them.
// A launch, animation, URL change or image alone is never a control pass.
const budget={timeout:3100};
const starts={
  "c81cd424aab1":/^Play$/i,"78bda92a7b2b":/^(Start|Begin shift|Start shift)$/i,
  "dcbb67c3c4d1":/^Start(?: race)?$/i,"e3a013f0e138":/^Play early with reduced detail$/i,
  "0edb36d819f1":/^Play$/i,"dcd5e1c8caad":"#play","973a4e308ee5":"#goBtn",
  "521b762c406f":/^Play$/i,"437cab632505":/^Explore Solo$/i,
  "a823bd2c501a":/^Play$/i,"8d4664dc526e":/^Play$/i,
  "27700db72d06":/^Begin preparations$/i,"757edc90a387":/^Play$/i,
  "19db5f93604c":/^Ride$/i,"ad68fceb7beb":/^Start riding$/i,"ec06ea8e9719":/^Free flight$/i,
  "7da681e56ba3":".start","b34a5e54cfd5":"#startScreen","acc26c5ac5f7":/^Start$/i,
  "80da6175ed3d":/^Play$/i,"b76b7276fa0e":/^Start engine$/i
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
      const badge=frame.locator("#pilot-badge strong"),old=await badge.textContent(budget);
      if(!/^(Pro|Junior)$/.test(old))return false;
      await click('#shortcuts button[data-action="pilot"]');
      await badge.filter({hasText:old==="Pro"?/^Junior$/:/^Pro$/}).waitFor(budget);return true;
    }
    case "hong-kong":
      if(await frame.locator("#nvg.on").count())return false;
      if(mobile)await click("#tNvg");
      else await frame.page().keyboard.press("n");
      await frame.locator("#nvg.on").waitFor({...budget,state:"attached"});return true;
  }
  await prepareProbe(frame,game,mobile);
  switch(game.id){
    case "973a4e308ee5":
      await visible("#inspect");
      return toggle("#inspect","aria-expanded");
    case "dcd5e1c8caad":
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
      await visible("#speed");
      if(Number(await frame.locator("#speed").innerText(budget))!==0)return false;
      await press(frame,"w",()=>wait(()=>Number(document.querySelector("#speed")?.innerText)>1));return true;
    case "01a1f2ed759f":
      if(mobile)return false;
      await wait(()=>typeof players!=="undefined" && players[0]?.moveInput?.x===0);
      await press(frame,"ArrowRight",()=>wait(()=>players[0]?.moveInput?.x>0));
      await wait(()=>players[0]?.moveInput?.x===0);return true;
    case "899763c321b2":
      if(mobile)return false;
      await wait(()=>typeof player!=="undefined" && player && !player.dashTimer.IsSet());
      await press(frame,"Space",()=>wait(()=>player.dashTimer.IsSet()));return true;
    case "d7f06f2b7cfd":
      if(mobile)return false;
      await wait(()=>typeof titleScreen!=="undefined" && titleScreen);
      await press(frame,"Space");
      await wait(()=>!titleScreen && player?.pos);return true;
    case "b845ba1dff7a":
      if(mobile)return false;
      await wait(()=>typeof titleScreenMode!=="undefined" && titleScreenMode);
      await press(frame,"Space");
      if(await frame.evaluate(()=>!!titleScreenMode))await press(frame,"Space");
      await wait(()=>!titleScreenMode && startCountdown>0);return true;
  }
  const spec=commands[game.id];
  if(!spec)return false;
  const [cmd,response,key]=spec;
  const match=frame.getByText(response).first();
  if(await match.isVisible())return false;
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
module.exports={probe,prepareProbe};
