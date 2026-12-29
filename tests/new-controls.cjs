exports.probe=async(f,game,mobile,cover)=>{
 const i=game.i,page=f.page(),pause=ms=>page.waitForTimeout(ms);
 const ok=async()=>!f.isDetached()&&f.url()===game.url&&await f.evaluate(()=>!document.querySelector("input[type=password],input[type=email],form[action*=login]")&&!/sign in to (play|start)|accept all cookies|enter your (name|age)|confirm your age|I agree to|allow location|purchase now|subscribe now/i.test(document.body.innerText.slice(0,2400)));
 const obs=async(tag,shot=false)=>{if(!await ok())throw Error("route"); const s=await f.evaluate(()=>document.body.innerText.replace(/\s+/g," ").slice(0,490));console.log("STAGE",i,tag,JSON.stringify(s));if(shot)await cover(page,game.id,"S"+tag+"_").catch(()=>{});return s};
 const press=async spec=>{if(!await ok())return false;
 const el=(typeof spec==="string"?f.locator("button#"+spec):f.getByRole("button",{name:spec})).first();
 if(!await el.isVisible()||!await el.isEnabled()||!await el.evaluate(e=>!e.closest("a,form,input,[formaction],[role=link],[data-href]")&&!e.form&&!/download|pay now|buy|save|share|account|login|copy|subscribe|sign in/i.test(e.innerText)))return false;
 try{await (mobile?el.tap({timeout:4500}):el.click({timeout:4500}));return true}catch{return false}};
 const start={5:["free"],37:["go"],3:["enter","ride"],4:["play"],7:["begin"],8:[/^explore the tide$/i],9:["start"],16:[/^Грати/],17:[/^start driving$/i],18:["early-race"],19:[/^enter the square$/i],22:["go"],24:[/^Go to the car hire desk$/i],26:[/^Explore Singapore$/i],32:[/^Small map/i,/^Start flying$/i],33:[/^Open it on this phone$/i,/^Enter$/i],34:["go"],35:["go"],38:["go"],41:[/^Start race$/i],44:[/^PLAY\s*→?$/i]};
 if(!await ok())return;
 let changed=false;
 for(const spec of start[i]||[]){if(await press(spec)){changed=true;console.log("DID",i,String(spec));await pause(4200)}}
 if(changed)await obs(1,true);
 const seq={
  45:["air","air"],29:["btnView","btnView"],27:[/^1850 Ottoman$/i,/^2026 Today$/i],
  31:[/^Yodobashi Camera$/i,/^Clock plaza$/i],
  35:[/^Baguio Cathedral$/i,/^City Hall$/i],
  36:["time","time"],
  39:["fly","walk"],
  26:[/^Night$/i,/^Day$/i],
  8:[/^Next checkpoint$/i,/^Previous checkpoint$/i],
 };
 if(seq[i]){
 const responses=[];
 for(let k=0;k<2;k++){let btn=seq[i][k];if(!await press(btn))break;console.log("DID",i,String(btn));await pause(3600);responses.push(await obs(2+k,true))}
 if(i===27&&responses.length===2&&/Ottoman Chios/i.test(responses[0])&&/(Chios today|modern Chios|today.s Chios)/i.test(responses[1]))return {action:"Select 1850 Ottoman, then 2026 Today.",result:"The view changed from Ottoman Chios to the modern town.",controls:"Select a year to change eras. Drag to look around."};
 }
 if(!mobile&&[0,3,4,5,7,9,13,17,18,19,22,25,28,29,32,33,34,35,37,38,41,44].includes(i)){
   const s=await obs("b");const key=i===7?"Space":"w";
   const focus=await f.evaluate(()=>!document.activeElement.closest('input,form,textarea,a,select,[contenteditable=true]')&&document.hasFocus()&&!!document.querySelector("canvas"));
   if(focus&&await ok()){
    await page.keyboard.down(key);try{await pause(2300);const a=await obs(4,true);await pause(2100);const b=await obs(5,true);
    const speed=t=>Number(t.match(/(\d+(?:[.,]\d+)?)\s*(?:km\/h|kph|mph|kmh)\b/i)?.[1]?.replace(",",".")||0);
    if(/\b0\s*(?:km\/h|kph|mph|kmh)\b/i.test(s)&&speed(a)>0&&speed(b)>speed(a)&&speed(b)<350)return {action:"Hold W from rest.",result:"Speed rose from 0 to "+speed(a)+" and then "+speed(b)+" on the speedometer.",controls:"Hold W to accelerate."}
    }finally{await page.keyboard.up(key)}
   }
 }
 if(changed)await obs(6,false);
};