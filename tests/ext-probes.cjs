"use strict";
// Follow the December 27 gameplay audit. Recheck the exact creator address,
// a live control and a title-specific in-game response on this device.
// No change in pixels, loading state or menu alone is a pass.
const games = new Map([
  ["de995caae043", {url:"https://merkato-minibus.netlify.app/", vehicle:"minibus", title:"Merkato Minibus"}],
  ["7e90bf79e382", {url:"https://contactnasriimen-ctrl.github.io/berlin-life-3d/", title:"Berlin Life 3D"}],
  ["d6199010485a", {url:"https://drivemycity.vercel.app/", vehicle:"vehicle", title:"Dahod Drive"}],
  ["a3171f949037", {url:"https://mattias800.github.io/minigta/", title:"Grand Theft Göteborg"}],
  ["e4b6f8ba5cf7", {url:"https://khokana.live/", title:"Khokana Village Atlas"}],
  ["c24c0c2aa014", {url:"https://cameronhauverreeves.github.io/rocky-top-walkabout-play/", title:"Rocky Top Walkabout"}],
  ["94b7cd72e87e", {url:"https://vibecityy.vercel.app", title:"Vibe City"}],
  ["19068000e4eb", {url:"https://aapla-latur.web.app", vehicle:"rickshaw", title:"GTA Latur"}],
  ["978b23c25878", {url:"https://davidshang93.github.io/luoyang-city/", title:"Luoyang City"}],
  ["53ac7d8265f4", {url:"https://mcgillsimulator.com/", title:"McGill Simulator"}],
  ["b025500c294d", {url:"https://marcelpetrick.github.io/trudering-open-world/", title:"Trudering open world"}],
  ["36f09e08a4dd", {url:"https://robertboy18.github.io/caltech-explorer/", title:"Caltech Explorer"}],
  ["8b6ee0adc725", {url:"https://mikky-a.github.io/penza-taxi/", vehicle:"taxi", title:"Penza Taxi"}],
  ["a89d3d475979", {url:"https://upennsim.com/", title:"Penn Simulator"}],
  ["1475643dfd6a", {url:"https://providencia.pedro-bahamondes.com/", vehicle:"car", title:"Paseo Providencia"}],
  ["302c9c35d3fc", {url:"https://phytonking.github.io/dawg-daze/", title:"Dawg Daze"}],
  ["f85957b38ad8", {url:"https://agoeldi.com/alpenrush/", title:"Alpenrush"}],
  ["e62865ac2b9b", {url:"https://subotica.pavliukov.com/", title:"Subotica 3D Explorer"}],
  ["90554bbf6b21", {url:"https://gta-udaipur-amber.vercel.app", title:"GTA Udaipur"}],
  ["9decb6a08423", {url:"https://harpreetsahota204.github.io/xmas_game/", vehicle:"sleigh", title:"Santa Sleigh Delivery"}],
  ["8d40365c8f71", {url:"https://sunwake-the-last-light.openai.chatgpt.site/", vehicle:"boat", title:"Sunwake"}],
  ["7d22b5252f1c", {url:"https://ta.bomajosiah.com/", title:"Terra Africana"}],
  ["fc9df8efceec", {url:"https://redline.aryaajitnair.chatgpt.site/", vehicle:"car", title:"REDLINE: Shinkai Nights"}],
  ["a5f326a79f07", {url:"https://mbz-horizon.netlify.app/", vehicle:"car", title:"MBZ Horizon"}],
  ["fb86c4e484f8", {url:"https://an.ma/gethu/play/", title:"Gethu Theru Auto III"}],
  ["372c27acf127", {url:"https://aymn74.github.io/riyadh-360/", vehicle:"car", title:"Riyadh 360"}],
  ["5691341cf20c", {url:"https://nkgta.0sk.ar", title:"NK GTA"}],
  ["8d519dad6689", {url:"https://treycausey.github.io/slop-seattle/", vehicle:"helicopter", title:"Slop Seattle"}],
  ["a05538112662", {url:"https://play-times-table.netlify.app/", title:"Times Table"}],
  ["8f53bacb52ca", {url:"https://frostline-coral.vercel.app/", title:"Frostline"}],
  ["9ed33174b730", {url:"https://flxrnc.github.io/the-floor-is-lava/", title:"The Floor Is Lava"}],
  ["a651daac9d49", {url:"https://playkolkata.site/", vehicle:"rickshaw", title:"Play Kolkata"}],
  ["ad94235d4b1f", {url:"https://inkstaid.github.io/dust-and-lead/", title:"Dust & Lead"}],
  ["90cc0756c607", {url:"https://moonlight-mischief-jack-1102.lively-rhea-3581.chatgpt.site/", title:"Moonlight Mischief"}],
  ["35e33f9adb11", {url:"https://dirtline.pages.dev/", vehicle:"motorcycle", title:"Dirtline"}],
  ["054d06aac140", {url:"https://toltecs101.github.io/dead-ronin/play/", title:"Dead Ronin"}],
  ["42485e6a5165", {url:"https://hihihi-starship-cards.yyd3356533.chatgpt.site/play/", title:"Starship Cards"}],
  ["9ecca1056d03", {url:"https://apex-ocean.gbonjack.chatgpt.site/", title:"APEX"}],
  ["5e95ea682596", {url:"https://dumbluck.pages.dev/", title:"Dumb Luck"}],
  ["47405379ee9a", {url:"https://shadow-protocolnt23.vercel.app/", title:"Shadow Protocol"}],
  ["e3cc09811c2c", {url:"https://game-live.unseenseven.com/", vehicle:"flying disc", title:"Sunfall: The One World"}],
  ["e64ce7920d83", {url:"https://kim0.github.io/ppong/", title:"Plasma Pong"}],
  ["d800aed5007a", {url:"https://ttak-stop.web.app/", title:"Ttak Stop"}],
  ["23830bca57f3", {url:"https://crashterra.vercel.app/", title:"Crashterra: Last Survivor"}],
  ["2060157afa1c", {url:"https://guerradelcentavo.com/", vehicle:"bus", title:"Guerra del Centavo"}],
  ["81c55882048f", {url:"https://boss-ko.pages.dev/", title:"Boss KO!"}],
  ["271b31f767ed", {url:"https://juniorvazprof-lgtm.github.io/Miniplanet/mini-planet.html", title:"Little Planet 3D"}],
  ["8724d18e9b56", {url:"https://ridecambridge.com/", vehicle:"bike", title:"Ride Around Cambridge"}],
  ["9645f6f202f6", {url:"https://sunset-clash.vercel.app/", title:"Sunset Clash"}],
  ["180ed8a25da3", {url:"https://tirri-rush.pages.dev/", vehicle:"rickshaw", title:"Tirri Rush"}],
  ["43a0ca99b6de", {url:"https://bench-portal.pages.dev/games/pixel-art-sunken-temple-diorama/", title:"Jungle Cenote Temple"}],
  ["43e6cece379b", {url:"https://aikautau.work/labs/sorato/play/", title:"Sorato"}],
]);

