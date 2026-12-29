"use strict";
// One attempt per title in verify-playable.cjs, inside the existing restricted frame.
// Confirm exact on-screen gameplay outcomes before the caller samples rendered pixels.
const games={
 "36f09e08a4dd":"https://robertboy18.github.io/caltech-explorer/",
 "c24c0c2aa014":"https://cameronhauverreeves.github.io/rocky-top-walkabout-play/",
 "271b31f767ed":"https://juniorvazprof-lgtm.github.io/Miniplanet/mini-planet.html",
 "054d06aac140":"https://toltecs101.github.io/dead-ronin/play/",
 "302c9c35d3fc":"https://phytonking.github.io/dawg-daze/",
 "5691341cf20c":"https://nkgta.0sk.ar/",
 "5c6072b4d952":"https://nickjturner.github.io/ChicagoStreets/",
 "372c27acf127":"https://aymn74.github.io/riyadh-360/",
 "89a604c802f4":"https://anoushahwasif.github.io/islamabad-open-world/",
 "1475643dfd6a":"https://providencia.pedro-bahamondes.com/",
 "19068000e4eb":"https://aapla-latur.web.app/",
 "b025500c294d":"https://marcelpetrick.github.io/trudering-open-world/",
 "437cab632505":"https://www.umasssimulator.com/",
 "8d4664dc526e":"https://penn-state-simulator.vercel.app/",
 "757edc90a387":"https://georgetownsimulator.netlify.app/",
 "81c55882048f":"https://boss-ko.pages.dev/",
 "d800aed5007a":"https://ttak-stop.web.app/"
};
const desktopOnly=new Set(["89a604c802f4","1475643dfd6a","19068000e4eb","b025500c294d","437cab632505","8d4664dc526e"]);
const touchOnly=new Set(["5691341cf20c","5c6072b4d952","372c27acf127"]);
const skip="a,form,[form],input,select,textarea,[contenteditable]:not([contenteditable=false]),[role=link],[role=textbox],[inert],iframe";
const timeout=4500;
function speedPair(xs){
 if(xs.length<3||xs[0]!==0||xs[1]!==0)return null;
 let first=null;
 for(const n of xs.slice(2)){
   if(!Number.isFinite(n)||n<0||n>500)return null;
   if(first!==null&&n>first)return [first,n];
   if(n>0&&first===null)first=n;
 }
 return null;
}
async function probe(f,game,mobile){
 const id=game.id, url=games[id],p=f.page();
 if(!url||typeof mobile!=="boolean"||mobile&&desktopOnly.has(id)||!mobile&&touchOnly.has(id)||
    !game.url||new URL(game.hostedUrl||game.url).href!==url||f===p.mainFrame()||f.url()!==url||
    game.contentAdvisory||game.interstitial||game.unconfirmed||game.status&&game.status!=="published")return null;
 const delay=n=>p.waitForTimeout(n),loc=s=>f.locator(s).first();
 let doc;
 const until=async (fn,ms=7000)=>{
   const end=Date.now()+ms;
   do {const r=await fn();if(r)return r;await delay(320)}while(Date.now()<end);
   return null;
 };
 const visible=el=>el.isVisible();
 const guard=async()=>{
   if(f.isDetached()||f.url()!==url||!await doc.evaluate((d,skip)=>{
     if(d!==document||document.hidden||!document.body||document.activeElement?.closest(skip))return false;
     if(/(?:verify|confirm|enter) your (?:name|age|email)|(?:accept|agree to).{0,24}(?:terms|privacy)|(?:sign in|log in|register) to (?:play|start|continue)|purchase required|connect (?:your )?wallet|age verification/i.test(document.body.innerText))return false;
     return ![...document.querySelectorAll('input[type=email],input[type=password],input[type=text],input:not([type]),textarea,[role=textbox]')].some(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length);
   },skip))throw Error("Unavailable");
 };
 const hud=()=>f.locator("body").innerText({timeout});
 const scene=()=>f.evaluate(()=>[...document.querySelectorAll("canvas")].some(c=>{
   const r=c.getBoundingClientRect();
   return r.width>=145&&r.height>=88&&c.width>=160&&c.height>=90&&c.checkVisibility({opacityProperty:true,visibilityProperty:true})&&r.top<innerHeight&&r.left<innerWidth&&r.bottom>0&&r.right>0;
 }));
 const target=async(el,rx=.5,ry=.5)=>{
   await guard();
   if(!await until(async()=>await visible(el)&&await el.evaluate((n,{rx,ry,skip})=>{
     const b=n.getBoundingClientRect(),hit=document.elementFromPoint(b.x+b.width*rx,b.y+b.height*ry);
     return !!hit&&n.contains(hit)&&!n.disabled&&!n.form&&!hit.closest(skip);
   },{rx,ry,skip},{timeout}),13000))throw Error("Guarded");
   await guard();
   const b=await el.boundingBox({timeout});
   if(!b)throw Error("No hit target");
   return b;
 };
 const click=async el=>{
   await target(el);if(mobile)await el.tap({timeout});else await el.click({timeout});
 };
 const key=async (k,hold)=>{
   if(mobile)throw Error("No keyboard on touch");
   const host=await f.frameElement();
   try{await host.focus()}finally{await host.dispose()}
   await guard();
   if(!await f.evaluate(()=>document.hasFocus()))throw Error("No focus");
   if(!hold)return p.keyboard.press(k,{delay:120});
   await p.keyboard.down(k);
   try{return await hold()}finally{await p.keyboard.up(k)}
 };
 const touch=async(el,x,y,dy,fn)=>{
   if(!mobile)return null;
   const b=await target(el,x,y);if(dy)await target(el,x,y+dy);
   const point=t=>({x:Math.round(b.x+b.width*x),y:Math.round(b.y+b.height*(y+dy*t))});
   const s=await p.context().newCDPSession(p);
   const send=(type,touchPoints)=>s.send("Input.dispatchTouchEvent",{type,touchPoints});
   try{
     await send("touchStart",[point(0)]);
     if(dy)for(let i=1;i<=6;i++){await send("touchMove",[point(i/6)]);await delay(46)}
     return await fn();
   }finally{await send("touchEnd",[]).catch(()=>{});await s.detach()}
 };
 const button=name=>f.getByRole("button",{name}).first();
 const proof=async(action,result,controls)=>{
   await guard();if(!await scene())return null;
   return {action,result,controls};
 };
 try{
   doc=await f.evaluateHandle(()=>document);
   await guard();
   if(id==="36f09e08a4dd"){
     const mode=n=>loc('#modes button[data-mode="'+n+'"]');
     const selected=async n=>await visible(mode(n))&&
       await mode(n).getAttribute("aria-pressed",{timeout})==="true"&&
       await mode(1-n).getAttribute("aria-pressed",{timeout})==="false"&&
       await loc("#lift").evaluate((el,fly)=>el.style.visibility===(fly?"visible":"hidden"),n,{timeout})&&
       (!mobile||await visible(loc('#lift button[aria-label="Fly up"]'))===!!n);
     if(!await until(async()=>await scene()&&await selected(1),35000))return null;
     for(const n of [0,1]){
       await click(mode(n));
       if(!await until(()=>selected(n),8500))return null;
       await delay(600);
     }
     const cmd=mobile?"Tap":"Click";
     return await proof(cmd+" Walk, then Fly.","The selected mode changed to Walk and back to Fly, disabling and restoring flight controls.",cmd+" Walk to land or Fly to take off.");
   }
   if(id==="c24c0c2aa014"){
     const enter=loc("#explore-button"),map=loc("#map-button"),route=loc("#active-route"),dialog=loc("#map-dialog"),go=loc("#map-neyland");
     if(!await until(()=>visible(enter),42000))return null;
     await click(enter);
     if(!await until(async()=>!await visible(enter)&&await visible(map)&&!await visible(route)&&await scene(),24000))return null;
     await click(map);
     if(!await until(async()=>await visible(dialog)&&await visible(go)))return null;
     await go.scrollIntoViewIfNeeded({timeout});
     await click(go);
     if(!await until(async()=>!await visible(dialog)&&await visible(route)&&
       /Hodges to Neyland/.test(await loc("#route-title").innerText({timeout}))&&
       /Follow Pedestrian Walkway.*\d{2,4} m left/.test(await loc("#route-status").innerText({timeout})),11000))return null;
     await click(loc("#end-route"));
     if(!await until(async()=>!await visible(route)&&!await visible(dialog)))return null;
     return await proof("Choose Free roam and start the Hodges to Neyland walk on the campus map, then end the route.","The guidance displayed directions along Pedestrian Walkway and the distance remaining, then disappeared when the walk ended.","Choose Free roam, open Map and select Walk Hodges to Neyland.");
   }
   if(id==="271b31f767ed"){
     const start=loc("#start-play-btn"),bomb=loc("#btn-bomb"),count=loc("#bomb-badge");
     if(!await until(()=>visible(start),16000))return null;
     await click(start);
     const remaining=async n=>!await visible(start)&&await visible(bomb)&&await visible(count)&&
       (await count.innerText({timeout})).trim()===String(n)&&await bomb.isDisabled()===(n===0);
     if(!await until(async()=>await scene()&&await remaining(2),22000))return null;
     await delay(540);if(!await remaining(2))return null;
     for(const n of [1,0]){
       await click(bomb);
       if(!await until(()=>remaining(n),3500))return null;
       await delay(370);
     }
     const cmd=mobile?"Tap":"Click";
     return await proof(cmd+" JOGAR and use the bomb twice.","The bomb counter fell from two to one to zero and the button became disabled.",cmd+" JOGAR to play, then use the bomb button to clear nearby enemies.");
   }
   if(id==="054d06aac140"){
     // Read the unobscured health and Aura meters from the visible 2D canvas.
     // Require a full meter appearing on command, then draining from the right.
     const canvas=loc("canvas#c");
     if(!await until(async()=>await visible(canvas)&&await scene(),20000))return null;
     const meter=()=>canvas.evaluate((c,phone)=>{
       const w=c.width,h=c.height;
       if(!c.checkVisibility({opacityProperty:true,visibilityProperty:true})||w<200||h<120)return null;
       const bw=w<330?40:50;
       const ctx=c.getContext("2d");
       if(!ctx)return null;
       function run(y,r,g,b){
         const row=ctx.getImageData(6,y,bw,1).data;
         let i=0;
         while(i<row.length&&row[i]===r&&row[i+1]===g&&row[i+2]===b&&row[i+3]===255)i+=4;
         return i/4;
       }
       if(run(13,224,40,60)<bw*.66)return null;
       return {w,h,bw,fill:run(phone?27:47,255,42,60)};
     },mobile,{timeout});
     await delay(2200);
     for(let attempt=0;attempt<2&&!await meter();attempt++){
       if(mobile)await click(canvas);else await key("Enter");
       await delay(1100);
     }
     const before=await meter();
     if(!before||before.fill!==0)return null;
     await delay(550);if((await meter())?.fill!==0)return null;
     if(mobile){
       const x=(before.w-58)/before.w,y=Math.max(44,before.h-112)/before.h;
       const b=await target(canvas,x,y);
       await canvas.tap({position:{x:b.width*x,y:b.height*y},timeout});
     }else await key("e");
     const full=await until(async()=>{
       const m=await meter();return m?.bw===before.bw&&m.fill>=m.bw*.7&&m;
     },2200);
     if(!full)return null;
     const drained=await until(async()=>{
       const m=await meter();return m?.bw===full.bw&&m.fill>0&&m.fill<=full.fill-4;
     },5400);
     if(!drained)return null;
     return await proof(mobile?"Tap Aura.":"Press E.","The red Aura meter appeared nearly full and began draining.",mobile?"Tap to start, then tap Aura on the right.":"Press Enter to start, then E to activate Aura.");
   }
   if(id==="302c9c35d3fc"){
     const start=loc('button[data-act="play"]');
     if(!await until(async()=>await visible(start)||await visible(loc("#hud")),34000))return null;
     if(await visible(start))await click(start);
     if(!await until(async()=>await visible(loc("#hud"))&&await scene(),24000))return null;
     const whistle=async()=>await visible(loc("#toast.on"))&&/You whistle.*Dubs perks up/i.test(await loc("#toast.on").innerText({timeout}));
     if(await whistle())return null;
     if(mobile)await click(loc('button[data-k="whistle"]'));else await key("q");
     if(!await until(whistle))return null;
     return await proof(mobile?"Tap the whistle.":"Press Q.","The game confirmed the whistle and reported that Dubs perked up.",mobile?"Tap Play, then the music note to whistle for Dubs.":"Select Play and press Q to whistle for Dubs.");
   }
   if(id==="5691341cf20c"){
     const b=loc("#touch-use"),active=async name=>await visible(b)&&await b.getAttribute("data-action",{timeout})===name&&await visible(loc('#touch-use img[src$="/act-'+name+'.png"]'));
     if(!await until(async()=>await active("bike")&&await scene(),34000))return null;
     await click(b);
     if(!await until(()=>active("exit")))return null;
     await delay(600);await click(b);
     if(!await until(()=>active("bike")))return null;
     return await proof("Tap the bicycle, then the dismount button.","The nearby bike action switched to dismount and returned to the bicycle when the rider stepped off.","Tap the yellow bike button to ride, then tap it again to get off.");
   }
   if(id==="b025500c294d"){
     const mode=()=>loc("#mode").textContent({timeout});
     if(!await until(async()=>await scene()&&await visible(loc("#mode"))&&/walk|fuß|gehen/i.test(await mode()),35000))return null;
     await key("v");
     if(!await until(async()=>/fly|flight|plane|flug|flieg/i.test(await mode())&&/airspeed|km\s*\/?\s*h/i.test(await hud()),18000))return null;
     await key("v");
     if(!await until(async()=>/walk|fuß|gehen/i.test(await mode())))return null;
     return await proof("Press V twice, pausing in flight mode.","The walking mode switched to flight with a speed gauge, then returned to walking.","Press V to switch between walking and the airplane.");
   }
   if(["437cab632505","8d4664dc526e","757edc90a387"].includes(id)){
     const umass=id==="437cab632505",gt=id==="757edc90a387";
     const launch=button(umass?/^(?:\[\s*)?Explore(?:\s*\])?\s*Solo$/i:/^Play$/i);
     if(!await until(async()=>await visible(launch)||await scene()&&/\bBike\b|\bWalk\b/i.test(await hud()),36000))return null;
     if(await visible(launch))await click(launch);
     if(!await until(async()=>!await visible(launch)&&await scene()&&/\bBike\b|\bWalk\b/i.test(await hud()),33000))return null;
     if(gt){
       const toggle=name=>f.getByText(name).filter({visible:true}).first();
       const walk=toggle(/^walk(?:\s+tap to switch)?$/i),run=toggle(/^run(?:\s+tap to switch)?$/i);
       if(!await visible(walk)||await visible(run))return null;
       await click(walk);if(!await until(async()=>await visible(run)&&!await visible(walk)))return null;
       await click(run);if(!await until(async()=>await visible(walk)&&!await visible(run)))return null;
       return await proof("Switch Walk to Run, then back.","The movement control changed from Walk to Run and back to Walk.","Choose Play, then select Walk to switch to Run.");
     }
     if(!/\bBike\b/i.test(await hud()))return null;
     await key("b");
     if(!await until(async()=>{const s=await hud();return /\bWalk\b/i.test(s)&&!/\bBike\b/i.test(s)},13000))return null;
     await key("b");
     if(!await until(async()=>/\bBike\b/i.test(await hud()),11000))return null;
     return await proof("Press B to ride, then B to dismount.","The Bike action changed to Walk, then returned to Bike.",umass?"Choose Explore Solo, then press B to ride or dismount.":"Choose Play, then press B to ride or dismount.");
   }
   if(id==="81c55882048f"||id==="d800aed5007a"){
     const value=()=>f.evaluate(()=>{
       const n=document.querySelector("#score,#scoreValue,#score-value,[data-hud='score']");
       if(n?.checkVisibility({opacityProperty:true,visibilityProperty:true})&&/^\d{1,7}$/.test(n.innerText?.trim()))return +n.innerText.trim();
       const match=document.body.innerText.match(/(?:\bscore|점수|\bpoints)\s*[:×x]?\s*(\d{1,7})\b/i);
       return match?+match[1]:null;
     });
     if(!await until(async()=>await scene()&&await value()===0,12000))return null;
     await delay(700);if(await value()!==0)return null;
     for(let n=1;n<=3;n++){
       if(mobile)await click(loc("canvas:visible"));
       else {
         if(await f.evaluate(()=>!!document.activeElement?.closest("button,[role=button]")))return null;
         await key("Space");
       }
       await delay(n===1?850:570);
       const after=await value();
       if(after>0){
         const cmd=mobile?"Tap the center of the game":"Press Space";
         return await proof(cmd+(n===1?".":" "+n+" times."),"The score increased from zero to "+after+".",cmd+(id==="d800aed5007a"?" to stop the moving marker.":" to punch the opponent."));
       }
     }
     return null;
   }
   const chicago=id==="5c6072b4d952",riyadh=id==="372c27acf127",paseo=id==="1475643dfd6a",isb=id==="89a604c802f4";
   const gauge=chicago?".hud-speed-num":riyadh?"#hud-speed":paseo?"#speed":isb?".speed":"#speed,#speedValue,#speed-value,#hudSpeed,.speed-value,.speed-num,[data-hud='speed']";
   const speed=()=>f.evaluate(selector=>{
     const n=[...document.querySelectorAll(selector)].find(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length);
     const raw=n?.innerText?.trim()||"";
     const s=raw.replace(/[٠-٩]/g,d=>String(d.charCodeAt(0)-1632)).replace(/[\u200e\u200f\u061c]/g,"");
     const m=s.match(/^(\d{1,3})(?:\s*(?:km\s*\/?\s*h|mph|kph|كم\s*\/\s*س))?$/i);
     return m?Number(m[1]):null;
   },gauge);
   if(isb){
     const start=button(/^Start driving$/i);
     if(await until(()=>visible(start),5400))await click(start);
   }
   if(!await until(async()=>await scene()&&await speed()===0,31000))return null;
   if(chicago&&await visible(loc("#rotate.show")))return null;
   await delay(720);if(await speed()!==0)return null;
   const changes=async()=>{
     const xs=[0,0];return until(async()=>{xs.push(await speed());return speedPair(xs)},8500);
   };
   const rise=chicago?await touch(loc("canvas:visible"),.285,.64,-.29,changes):riyadh?await touch(loc("#gas-pedal"),.5,.21,0,changes):await key("w",changes);
   if(!rise&&paseo){
     const view=loc("#view");
     const active=async(label,cabin)=>await visible(view)&&(await view.innerText({timeout})).trim()===label&&await f.evaluate(()=>document.body.classList.contains("cabin"))===cabin;
     if(!await active("Seguimiento",false))return null;
     for(const label of ["Conductor","Aérea","Seguimiento"]){
       await key("c");
       if(!await until(()=>active(label,label==="Conductor"),8500))return null;
     }
     return await proof("Press C three times, pausing between views.","The driving view switched to the cockpit, then overhead, then back to the chase camera.","Press C to switch between chase, cockpit and overhead views.");
   }
   if(!rise)return null;
   const cmd=chicago?"Turn your phone sideways and drag up on the left":riyadh?"Hold the top of the gas pedal":"Hold W";
   return await proof(cmd+".","The stationary speedometer rose from zero to "+rise[0]+" and then to "+rise[1]+".",cmd+" to accelerate.");
 }catch{return null}
 finally{if(doc)await doc.dispose().catch(()=>{})}
}
module.exports={probe,games,speedPair};

