"use strict";
// Run on a fresh Playwright frame. A start button, a lone screenshot or a
// moving background cannot qualify. Check a game-specific response to input.
const {touchHold}=require("./device-probes.cjs");
async function probe(frame,game,mobile){
  const page=frame.page(), id=game.id;
  const delay=ms=>page.waitForTimeout(ms);
  const hud=()=>frame.locator("body").innerText({timeout:6000});
  const visible=(re)=>frame.getByText(re).filter({visible:true}).first();
  const button=(re)=>frame.getByRole("button",{name:re}).first();
  const stick=frame.locator('[class*="joystick" i]:visible,[id*="stick" i]:visible,[class*="stick" i]:visible,[aria-label*="joystick" i]:visible').first();
  const wait=async(fn,arg,timeout=12000)=>{
    const h=await frame.waitForFunction(fn,arg,{timeout,polling:300});
    await h.dispose();return true;
  };
  const see=(re,timeout)=>wait(r=>new RegExp(r,"i").test(document.body.innerText),re.source,timeout);
  const press=async(el,timeout=17000,href=null)=>{
    await el.waitFor({state:"visible",timeout});
    const clean=await el.evaluate((e,url)=>{
      const a=e.closest("a");
      return !e.disabled&&!e.closest("form,[form],input,[contenteditable]")&&
        (!url?!a:a?.href===url&&(!a.target||a.target==="_self"));
    },href,{timeout});
    if(!clean)throw Error("Unexpected control");
    if(mobile)await el.tap({timeout});else await el.click({timeout});
  };
  const key=async(k,held)=>{
    if(mobile)throw Error("Keyboard on touch");
    const host=await frame.frameElement();
    try{await host.focus();}finally{await host.dispose();}
    if(!held)return page.keyboard.press(k,{delay:100});
    await page.keyboard.down(k);
    try{return await held();}finally{await page.keyboard.up(k);}
  };
  let url=frame.url();
  const success=(action,result,touchControls)=>{
    if(frame.isDetached()||frame.url()!==url)return null;
    const controls=mobile?(touchControls||game.touchControls):(game.controls||game.hint);
    return controls?{action,result,controls}:null;
  };
  const launch=async(re)=>{
    const start=visible(re);
    await press(start,38000);
    await start.waitFor({state:"hidden",timeout:28000});
    await frame.locator("canvas:visible").first().waitFor({timeout:23000});
  };
  try{
    if(id==="573e980c10b0"){
      const start=frame.locator("#startBtn");
      if(await start.isVisible())await press(start);
      await frame.locator("#waveN").waitFor({state:"visible",timeout:30000});
      const night=frame.locator("#nvg.on");
      if(await night.count())return null;
      if(mobile)await press(frame.locator("#tNvg"));
      else await frame.locator("#app canvas").first().press("n",{timeout:10000});
      await night.waitFor({state:"attached",timeout:10000});
      return success(mobile?"Tap night vision":"Press N","Night vision activated.","Tap the night vision control to toggle the goggles.");
    }
    if(id==="c81cd424aab1"){
      const destination="https://akwa.jiordiviera.me/jouer/?quality=light";
      if(url==="https://akwa.jiordiviera.me/"){
        const light=button(/^(Light|Léger)$/i);
        if(await light.getAttribute("aria-pressed",{timeout:12000})!=="true")await press(light);
        await wait(u=>Array.from(document.links).some(a=>a.href===u),destination);
        await press(frame.getByRole("link",{name:/^(Play|Jouer)$/i}).first(),16000,destination);
        await frame.waitForURL(destination,{waitUntil:"domcontentloaded",timeout:25000});
        url=frame.url();
      }
      if(url!==destination)return null;
      await see(/\b13\s*m\b/i,42000);
      if(!/taxi driver|chauffeur de taxi/i.test(await hud()))return null;
      const moved=()=>wait(()=>{
        const s=document.body.innerText;
        return /\b(?:[1-9]|1[0-24-9]|[2-9]\d)\s*m\b/i.test(s)&&
          !/\b13\s*m\b|taxi driver|chauffeur de taxi/i.test(s);
      },null,12000);
      if(mobile)await touchHold(frame,stick,moved,[0,-60]);
      else{
        // A nearby taxi can block a straight walk. Try a second direction.
        try{await key("w",moved);}catch(e){
          if(e.name!=="TimeoutError"||!/\b13\s*m\b/i.test(await hud()))return null;
          try{await key("d",moved);}catch(second){
            // V toggles fly-over. Its keyboard hint must actually change.
            if(second.name!=="TimeoutError")return null;
            const aerial=/(?:back to street|return to (?:the )?street|back to ground|exit flyover|exit flight|return to walking|V\s+land|V\s+walk)\b/i;
            const state=await hud();
            if(!/fly over/i.test(state)||aerial.test(state))return null;
            await key("v");
            await see(aerial);
            return success("Press V","The street view changed to flight mode.");
          }
        }
      }
      return success(mobile?"Drag the stick":"Walk from the taxi","The taxi prompt cleared and the 13 m objective distance changed.");
    }
    if(id==="e1430a32a099"){
      await press(frame.locator("#ge"),85000);
      await frame.locator("#ge").waitFor({state:"hidden",timeout:45000});
      const drive=/^(?:3\s*)?Drive(?:\s*3)?$/i;
      const meter=/\b\d+(?:[.,]\d+)?\s*km\s*\/\s*h\b/i;
      await delay(5000);
      const driveButton=button(/^(?:3\s*)?Drive\b/i);
      const driveLabel=visible(drive);
      if(mobile)await driveButton.or(driveLabel).first().waitFor({state:"visible",timeout:37000});
      if(meter.test(await hud()))return null;
      if(mobile){
        await press(await driveButton.isVisible()?driveButton:driveLabel,35000);
      }else await key("3");
      await see(meter,35000);
      return success("Switch from walking to driving","A numeric speedometer appeared.","Tap Explore on foot, then Drive to switch to a car.");
    }
    if(id==="40d23613bf27"){
      const skip=visible(/^Skip$/i);
      if(await skip.isVisible())await press(skip);
      if(!/Scout Rotorcraft/i.test(await hud()))await press(visible(/^Systems$/i),40000);
      await see(/Scout Rotorcraft/i,24000);
      // Verify an actual hardware toggle separately from opening the panel.
      const lights=visible(/^Floodlights(?:\s+OFF)?$/i);
      const before=/floodlights\s*off\b/i;
      if(before.test(await hud())){
        const named=button(/^Floodlights\b/i);
        await press(await named.isVisible()?named:lights);
        await see(/floodlights\s*on\b/i);
        return success("Toggle the rover floodlights","The floodlights changed from off to on.","Open Systems and tap Floodlights to turn the rover lights on.");
      }
      if(/takeoff/i.test(await hud()))return null;
      await press(visible(/^Scout Rotorcraft(?:\s+docked)?$/i));
      await see(/takeoff/i);
      return success("Select Scout Rotorcraft","The Takeoff control appeared.");
    }
    if(id==="e3a013f0e138"&&mobile){
      const reduced=visible(/^Play early with reduced detail$/i);
      if(await reduced.isVisible())await press(reduced);
      await see(/\b15\s*m\b/i,40000);
      await touchHold(frame,stick,()=>wait(()=>{
        const s=document.body.innerText;
        return /\b(?:1[01234]|[5-9])\s*m\b/i.test(s)&&!/\b15\s*m\b/i.test(s);
      },null),[0,-60]);
      return success("Drag the movement stick forward","The passenger distance dropped below 15 m.","Push the movement stick forward to approach the passenger.");
    }
    if(["0edb36d819f1","437cab632505","757edc90a387","8d4664dc526e","a823bd2c501a"].includes(id)){
      const umass=id==="437cab632505",georgetown=id==="757edc90a387";
      await launch(umass?/^(?:\[\s*)?Explore(?:\s*\])?(?:\s*Solo)?$/i:/^Play$/i);
      await see(/\b(?:Bike|Map|Landmarks|Walk|WASD|Powell Library|Jump|Campus|Bunker Hill)\b/i,32000);
      if(!mobile){
        const enter=/Enter\s+Powell Library/i;
        const check=id==="0edb36d819f1"&&!enter.test(await hud());
        if(check&&await key("w",()=>see(enter,6800).catch(()=>false)))
          return success("Walk forward with W","An Enter Powell Library prompt appeared.");
        if(!check)await key("w",()=>delay(2000));
      }
      if(georgetown){
        const running=/\bRun\s*tap to switch/i;
        if(running.test(await hud()))return null;
        await press(visible(/^Walk(?:\s+tap to switch)?$/i));
        await see(running);
        return success("Switch Walk to Run","The movement selector now reads Run.","Tap Play, drag on the left to move and tap Walk to change to Run.");
      }
      if(umass||id==="8d4664dc526e"){
        const bike=visible(/^Bike$/i);
        const initial=await hud();
        if(/\bBike\b/i.test(initial)&&(!mobile||await bike.isVisible())){
          if(mobile)await press(bike);else await key("b");
          const switched=await wait(()=>{
            const text=document.body.innerText;
            return !/\bBike\b/i.test(text)&&/\bWalk\b/i.test(text);
          },null,12000).catch(()=>false);
          if(switched)return success(mobile?"Tap Bike":"Press B","The Walk control replaced Bike.");
        }
      }
      const map=/Buildings\s*\d+|Places\s*\d+|Close map|Resume walk|Fast travel|University Park[\s\S]{0,250}Zoom|Landmarks\s*\d+/i;
      if(map.test(await hud()))return null;
      const menu=button(/^(?:M\s*)?Map(?:\s*M)?$/i);
      if(await menu.isVisible())await press(menu);
      else if(mobile)await press(visible(/^Map(?:\s*M)?$/i));else await key("m");
      await see(map,20000);
      return success("Open Map","The map destinations or navigation controls appeared.",
        id==="a823bd2c501a"?"Tap Play and tap Map to see the streets.":game.touchControls);
    }
    if(id==="7da681e56ba3"){
      await launch(/^进入展馆$/);
      const detail=/作者[：:]|作品介绍|画作详情|关闭详情|退出欣赏/;
      if(detail.test(await hud()))return null;
      const inspect=()=>see(detail,13000);
      if(mobile)await touchHold(frame,stick,inspect,[0,-60]);else await key("w",inspect);
      return success("Walk toward an artwork","The artwork details appeared.");
    }
    if(id==="a877a82d3c01"&&!mobile){
      const gear=/gear\s*[:：]?\s*up\b/i;
      if(!/gear\s*[:：]?\s*down\b/i.test(await hud())||gear.test(await hud()))return null;
      await key("g");
      await see(gear);
      return success("Press G","The gear indicator changed from down to up.");
    }
    if(id==="cbaf088e183e"){
      const play=frame.locator('button[title*="play" i]:visible,[aria-label="Play" i]:visible').first();
      const paused=frame.locator('button[title*="pause" i]:visible,[aria-label="Pause" i]:visible').first();
      if(!await play.isVisible()||await paused.isVisible())return null;
      const date=/\b\d{4}-\d{1,2}-\d{1,2}\b/;
      const initial=(await hud()).match(date)?.[0];
      if(!initial)return null;
      await press(play);
      await paused.waitFor({state:"visible",timeout:8000});
      await wait(prev=>{
        const day=document.body.innerText.match(/\b\d{4}-\d{1,2}-\d{1,2}\b/)?.[0];
        return !!day&&day!==prev;
      },initial);
      return success("Start simulation time","Pause appeared and the simulated date changed.");
    }
  }catch(e){
    console.log("RETRY",id,mobile?"touch":"desktop",e.name);
  }
  return null;
}
module.exports=probe;
module.exports.probe=probe;
