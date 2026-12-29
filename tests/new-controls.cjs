"use strict";
exports.probe=async(f,game,mobile)=>{
 const page=f.page(),wait=n=>page.waitForTimeout(n),verb=mobile?"Tap":"Click";
 const body=async()=>await f.locator("body").innerText({timeout:6000});
 const log=async(tag)=>console.log("TT_UI",game.id,tag,JSON.stringify(await f.evaluate(()=>[document.body.innerText.trim().slice(0,225),[...document.querySelectorAll("button,[role=button]")].filter(e=>e.offsetWidth).slice(0,18).map(e=>[e.id.slice(0,30),(e.innerText||e.getAttribute("aria-label")||"").slice(0,25)])])));
 const hit=async selector=>{const b=f.locator(selector).first(); await b.waitFor({state:"visible",timeout:5500}); if(await b.evaluate(e=>!!e.closest("a,form")||!!e.disabled))throw Error("Not available");
 await (mobile?b.tap({timeout:12000}):b.click({timeout:12000}));await wait(1200);};
 const until=async(check,secs=12)=>{for(let i=0;i<secs;i++){if(await check())return true;await wait(1000)}return false;};
 const visible=async s=>await f.locator(s).first().isVisible();
 try {
 await log("initial");
 if(game.id==="da5b76b72676"){
 await hit("button#play");await wait(4000);await log("start");
 }
 if(game.id==="daae9152e80d"){await hit("button#fly");await wait(11500);await log("flight");}
 if(game.id==="ca55b6416e9b"){
 const title=async()=>await f.locator('#source').innerText();
 if(/anchorage/i.test(await title())){
 await hit("button#next");
 if(await until(async()=>/timber rafts/i.test(await title()))){
 await wait(3200);await log("rafts");
 await hit("button#back");
 if(await until(async()=>/anchorage/i.test(await title()))){
 await wait(2600);await hit("button#next");await wait(4700);
 if(/timber rafts/i.test(await title())&&await visible("canvas")) return {action:verb+" Next, Previous and Next again.",result:"The viewpoint switched from The anchorage to Timber rafts, back to the harbor and out to the rafts again.",controls:verb+" the arrows to change viewpoints."};
 }}
 }}
 if(game.id==="960df9af5540"){
 const speed=async()=>Number((await body()).match(/(\d+)\s*km\s*\/?\s*h/i)?.[1]);
 await hit("#enter-city");await wait(12900);await log("city");
 if(await until(async()=>await speed()===0,10)){
 if(mobile)await hit("#cruise");else await page.keyboard.press("f");
 await log("cruise");
 if(await until(async()=>{let k=await speed();return k>1&&k<250},18)){
 let k=await speed();await log("moving");
 if(k>1&&k<250)return {action:mobile?"Choose Drive in Stockholm, then tap Cruise.":"Choose Drive in Stockholm, then press F.",result:"The speedometer rose from zero to "+k+" km/h.",controls:mobile?"Choose Drive in Stockholm and tap Cruise.":"Choose Drive in Stockholm. Press F to cruise or use WASD."};
 }
 }
 }
 if(game.id==="c25f64856258"){
 if(!/long pool/i.test(await body())){
 await hit("button#trail");await log("trail");
 if(/long pool/i.test(await body())){
 const target=f.getByRole('button',{name:/^visit long pool$/i}).first();
 if(await target.isVisible()&&!(await target.evaluate(b=>!!b.closest('a,form')))){
 await (mobile?target.tap({timeout:8500}):target.click({timeout:8500}));await wait(6300);await log("pool");
 if(!/trail sketch/i.test(await body())&&/long pool/i.test(await body()))return {action:verb+" Trail notes, then Visit Long Pool.",result:"The trail map closed and the birdwatching view moved to Long Pool.",controls:verb+" Trail notes to choose a stop. Drag to look around."};
 }else return {action:verb+" Trail notes.",result:"The trail map opened with Long Pool marked.",controls:verb+" Trail notes for the marsh map. Drag to look around."};
 }}}

 if(game.id==="b4b2fe8d7757"){
 const choose=async name=>{const b=f.getByRole("button",{name}).first();if(await b.isVisible()&&!await b.evaluate(e=>!!e.closest("a,form"))){await (mobile?b.tap({timeout:9500}):b.click({timeout:9500}));await wait(2100);return true}};
 await choose(/^not now$/i);await log("lobby");
 if(await choose(/^practice$/i)){await wait(7800);await log("practice");
 if(await choose(/^next spot$/i)){await wait(3100);await log("spot");}
 }
 }
 if(game.id==="22bbb999fca2"){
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