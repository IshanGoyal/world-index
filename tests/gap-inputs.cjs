"use strict";
// Seven approved public creator routes only. The release player provides
// the same sandbox and permissions as a direct #world link.
const touchGameplay=new Set(["a16ee7a62ec1","9da46753e5fd","27700db72d06","e3a013f0e138"]);
const prepareProbe=async()=>{};
async function exercise(f,g,mobile){
 const p=f.page(), sleep=ms=>p.waitForTimeout(ms), metrics={id:g.id};
 const wait=async(test,arg=null,ms=24000)=>{await f.waitForFunction(test,arg,{timeout:ms,polling:420});return true};
 const body=()=>f.locator('body').innerText({timeout:12000});
 const ready=async()=>f.url().split('#')[0]===g.hostedUrl&&await f.evaluate(()=>![...document.querySelectorAll('input[type=password],input[type=email],form input:not([type=hidden])')].some(e=>e.offsetWidth&&e.offsetHeight&&e.checkVisibility({opacityProperty:true,visibilityProperty:true}))&&!/sign in|accept terms|verification required|verify you are human|access denied|captcha|failed to start/i.test(document.body.innerText));
 const hit=async (name,selector='button,[role=button]',timeout=17000)=>{
  const until=Date.now()+timeout;
  while(Date.now()<until){
   if(!await ready())throw Error("unavailable");
   const pos=await f.locator(selector).evaluateAll((els,rule)=>els.findIndex(e=>{
     if(e.closest("a,form,[contenteditable]")||e.form||e.disabled)return false;
     const r=e.getBoundingClientRect();if(!r.width||!r.height||!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return false;
     return [e.innerText,e.getAttribute('aria-label'),e.getAttribute('title'),e.id].some(x=>x&&RegExp(rule,'i').test(x.trim().replace(/\s+/g,' ')));
   }),name.source);
   if(pos!==-1){
    const el=f.locator(selector).nth(pos);const b=await el.boundingBox();if(!b||f.url().split('#')[0]!==g.hostedUrl)return false;
    if(mobile)await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);else await p.mouse.click(b.x+b.width/2,b.y+b.height/2);
    return true
   }
   await sleep(500)
  }
  return false
 };
 const focus=async()=>{const host=await f.frameElement();try{await host.focus()}finally{await host.dispose()}};
 const key=async k=>{if(mobile)throw Error("touch only");await focus();await p.keyboard.press(k,{delay:130})};
 const hold=async(k,until)=>{if(mobile)throw Error("touch only");await focus();await p.keyboard.down(k);try{return await until()}finally{await p.keyboard.up(k)}};
 const finger=async(el,until,dx=0,dy=0)=>{
  if(!mobile||!await ready())return false;
  const b=await el.boundingBox({timeout:15000});if(!b||!await el.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&!e.closest('a,form')}))return false;
  const sess=await p.context().newCDPSession(p),x=b.x+b.width/2,y=b.y+b.height/2;
  const send=(type,points)=>sess.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  try{await send('touchStart',[{x,y}]);if(dx||dy)for(let i=1;i<=6;i++){await sleep(85);await send('touchMove',[{x:x+dx*i/6,y:y+dy*i/6}])}
     return await until()
  }finally{await send('touchEnd',[]).catch(()=>{});await sess.detach().catch(()=>{})}
 };
 const read=async()=>await f.evaluate(()=>[...document.querySelectorAll('button,[role=button],[id*="stick" i],[id*="joy" i]')].filter(n=>n.offsetWidth>0&&n.offsetHeight>0).slice(0,40).map(n=>[n.id,n.ariaLabel||n.title||"",n.innerText].map(v=>String(v).replace(/[^a-zA-Z0-9 -]/g," ").trim().slice(0,28)).join('/')));
 try{
  metrics.phase='ready';if(!await ready())return false;
  switch(g.id){
   case "9da46753e5fd":{
    const flying=()=>[...document.querySelectorAll('button')].some(n=>n.offsetWidth>0&&[n.ariaLabel,n.title,n.innerText].some(v=>/^(?:Land|Biplane|Loop|Roll)\b/i.test(v||'')));
    if(await f.evaluate(flying))return false;
    metrics.phase='flight';
    if(mobile){if(!await hit(/^Fly a plane|^planeBtn$/i,"button#planeBtn"))return false}else await key('p');
    await wait(flying);metrics.phase='biplane controls';return true;
   }
   case "3cea76e8b96a":{
    metrics.phase='sticker';
    if(!await hit(/View sticker/i))return false;
    await sleep(1000);
    const peel=f.locator('canvas:visible').first();
    const removed=()=>/REMOVED\s*[1-9]\d*%/i.test(document.body.innerText)||(/\b0?1\D{1,8}60\b/.test(document.querySelector('#album')?.innerText||'')&&/Next item/i.test(document.body.innerText));
    metrics.before=await f.locator('#album').innerText();if(!/\b0+\D{1,8}60\b/.test(metrics.before))return false;
    if(await f.evaluate(removed))return false;
    const b=await peel.boundingBox({timeout:8000});if(!b||!await ready())return false;
    const xy=(u,v)=>[b.x+u*b.width,b.y+v*b.height];
    if(!await peel.evaluate(e=>{const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width*.62,b.y+b.height*.43))}))return false;
    metrics.phase='peel';
    await p.mouse.move(...xy(.62,.43));await p.mouse.down();
    try{await p.mouse.move(...xy(.28,.76),{steps:10})}finally{await p.mouse.up()}
    await wait(removed);metrics.album=await f.locator("#album").innerText();metrics.amount=(await body()).match(/REMOVED\s*[1-9]\d*%/i)?.[0];return true
   }
   case "a16ee7a62ec1":{
    await sleep(5600);
    metrics.phase='enter';
    await wait(()=>document.querySelector("#action")?.offsetWidth>0,null,46000);
    if(!await hit(/^(?:Get in|Enter|Drive|action)/i,'#action',14000))return false;
    metrics.phase='accelerate';
    await wait(()=>document.querySelector('#speed')?.offsetWidth>0&&document.querySelector('#km')?.innerText==='0');
    const moving=()=>wait(()=>Number(document.querySelector('#km')?.innerText)>0);
    const moved=mobile?await finger(f.locator('#go'),moving):await hold('w',moving);
    metrics.kmh=await f.locator('#km').innerText();return moved
   }
   case "27700db72d06":{
    metrics.phase='begin';
    if(!await hit(/^Begin preparations/))return false;
    await sleep(1900);metrics.phase='practice';
    if(mobile){if(!await hit(/^(?:3\s*)?Practice\b/))return false}else await key('3');
    await wait(()=>/simulated boss health|strike/i.test(document.body.innerText));
    metrics.phase='attack';if(/direct hit/i.test(await body()))return false;
    for(let i=0;i<3;i++){
     if(mobile){if(!await hit(/^(?:Space\s*)?Strike\b/))return false}else await key('Space');
     await sleep(550);if(/direct hit/i.test(await body()))return true
    }
    return await wait(()=>/direct hit/i.test(document.body.innerText));
   }
   case "d968ef881ffb":{
    metrics.phase='journey';
    if(!await hit(/^Start journey$/))return false;
    await wait(()=>/Talk.*Mira/i.test(document.body.innerText),null,40000);
    metrics.phase='talk';if(/After the shift|\+\s*4 coins/i.test(await body()))return false;
    await key("e");return await wait(()=>/After the shift|\+\s*4 coins/i.test(document.body.innerText));
   }
   case "dc5cdf16edc7":{
    metrics.phase='let go';if(!await hit(/^Let go$/))await key("Space");
    await wait(()=>Number(document.querySelector('#rAlt')?.innerText)>=1,null,39500);
    const px=()=>f.evaluate(()=>window.__ln.app.game.x);
    metrics.phase='right';metrics.x0=await px();
    await hold("d",()=>wait(x=>window.__ln.app.game.x>x+.4,metrics.x0,33000));metrics.x1=await px();
    metrics.phase='left';await hold("a",()=>wait(x=>window.__ln.app.game.x<x-.4,metrics.x1,33000));metrics.x2=await px();return true;
   }
   case "e3a013f0e138":{
    metrics.phase='street';await hit(/^Play early with reduced detail/,undefined,8500);
    await wait(()=>/\b15\s*m\b/i.test(document.body.innerText));
    const stick=f.locator('[id*=joystick i]:visible,[class*=joystick i]:visible,[id*=thumbstick i]:visible,[id*=movePad i]:visible').first();
    metrics.phase='walk';if(!await stick.isVisible())return false;
    return await finger(stick,()=>wait(()=>/\b(?:1[01234]|[5-9])\s*m\b/i.test(document.body.innerText)&&!/\b15\s*m\b/i.test(document.body.innerText)),0,-57)
   }
  }
 }finally{
  metrics.address=f.url().split("#")[0]===g.hostedUrl;metrics.labels=await read().catch(()=>[]);
  console.log('HUD',JSON.stringify(metrics));
 }
}
async function probe(f,g,mobile,onError){
 try{if(await exercise(f,g,mobile)&&f.url().split('#')[0]===g.hostedUrl)return 'confirmed'}catch(e){onError(e)}
 return 'unconfirmed'
}
module.exports={probe,prepareProbe,touchGameplay};
