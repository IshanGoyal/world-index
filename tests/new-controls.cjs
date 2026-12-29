"use strict";
exports.probe=async(f,game,mobile,capture)=>{
 const page=f.page(),wait=n=>page.waitForTimeout(n),verb=mobile?"Tap":"Click";
 const body=async()=>await f.locator("body").innerText({timeout:24000});
 const log=async(tag)=>console.log("TT_UI",game.id,tag,JSON.stringify(await f.evaluate(()=>[document.body.innerText.trim().slice(0,225),[...document.querySelectorAll("button,[role=button]")].filter(e=>e.offsetWidth).slice(0,18).map(e=>[e.id.slice(0,30),(e.innerText||e.getAttribute("aria-label")||"").slice(0,25)])])));
 const hit=async selector=>{const b=f.locator(selector).first(); await b.waitFor({state:"visible",timeout:18000}); if(await b.evaluate(e=>!!e.closest("a,form")||!!e.disabled))throw Error("Not available");
 await (mobile?b.tap({timeout:30000}):b.click({timeout:30000}));await wait(1200);};
 const until=async(check,secs=12)=>{for(let i=0;i<secs;i++){if(await check())return true;await wait(1000)}return false;};
 const visible=async s=>await f.locator(s).first().isVisible();
 try {
 await log("initial");
 const choose=async name=>{const b=f.getByRole("button",{name}).first();if(await b.isVisible()&&!await b.evaluate(e=>!!e.closest("a,form"))){await (mobile?b.tap({timeout:9700}):b.click({timeout:9700}));await wait(2000);return true}};
 if(game.id==="b4b2fe8d7757"){
 await choose(/^not now$/i);
 if(!await choose(/^practice$/i))return;
 await choose(/^next\s*[→›]?$/i);await log("next");
 if(!await choose(/^play ball$/i))return;
 await wait(12000);await log("court");
 if(!await visible("canvas")||/pick your player/i.test(await body()))return;
 await capture();
 const changed=await choose(/^next spot$/i);
 if(changed){await wait(3200);await log("spot");}
 if(mobile){const shot=f.getByRole("button",{name:/^(shoot|shot|hold to shoot)$/i}).first();if(await shot.isVisible())await shot.tap({timeout:4200});}
 else {await page.keyboard.down("Space");await wait(670);await page.keyboard.up("Space");}
 await wait(1800);await log("shot");
 if(changed&&await visible("canvas")&& !/choose a court|pick your player/i.test(await body()))
 return {action:"Choose Practice, Next and Play Ball, then "+verb.toLowerCase()+" Next spot.",result:"The practice court opened and the player moved to a new shooting position.",controls:"Choose Practice, Next and Play Ball. "+verb+" Next spot to move."};
 }
 if(game.id==="da5b76b72676"){
 await hit("button#play");await wait(3200);
 if(!/送往阿妹茶樓/.test(await body())||!await visible("#go"))return;
 await hit("button#go"); await wait(5900);await log("run");
 const s=await body();
 if(await visible("#go")||!await visible("canvas"))return;
 const distance=async()=>Number((await body()).match(/(\d+)\s*m\b/i)?.[1]);
 const start=await distance();
 if(!start||start>99)return;
 if(!await until(async()=>{const d=await distance();return d>0&&d<start;},45))return;
 if(mobile){await hit("#jump");}else await page.keyboard.press("Space");
 await wait(3100);await log("jump");let end=await distance();
 if(end>0&&end<start&&!await visible("#go")){
 return {action:verb+" the two gold buttons to start the first delivery.",result:"The cat ran uphill toward the tea house. The distance remaining fell from "+start+" to "+end+" meters.",controls:mobile?"Tap the two gold buttons, then swipe to switch lanes or jump.":"Click the two gold buttons to start the delivery. Use the arrows to switch lanes."};
 }}
 if(game.id==="daae9152e80d"){
 await hit("button#fly");await wait(8500);await log("flying");const mode=async()=>await f.locator("#switch").innerText();
 if(/walk/i.test(await mode())&&await visible("canvas")){
 await hit("button#switch");
 if(await until(async()=>/fly/i.test(await mode()),12)){
 await wait(3200);await log("walk");
 await hit("button#switch");
 if(await until(async()=>/walk/i.test(await mode()),12)){
 await wait(3600);await log("return");
 return {action:verb+" Fly, switch to Walk, then switch back to Fly.",result:"The view changed from the aerial camera to ground level and back. The mode button changed with each switch.",controls:verb+" Fly or Walk, then drag to look around."};
 }}
 }}
 if(game.id==="ca55b6416e9b"){
 if(await choose(/^the tide trap$/i)){
 await wait(3700);await log("game");
 if(await choose(/^(play|start|begin|start game|play game|let.s play)$/i)){await wait(2000);await log("tide");}
 }
 }
 if(game.id==="960df9af5540"){
 const speed=async()=>Number((await body()).match(/(\d+)\s*km\s*\/?\s*h/i)?.[1]);
 await hit("#enter-city");await wait(40200);await log("city");
 if(await until(async()=>await speed()===0&&!/preparing shaders|drawing street view|adding traffic/i.test(await body()),24)){
 if(mobile)await hit("#tach");else await page.keyboard.press("f");
 await log("cruise");
 if(await until(async()=>{let k=await speed();return k>1&&k<250},34)){
 let k=await speed();await log("moving");
 if(k>1&&k<250)return {action:mobile?"Choose Drive in Stockholm, then tap Cruise.":"Choose Drive in Stockholm, then press F.",result:"The speedometer rose from zero to "+k+" km/h.",controls:mobile?"Choose Drive in Stockholm and tap Cruise.":"Choose Drive in Stockholm. Press F to cruise or use WASD."};
 }
 }
 }

 if(game.id==="c25f64856258"){
 if(!/long pool/i.test(await body())){
 await hit("button#trail");await wait(2200);await log("trail");
 if(/long pool/i.test(await body())&&await visible("canvas")){
 return {action:verb+" Trail notes.",result:"A trail map showed Long Pool and the walking stops next to the marsh.",controls:verb+" Trail notes to pick a stop. Drag to look around."};
 }}}
 if(game.id==="22bbb999fca2"){
 await until(async()=>!(await body()).includes("Preparing the temple"),35);
 const title=async()=>await f.locator("#info").evaluate(e=>e.getAttribute("aria-label")||e.innerText);
 const init=await title();await hit("button#next");
 await wait(8500);let n=await title();await log("next");console.log("TT_PROBE",game.id,JSON.stringify([init,n]));
 if(init&&n&&init!==n){await hit("button#prev");await wait(7200);
 if(await title()===init&&await visible("canvas")){
 return {action:verb+" Next viewpoint, then Previous viewpoint.",result:"The viewpoint switched from "+init.slice(0,45)+" to "+n.slice(0,45)+" and returned to the original view.",controls:verb+" the arrows to move between temple viewpoints."};
 }}
 }
 }catch(e){console.log("TT_PROBE",game.id,e.name,e.message.slice(0,110))}
};