const timeout=1500;
const start=/^(?:start shift|click to play|tap to play|play arcade|start game|start playing|start driving|free roam|free flight|start flight|start race|play|start|begin|explore|walk|on foot|enter|travel|drive|ride|enter world|explore now|start mission|enter campus|start walking|explore on foot|take flight|walk the campus|walk around|free play|play game|new game|play now|play solo|single player|start run|jogar|iniciar|jugar|iniciar juego|empezar|empezar juego|начать игру|свободная езда|начать|играть|开始探索|开始游戏|歩行|开始|開始|スタート|시작하기|시작)[! →›»]*$/i;
const forbidden=node=>!!node.closest("a,form,input,textarea,select,[form],[contenteditable=true],[role=link]")||node.disabled||!!node.form;
async function tap(el,mobile){
  if(!await el.isVisible()||await el.evaluate(forbidden))return false;
  if(mobile)await el.tap({timeout});else await el.click({timeout});
  return true;
}
async function keys(frame,list,check){
  const keyboard=frame.page().keyboard;
  const host=await frame.frameElement();
  try{await host.focus();}finally{await host.dispose();}
  const unsafe=()=>frame.evaluate(activates=>!!document.activeElement?.closest("a,input,form,select,textarea,[contenteditable=true]"+(activates?",button,[role=button]":"")),list.includes("Space")||list.includes("Enter"));
  if(await unsafe()){
    const canvas=frame.locator("canvas:visible").first();
    if(!await canvas.isVisible()||await canvas.evaluate(forbidden))return null;
    await canvas.focus({timeout});
    if(await unsafe())return null;
  }
  const down=[];
  try{
    for(const k of list){await keyboard.down(k);down.push(k);}
    return await check();
  }finally{for(const k of down.reverse())await keyboard.up(k);}
}
async function holdTouch(frame,el,stick,check){
  if(!await el.isVisible()||await el.evaluate(forbidden))return null;
  if(!await el.evaluate(node=>{
    const b=node.getBoundingClientRect();
    const target=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
    return !!target&&node.contains(target)&&!target.closest("a,form,input,textarea,select,[form],[contenteditable=true],[role=link]");
  }))return null;
  const box=await el.boundingBox({timeout});
  if(!box)return null;
  const page=frame.page(),session=await page.context().newCDPSession(page);
  const x=Math.round(box.x+box.width/2),y=Math.round(box.y+box.height/2);
  const send=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  try{
    await send("touchStart",[{x,y}]);
    if(stick)for(let n=1;n<=6;n++)await send("touchMove",[{x,y:y-n*Math.min(9,box.height/13)}]);
    return await check();
  }finally{try{await send("touchEnd",[]);}finally{await session.detach();}}
}
const joystick='[id*="joystick" i],[class*="joystick" i],[class*="joy-pad" i],[id*="left-stick" i],[id*="joybase" i],[id*="joy-base" i],[id*="joy-zone" i],[class*="joy-base" i],[class*="joypad" i],[class*="move-stick" i],[class*="virtual-stick" i]';
async function stickControl(frame){
  for(const el of (await frame.locator(joystick).all()).slice(0,10)){
    const b=await el.boundingBox({timeout});
    if(b&&b.width>=55&&b.width<=235&&b.height>=55&&b.height<=235)return el;
  }
}
const controls=[
  [/^pedal$/i,"Pedal"],[/^go$/i,"GO"],[/^gas$/i,"Gas"],[/^(accelerate|accelerator)$/i,"the accelerator"],
  [/^throttle$/i,"Throttle"],[/^(forward|move forward|↑|▲)$/i,"the forward button"],
  [/^(acelerar|acelerador)$/i,"the accelerator"]
];
async function accelerator(frame){
  for(const [pattern,label] of controls){
    for(const el of [frame.getByRole("button",{name:pattern}).first(),frame.getByText(pattern).first()]){
      if(await el.isVisible()&&!await el.evaluate(forbidden))return [el,label];
    }
  }
  const gas=frame.locator('#gas:visible,#accelerate:visible,#btnGas:visible,#throttle:visible,[data-action="accelerate"]:visible,[data-key="w"]:visible,[data-key="ArrowUp"]:visible').first();
  if(await gas.isVisible())return [gas,"the accelerator"];
}

