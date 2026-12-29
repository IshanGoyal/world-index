"use strict";
exports.probe=async(f,game,mobile)=>{
 const page=f.page(),wait=n=>page.waitForTimeout(n);
 const click=async(re)=>{ const loc=f.getByRole('button',{name:re}).first(); if(!await loc.isVisible())return false;
 if(await loc.evaluate(e=>!!e.closest('a,form')))return false;
 await (mobile?loc.tap({timeout:3200}):loc.click({timeout:3200}));await wait(950);return true;};
 const body=async()=>await f.locator("body").innerText({timeout:5000});
 if(game.id==="da5b76b72676")await click(/^開始送件$/);
 if(game.id==="daae9152e80d")await click(/^(free flight|free fly|自由空撮)$/i);
 if(game.id==="960df9af5540"){
 const speed=async()=>Number((await body()).match(/(\d+)\s*km\/h/i)?.[1]);
 if(await speed()===0 && await click(/^(start cruise|cruise|start cruising)$/i)){
 for(let i=0;i<10;i++){await wait(1100);let k=await speed();if(k>1&&k<250)return {action:(mobile?"Tap":"Click")+" the cruise button from rest.",result:"The speed display rose from zero to "+k+" km/h.",controls:(mobile?"Tap":"Click")+" the cruise button to drive."};}
 }}
 if(game.id==="c25f64856258"){
 const re=/long pool/i;if(!re.test(await body())){
 const tapped=mobile?await click(/^map(?:\s*\(?M\)?)?$/i):(await page.keyboard.press('m'),true);
 await wait(1600); if(tapped&&re.test(await body()))return {action:mobile?"Tap Map.":"Press M.",result:"The marsh map opened with Long Pool marked.",controls:mobile?"Tap Map to explore the marsh.":"Press M for the marsh map."};
 }}
};