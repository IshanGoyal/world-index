"use strict";
// Isolated credentialless harness only. The generic entry screen rejects
// selects and checkboxes. This public viewer displays quality and weather
// controls. Touch only its named Pause and Time of day buttons.
const {subject,safe,pause}=require("./scene-controls.cjs").helpers;
const {response}=require("./city-camera.cjs");
const src="https://bench-portal.pages.dev/games/pixel-art-sunken-temple-diorama/";
const options={timeout:7000};
const golden="Golden Jungle",night="Torchlight Midnight Rain";
async function probe(f,game,mobile) {
  let doc;
  try {
    if(game.id!=="43a0ca99b6de" || game.name!=="Jungle Cenote Temple" ||
       subject(game)?.url!==src || typeof mobile!=="boolean" || !f.parentFrame() || f.url()!==src)return null;
    const host=await f.frameElement();
    if(!await host.evaluate((el,url)=>el.src===url&&el.hasAttribute("credentialless")&&
       el.hasAttribute("sandbox")&&el.sandbox.contains("allow-scripts")&&
       [...el.sandbox].every(k=>["allow-scripts","allow-same-origin","allow-pointer-lock"].includes(k)),src))return null;
    const scene=f.locator("section.viewer #viewport canvas#world");
    await scene.waitFor({state:"visible",timeout:14000});
    doc=await f.evaluateHandle(()=>document);
    const state=async()=>{
      if(f.isDetached()||f.url()!==src||!await doc.evaluate(d=>d===document))throw Error("route");
      await safe(f,true);
      const s=await f.evaluate(()=>{
        const one=q=>document.querySelectorAll(q).length===1?document.querySelector(q):null;
        const day=one("fieldset.env button.preset[data-mode='1']");
        const night=one("fieldset.env button.preset[data-mode='2']");
        const rain=one("input#rain[type=checkbox][role=switch]");
        const play=one("button#play");
        const canvas=one("canvas#world");
        if(!day||!night||!play||!rain||!canvas||canvas.width<160||canvas.height<90||
           document.querySelector('form,button[form],a[href],iframe,dialog[open],textarea,[contenteditable=true],input:not(#timeline[type=range],#bayer[type=range],#rain[type=checkbox]),select:not(#res)'))return;
        if(day.innerText.trim()!=="Golden Jungle" || night.innerText.trim()!=="Torchlight Midnight Rain")return;
        const yes=n=>n.getAttribute("aria-pressed")==="true";
        if(yes(day)===yes(night)||yes(night)!==rain.checked)return;
        return {active:yes(play),label:(rain.checked?night:day).innerText.trim()};
      });
      if(!s)throw Error("viewer");
      return s;
    };
    const click=async name=>{
      const button=f.getByRole("button",{name,exact:true});
      await state();
      if(!await button.evaluate((b,n)=>b.matches(n==="Pause auto showcase"?"button#play":"fieldset.env button.preset")&&
         !b.disabled&&!b.form&&!b.closest("a,[role=link],[inert],[formaction],[data-url],[data-href],[data-link],[popovertarget]"),name,options))throw Error("button");
      if(mobile)await button.tap(options);else await button.click(options);
      await pause(f,1400);
    };
    const shot=async label=>{
      const before=await state();
      if(before.active||before.label!==label)throw Error("mode");
      const png=await scene.screenshot({type:"png",timeout:16500});
      const pixels=await f.page().evaluate(async data=>{
        const raw=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
        const img=await createImageBitmap(new Blob([raw],{type:"image/png"}));
        const c=document.createElement("canvas");c.width=64;c.height=48;
        const ctx=c.getContext("2d");
        ctx.drawImage(img,img.width*.1,img.height*.1,img.width*.8,img.height*.8,0,0,64,48);img.close();
        const p=ctx.getImageData(0,0,64,48).data,out=[];
        for(let i=0;i<p.length;i+=4)out.push((p[i]+2*p[i+1]+p[i+2])>>2);
        return out;
      },png.toString("base64"));
      const after=await state();
      if(after.active||after.label!==label)throw Error("mode");
      return {label,pixels};
    };
    await pause(f,4600);
    const initial=await state();
    if(!initial.active||initial.label!==golden)return null;
    await click("Pause auto showcase");
    const a=await shot(golden);await pause(f,1100);
    const b=await shot(golden);
    await click(night);
    const c=await shot(night);
    await click(golden);
    const d=await shot(golden);
    const count=response(a,b,c,d);
    if(!count)return null;
    const verb=mobile?"Tap":"Click";
    return {action:verb+" Pause, Torchlight Midnight Rain, then Golden Jungle.",
      result:"The rain switch turned on and off. "+count+" of 12 scene regions changed with the weather and returned to daylight.",
      controls:verb+" Torchlight Midnight Rain or Golden Jungle to change the weather."};
  }catch{return null;}finally{await doc?.dispose().catch(()=>{});}
}
module.exports={probe};
