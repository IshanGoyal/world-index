"use strict";
const sources={
 "c33678000d11":"https://dev1niscool.github.io/harvard-simulator/",
 "36f09e08a4dd":"https://robertboy18.github.io/caltech-explorer/"
};
async function probe(f,game,mobile) {
  let doc;
  try {
    const url=sources[game.id],p=f.page();
    if(mobile||!url||f.url()!==url||!f.parentFrame()||url!==(game.hostedUrl||game.url)||game.unconfirmed||game.interstitial||game.contentAdvisory)return;
    const harvard=game.id==="c33678000d11";
    doc=await f.evaluateHandle(()=>document);
    const guard=async()=>{
     if(f.isDetached()||f.url()!==url||!await doc.evaluate(d=>d===document&&!document.hidden&&!!document.body &&
     !document.querySelector('input[type=password],input[type=email],form[action*=login]')&&
     ![...document.querySelectorAll('form,input:not([type=hidden]):not([type=range]),textarea,select,[contenteditable=true],[role=textbox],dialog[open]')].some(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length)&&
     !/sign in to|register to|log in to|accept (?:our|the)|privacy policy|allow location|connect (?:your )?wallet|enter your|verify age|age verification|cookie policy|confirm your/i.test(document.body.innerText)))throw Error("guard");
    };
    const wait=async(fn,ms=21000)=>{
      const end=Date.now()+ms;
      while(Date.now()<end){await guard();if(await fn())return;await p.waitForTimeout(410)}
      throw Error("state");
    };
    const click=async el=>{
      await guard();
      if(!await el.evaluate(n=>n.matches("button")&&!n.form&&!n.closest("a,form,[form],[role=link],[inert],[disabled]")))throw Error("button");
      await el.click({timeout:11000});
    };
    const scene=async()=>f.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>c.width>=160&&c.height>=90&&c.getBoundingClientRect().width>=250&&c.checkVisibility({opacityProperty:true,visibilityProperty:true})));
    if(harvard){
      const play=f.locator('button.play-game[data-walk=yard]'),fly=f.locator('#walk button[data-quick-mode=fly]');
      await wait(()=>play.isVisible(),48000);
      if(!/^play\b/i.test((await play.innerText()).trim()))return;
      await click(play);
      const state=async active=>await scene()&&!await play.isVisible()&&await fly.isVisible()&&
        await fly.getAttribute("aria-pressed")===String(active)&&await f.locator('#lift-controls').evaluate((n,a)=>n.hidden!==a,active)&&
        (await f.locator("#mode-label").innerText()).trim().toUpperCase().startsWith(active?"FLY":"WALK");
      await wait(()=>state(false),62000);
      for(const a of [true,false]){await click(fly);await wait(()=>state(a));await p.waitForTimeout(450)}
      await guard();
      return {action:"Play from Harvard Yard and select Fly twice.",result:"The movement label changed from Walk to Fly and back. The lift controls were enabled only during flight.",controls:"Select Play, then click Fly to take off or land."};
    }
    const isMode=async n=>await scene()&&await f.evaluate(n=>{
      const modes=[...document.querySelectorAll('.mode')],lift=document.querySelector('#lift');
      return modes.length>=2&&modes[n].getAttribute("aria-pressed")==="true"&&modes[1-n].getAttribute("aria-pressed")==="false"&&
        modes[n].classList.contains('selected')&&lift?.style.visibility===(n?"visible":"hidden")&&!document.querySelector('#loading');
    },n);
    await wait(()=>isMode(1),65000);
    let h=await f.frameElement();try{await h.focus()}finally{await h.dispose()}
    for(const mode of [0,1]){
      await guard();
      if(!await f.evaluate(()=>document.hasFocus()&&!document.activeElement?.closest('button,a,form,input,[contenteditable],textarea,select')))return;
      await p.keyboard.press(mode?"Digit2":"Digit1",{delay:160});await wait(()=>isMode(mode));await p.waitForTimeout(650)
    }
    await guard();return {action:"Press 1 to walk, then 2 to fly.",result:"The selected mode changed to Walk and back to Fly. The lift control switched off and back on.",controls:"Press 1 to walk or 2 to fly."};
  }catch{return null}finally{await doc?.dispose().catch(()=>{})}
}
module.exports={probe};
