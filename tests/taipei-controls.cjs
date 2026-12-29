"use strict";
// sc0Vu/Slop Taipei's status is populated during each rendered frame.
// Confirm an Orbit → Walk → Car → Walk switch against that status.
const {subject,safe,pause}=require("./scene-controls.cjs").helpers;
const src="https://sc0vu.github.io/slop-taipei/";
async function probe(f,game,mobile){
  let doc;
  try{
    if(game.id!=="ba5c3ff1aec0"||subject(game)?.url!==src||typeof mobile!=="boolean"||
       !f.parentFrame()||f.url()!==src)return null;
    doc=await f.evaluateHandle(()=>document);
    const guard=async()=>{
      if(f.isDetached()||f.url()!==src||!await doc.evaluate(d=>d===document &&
        !document.querySelector("form,iframe,input,textarea,[contenteditable=true],#loading.failed")))throw Error("route");
      await safe(f,true);
    };
    const ready=mode=>{
      const c=document.querySelector("body > canvas");
      if(!c||c.width<200||c.height<120||!c.checkVisibility({visibilityProperty:true,opacityProperty:true})||
        document.querySelector("#loading:not(.hidden), #fullmap:not([hidden])"))return false;
      const active=document.querySelectorAll("section.modes button[data-mode][aria-pressed=true]");
      if(active.length!==1||active[0].dataset.mode!==mode)return false;
      const status=document.querySelector("#vehicle-status");
      if(mode==="orbit")return !!status && document.getElementById("drive-help")?.hidden;
      return status?.checkVisibility({visibilityProperty:true,opacityProperty:true})&&
        !document.getElementById("drive-help")?.hidden&&
        (mode==="walk"?/^On foot · \d+ km\/h$/:/^Car · \d+ km\/h$/).test(status.innerText.trim());
    };
    await f.waitForFunction(ready,"orbit",{timeout:65000});
    const move=async mode=>{
      await guard();
      const btn=f.locator("section.modes button[type=button][data-mode="+mode+"]");
      if(!await btn.isVisible()||!await btn.evaluate((b,key)=>!b.disabled&&!b.form&&
        !b.closest("a,form,[role=link],[inert],[formaction],[data-url],[data-href],[popovertarget]")&&
        b.innerText.replace(/\s+/g,"")===(key==="walk"?"2Walk":"4Car"),mode))throw Error("control");
      if(mobile)await btn.tap({timeout:7000});else await btn.click({timeout:7000});
      await f.waitForFunction(ready,mode,{timeout:11000});
      await pause(f,650);
      await guard();
      if(!await f.evaluate(ready,mode))throw Error("state");
    };
    await move("walk");await move("car");await move("walk");
    const verb=mobile?"Tap":"Click";
    return {action:verb+" Walk, Car, then Walk.",
      result:"The active mode changed from Orbit to Walk, Car and back to Walk. The speed display switched from On foot to Car and back.",
      controls:verb+" Walk or Car to switch how you explore Taipei."};
  }catch{return null;}finally{await doc?.dispose().catch(()=>{});}
}
module.exports={probe};