const launches={
  de995caae043:/^start shift\b/i,"94b7cd72e87e":/^press enter to play$/i,"53ac7d8265f4":/^enter campus\b/i,
  "8b6ee0adc725":/^начать смену/iu,a89d3d475979:/^solo\b/i,"90554bbf6b21":/^new game\b/i,
  "8d40365c8f71":/^carry the light\b/i,a5f326a79f07:/^free roam\b/i,
  "8f53bacb52ca":/^(free ride|downhill)\b/i,a651daac9d49:/^start free drive\b/i,
  "90cc0756c607":/^let the mischief begin\b/i,"9ecca1056d03":/^begin dive\b/i,
  e3cc09811c2c:/^enter the world\b/i,e64ce7920d83:/^play arcade\b/i,
  "23830bca57f3":/^start game\b/i,"2060157afa1c":/^¡?arranque!?$/i,
  "8724d18e9b56":/^(start riding|ride)\b/i,"9645f6f202f6":/^arcade\b/i,
  "180ed8a25da3":/^(close|got it)$/i,"43e6cece379b":/^explore\b/i
};
async function prepare(frame,id,mobile){
  const wait=ms=>frame.page().waitForTimeout(ms),pattern=launches[id];
  if(!mobile&&await frame.getByText(/^press (?:the )?(?:enter|return) (?:key )?to (?:start|play|begin|enter)/i).first().isVisible()){
    await keys(frame,["Enter"],()=>wait(110));await wait(1800);return;
  }
  if(!mobile&&id==="ad94235d4b1f"){
    await keys(frame,["Space"],()=>wait(110));await wait(1400);return;
  }
  if(id==="8d519dad6689"||id==="19068000e4eb")return; // already driving
  if(id==="180ed8a25da3"){
    for(const label of [/^close$/i,/^got it$/i]){
      if(await tap(frame.getByRole("button",{name:label}).first(),mobile))await wait(950);
    }
    return;
  }
  const candidates=pattern?[frame.getByRole("button",{name:pattern}).first(),frame.getByText(pattern).first()]:[];
  candidates.push(frame.getByRole("button",{name:start}).first());
  for(const el of candidates){
    if(await tap(el,mobile)){await wait(2000);return;}
  }
}
async function measureDrive(frame,game,mobile){
  const {vehicle,title}=game,page=frame.page();
  // Hold against a stable speed reading. Ignore unrelated or stale UI
  // and only accept changes to the same gauge in the same units.
  const gauge=()=>frame.evaluate(()=>{
    const text=document.body.innerText.slice(0,8000).replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632).replace(/[\u200e\u200f\u061c]/g,"");
    const readings=[...text.matchAll(/(?:^|[^\d.,\-])(\d{1,4}(?:[.,]\d+)?)\s*(km\/?h|kph|mph|m\/s|knots|км\/?ч|كم\s*\/\s*س(?:اعة)?)(?!\p{L})/giu)];
    if(readings.length)return readings.map(m=>({v:Number(m[1].replace(",",".")),unit:m[2].toLowerCase()}));
    for(const el of document.querySelectorAll('#speed,#speedValue,#speed-value,#speedNum,#speed-num,#hudSpeed,.speed-value,.speed-num,[data-hud="speed"]')){
      if(!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
      const value=el.innerText?.trim();
      if(/^\d{1,4}$/.test(value))return [{v:+value,unit:""}];
    }
    return [];
  });
  const expected=title==="Guerra del Centavo"?43:0;
  const initial=r=>r.findIndex(x=>Math.abs(x.v-expected)<=1);
  let a=await gauge();
  for(let n=0;n<8&&initial(a)<0;n++){await page.waitForTimeout(480);a=await gauge();}
  const slot=initial(a);
  if(slot<0)return null;
  await page.waitForTimeout(500);
  const before=(await gauge())[slot];
  if(!before||a[slot].unit!==before.unit||Math.abs(a[slot].v-before.v)>1||Math.abs(before.v-expected)>1)return null;
  const change=async()=>{
    for(let n=0;n<12;n++){
      await page.waitForTimeout(300);
      const x=(await gauge())[slot];
      if(!x||x.unit!==before.unit)return null;
      const min=title==="Ride Around Cambridge"?1:title==="Guerra del Centavo"?6:2;
      if(x.v<Math.max(a[slot].v,before.v)+min)continue;
      await page.waitForTimeout(240);
      const y=(await gauge())[slot];
      if(y?.unit===x.unit&&y.v>=x.v)
        return "The "+vehicle+" accelerated from "+before.v+" to "+y.v+(y.unit?" "+y.unit:"")+" on the speed display.";
    }
    return null;
  };
  let result,command;
  if(mobile){
    const gas=await accelerator(frame);
    if(gas){
      result=await holdTouch(frame,gas[0],false,change);command="hold "+gas[1];
    }else{
      const stick=await stickControl(frame);
      if(!stick)return null;
      result=await holdTouch(frame,stick,true,change);command="push the touch stick forward";
    }
  }else{
    result=await keys(frame,["w","ArrowUp"],change);command="hold W and Up Arrow";
  }
  return result?{action:"In "+title+", "+command+".",result,controls:command[0].toUpperCase()+command.slice(1)+" to accelerate the "+vehicle+"."}:null;
}
async function score(frame,id,mobile){
  const page=frame.page(),wait=ms=>page.waitForTimeout(ms);
  const points=()=>frame.evaluate((coins)=>{
    const m=document.body.innerText.match(/(?:^|\b)(?:score|points|coins|점수)\s*[:×x]?\s*(\d{1,7})\b/i);
    if(m&&!coins)return +m[1];
    if(coins){const coin=document.body.innerText.match(/\bcoins?\s*[×x:]?\s*(\d{1,5})\b/i);if(coin)return +coin[1];}
    for(const el of document.querySelectorAll(coins?"#coins":"#score,#scoreValue,#score-value,[data-hud='score']")){
      if(el.getClientRects().length&&/^\d{1,7}$/.test(el.innerText?.trim()))return +el.innerText;
    }
    return null;
  },id==="a05538112662");
  const before=await points();
  if(before!==0)return null;
  let action,controls;
  if(id==="d800aed5007a"||id==="81c55882048f"){
    const canvas=frame.locator("canvas:visible").first();
    for(let n=0;n<2;n++){
      if(mobile){if(!await tap(canvas,true))return null;}
      else await keys(frame,["Space"],()=>wait(90));
      await wait(470);
    }
    const verb=id==="d800aed5007a"?"stop the moving marker":"punch the opponent";
    action=mobile?"Tapped the game canvas twice.":"Pressed Space twice.";
    controls=(mobile?"Tap the center":"Press Space")+" to "+verb+".";
  }else{
    const coins=id==="a05538112662";
    if(mobile){
      if(coins)return null;
      const stick=await stickControl(frame);if(!stick)return null;
      await holdTouch(frame,stick,true,()=>wait(1750));
      controls="Push the stick forward to catch pumpkins.";
    }else{
      await keys(frame,coins?["d","ArrowRight"]:["w","ArrowUp"],()=>wait(1750));
      controls=coins?"Hold D and Right Arrow to collect coins.":"Hold W and Up Arrow to catch pumpkins.";
    }
    action=controls;
  }
  const after=await points();
  return after>before?{action,result:"The "+(id==="a05538112662"?"coin count":"score")+" increased from "+before+" to "+after+".",controls}:null;
}

