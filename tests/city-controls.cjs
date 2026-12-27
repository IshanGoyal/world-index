"use strict";
// Several city tours share a navigation control and separate live telemetry.
// Verify the rendered scene, the mode and the instrument label in both
// directions. No internal mode setter or synthetic DOM event is used.
async function probe(frame,game,mobile){
 const page=frame.page(),url=new URL(game.hostedUrl||game.url).href;
 const delay=n=>page.waitForTimeout(n);
 if(frame.url()!==url || frame===page.mainFrame())return null;
 let doc;
 try{
   if(!await frame.locator("button#mode-person[data-mode=person]").count()||
      !await frame.locator("button#mode-car[data-mode=car]").count())return null;
   doc=await frame.evaluateHandle(()=>document);
   const guard=async()=>frame.url()===url && await doc.evaluate(d=>d===document &&
       !document.querySelector('input[type=email],input[type=password],form[action*=login]') &&
       !/(?:accept|agree to) (?:our |the )?terms|confirm your age|age verification|sign in to play|connect (?:your )?wallet/i.test(document.body.innerText));
   if(!await guard())return null;
   await frame.waitForFunction(()=>{
     const view=[...document.querySelectorAll("canvas")].find(n=>n.width>200&&n.height>120&&n.getBoundingClientRect().width>180);
     const overlay=document.querySelector("#loading-overlay");
     return view && (!overlay|| !overlay.checkVisibility({opacityProperty:true,visibilityProperty:true})||
       getComputedStyle(overlay).pointerEvents==="none"&&Number(getComputedStyle(overlay).opacity)<.08);
   },null,{timeout:44000});
   const state=()=>frame.evaluate(()=>{
     const current=document.querySelector('button[data-mode].active,button[data-mode][aria-pressed=true]');
     return {mode:current?.dataset.mode,label:document.querySelector("#hud-active-mode")?.textContent?.trim(),
       camera:document.querySelector("#hud-active-camera")?.textContent?.trim(),location:document.querySelector("#hud-location")?.textContent?.trim()};
   });
   const move=async name=>{
     const btn=frame.locator("button#mode-"+name+"[data-mode="+name+"]").first();
     if(!await guard()||!await btn.isVisible()||!await btn.evaluate(el=>!el.disabled&&!el.form&&!el.closest("a,form,[role=link],[inert]")))return;
     if(mobile)await btn.tap({timeout:4000});else await btn.click({timeout:4000});
     await frame.waitForFunction(n=>document.querySelector("button#mode-"+n)?.matches(".active,[aria-pressed=true]"),name,{timeout:6200});
     await delay(550);
     const x=await state();
     return x.mode===name&&x.label&&await guard()?x:null;
   };
   const initial=await state();
   const a=initial.mode==="person"?"person":"car",b=a==="person"?"car":"person";
   const from=initial.mode===a?initial:await move(a);
   if(!from?.label)return null;
   const mid=await move(b);
   if(!mid?.label||mid.label===from.label)return null;
   const end=await move(a);
   if(!end || end.label!==from.label || !await guard())return null;
   const how=mobile?"Tap":"Select";
   return {action:how+" the "+b+" icon, then the "+a+" icon.",
     result:"The player switched from "+a+" to "+b+" and back. The separate vehicle instrument label changed and returned with each switch.",
     controls:how+" the person or car icon to switch between walking and driving."};
 }catch{return null;}finally{if(doc)await doc.dispose().catch(()=>{});}
}
module.exports={probe};