// A walking game must show actual player displacement, beyond two idle
// samples. Only follow the game's own explicit world/player coordinates
// or an on-screen player marker, never generic canvas or camera motion.
async function displacement(frame,id,mobile) {
  const sample=()=>frame.evaluate(()=>{
    const out={};
    const p=typeof player==="object"&&player||window.player;
    const entries=[p,window.game?.player,window.state?.player,window.avatar,window.playerMesh,window.playerGroup];
    entries.forEach((item,i)=>{
      if(!item||item.nodeType)return;
      const pt=item.position||item.pos||item;
      if(Number.isFinite(pt.x)&&Number.isFinite(pt.z??pt.y))out[i]=[pt.x,pt.z??pt.y];
    });
    const marker=document.querySelector("#playerMarker,#player-marker,#playerDot,#player-dot,#miniPlayer,#minimap-player,.minimap .player,.player-marker,.player-dot");
    if(marker?.checkVisibility({opacityProperty:true,visibilityProperty:true})){
      const box=marker.getBoundingClientRect();
      if(box.width>0&&box.height>0&&box.width<80&&box.height<80&&box.top>=0&&box.left>=0&&box.right<=innerWidth&&box.bottom<=innerHeight)
        out.marker=[box.left,box.top];
    }
    return out;
  });
  const wait=ms=>frame.page().waitForTimeout(ms);
  const start=await sample();await wait(510);const rest=await sample();
  const distance=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1]):Infinity;
  const options=Object.keys(start).filter(k=>distance(start[k],rest[k])<.001);
  if(!options.length)return null;
  const observe=async()=>{
    await wait(660);const mid=await sample();
    await wait(820);const end=await sample();
    for(const k of options){
      if(!mid[k]||!end[k])continue;
      const threshold=k==="marker"?2:.03;
      const d1=distance(rest[k],mid[k]),d2=distance(rest[k],end[k]);
      if(d1>=threshold&&d2>d1+threshold&&d2<10000){
        const subject=k==="marker"?"map marker":"in-game position";
        return "The player's "+subject+" stayed stationary before input, then moved "+d1.toFixed(2)+" and "+d2.toFixed(2)+(k==="marker"?" pixels":" game units")+" from the start.";
      }
    }
    return null;
  };
  let result,controls;
  if(mobile){
    const stick=await stickControl(frame);
    if(!stick)return null;
    result=await holdTouch(frame,stick,true,observe);
    controls="Push the touch stick up to move forward.";
  }else{
    const right=id==="ad94235d4b1f"||id==="9645f6f202f6";
    result=await keys(frame,right?["d","ArrowRight"]:["w","ArrowUp"],observe);
    controls=right?"Hold D and Right Arrow to move right.":"Hold W and Up Arrow to move forward.";
  }
  return result?{action:"In "+games.get(id).title+", "+controls[0].toLowerCase()+controls.slice(1),result,controls}:null;
}
async function perform(frame,id,mobile){
  const game=games.get(id);
  await prepare(frame,id,mobile);
  if(game.vehicle)return measureDrive(frame,game,mobile);
  if(["d800aed5007a","81c55882048f","90cc0756c607","a05538112662"].includes(id))return score(frame,id,mobile);
  const text=()=>frame.locator("body").innerText({timeout});
  const wait=ms=>frame.page().waitForTimeout(ms);
  if(id==="7d22b5252f1c"&&!mobile){
    const before=await text();
    if(!/Great Zimbabwe/i.test(before))return null;
    const oldHeading=await frame.getByRole("heading",{name:/Great Zimbabwe/i}).first().isVisible();
    if(!oldHeading&&/Pyramids of Mero/i.test(before))return null;
    await keys(frame,["ArrowRight"],()=>wait(140));await wait(950);
    const after=await text();
    const newHeading=await frame.getByRole("heading",{name:/Pyramids of Mero/i}).first().isVisible();
    return ((oldHeading&&newHeading&&!await frame.getByRole("heading",{name:/Great Zimbabwe/i}).first().isVisible())||(/Pyramids of Mero/i.test(after)&&!/Great Zimbabwe/i.test(after)))?
      {action:"Pressed Right Arrow at Great Zimbabwe.",result:"The exhibit changed to the Pyramids of Meroë.",controls:"Use Right Arrow to visit the next exhibit."}:null;
  }
  if(id==="b025500c294d"){
    const plane=frame.getByText(/^(plane|fly|airplane)$/i).first();
    if(/airspeed/i.test(await text())||!await tap(plane,mobile))return null;
    await wait(850);
    return /airspeed/i.test(await text())?{action:"Selected the plane.",result:"The flight controls appeared with an airspeed gauge.",controls:"Select the plane to switch to flight."}:null;
  }
  if(id==="9ed33174b730"&&!mobile){
    const zero=/(?:time|timer)\s*[: ]*\s*0+(?:[:.]0+)+\b/i;
    if(!zero.test(await text()))return null;
    await wait(550);if(!zero.test(await text()))return null;
    await keys(frame,["w","ArrowUp"],()=>wait(1500));
    return /(?:time|timer)\s*[: ]*\s*0*[:.]?[1-9]\d*/i.test(await text())?
      {action:"Held W and Up Arrow.",result:"The run timer advanced from a stationary zero.",controls:"Hold W and Up Arrow to start your run."}:null;
  }
  return displacement(frame,id,mobile);
}
async function probe(frame,game,mobile){
  try{
    if(!games.has(game.id)||typeof mobile!=="boolean")return null;
    const url=frame.url();
    if(new URL(games.get(game.id).url).href!==url)return null;
    const doc=await frame.evaluateHandle(()=>document);
    try{
      const result=await perform(frame,game.id,mobile);
      if(!result||frame.isDetached()||frame.url()!==url||!await doc.evaluate(d=>document===d))return null;
      return result;
    }finally{await doc.dispose();}
  }catch{return null;}
}
module.exports={probe};
