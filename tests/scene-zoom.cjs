"use strict";
// Isolated HUD-free views only. A pinch or wheel must move recognizable
// scene detail radially, reverse it, then repeat with the same landmarks.
// A browser pinch, scroll, canvas resize, CSS transform or menu is ineligible.
const {subject,safe,geometry,ready,capture,pause,still,landmarks,fixed,spans,
  median,correlation,WIDTH:W,HEIGHT:H,RADIUS:R}=require("./scene-controls.cjs").helpers;
function ratio(a,p,b) {
  if(fixed(a,p,b))return null;
  const dx=p.x-W/2,dy=p.y-H/2,r=Math.hypot(dx,dy);
  if(r<25)return null;
  let best=.85,k=null;
  const matches=[];
  for(let y=Math.max(R,p.y-18);y<=Math.min(H-R-1,p.y+18);y++){
    for(let x=Math.max(R,p.x-22);x<=Math.min(W-R-1,p.x+22);x++){
      const c=correlation(a,p,b,x,y);
      if(c>.79)matches.push({x,y,c});
      if(c>best){k={x,y};best=c;}
    }
  }
  if(!k||matches.some(t=>t.c>best-.047&&Math.hypot(t.x-k.x,t.y-k.y)>2.4))return null;
  const x=k.x-p.x,y=k.y-p.y;
  const shift=(x*dx+y*dy)/r,perp=(y*dx-x*dy)/r;
  if(Math.abs(shift)<2.5||Math.abs(perp)>1+Math.abs(shift)*.2)return null;
  const z=shift/r;
  return Math.abs(z)<=.24?z:null;
}
function analyze([a0,a1],[b0,b1],[c0,c1],[d0,d1],[e0,e1]) {
  for(const [u,v] of [[a0,a1],[b0,b1],[c0,c1],[d0,d1],[e0,e1]])if(!still(u,v))return null;
  if(still(a1,b1)||still(a1,d1)||!still(a1,c1)||!still(a1,e1))return null;
  const start=landmarks(a1,a0);
  if(!spans(start,20))return null;
  const tracked=[];
  for(const t of start){
    const p=t.origin;
    if(!fixed(a1,p,c1)||!fixed(a1,p,e1))continue;
    const z=ratio(a1,p,b1),z2=ratio(a1,p,d1);
    if(z===null||z2===null||Math.sign(z)!==Math.sign(z2)||Math.abs(z-z2)>.035)continue;
    tracked.push({...t,z:(z+z2)/2});
  }
  if(tracked.length<14)return null;
  const scale=median(tracked.map(t=>t.z));
  const good=tracked.filter(t=>Math.abs(t.z-scale)<.025);
  if(Math.abs(scale)<.035||!spans(good,Math.max(14,Math.ceil(start.length*.30))))return null;
  const sectors=new Set(good.map(t=>Number(t.origin.x>=W/2)+2*Number(t.origin.y>=H/2)));
  return sectors.size===4?{n:good.length,percent:Math.round(scale*1000)/10}:null;
}
async function gesture(f,canvas,root,mobile,reverse) {
  const page=f.page(),b=root.r,x=Math.round(b.x+b.width/2),y=Math.round(b.y+b.height/2);
  const r=Math.round(Math.min(95,b.width*.175)),s=Math.round(r*1.10);
  if(!await canvas.evaluate((node,{s,mobile})=>{
    const b=node.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
    const points=mobile?[-s,-s*.9,s*.9,s]:[0];
    return !node.closest("a,button,form,[role=button],[role=link],[inert]") &&
      points.every(dx=>document.elementFromPoint(x+dx,y)===node);
  },{s,mobile}))throw Error("covered canvas");
  if(!mobile){
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,reverse?120:-120);
    return;
  }
  const session=await page.context().newCDPSession(page);
  const send=(type,delta)=>session.send("Input.dispatchTouchEvent",
    {type,touchPoints:delta?[{id:1,x:x-delta,y},{id:2,x:x+delta,y}]:[]});
  const [from,to]=reverse?[s,r]:[r,s];
  try{
    await send("touchStart",from);
    for(let i=1;i<=5;i++){await pause(f,34);await send("touchMove",from+(to-from)*i/5);}
  }finally{try{await send("touchEnd",0);}finally{await session.detach();}}
}
async function probe(f,game,mobile) {
  let canvas,doc;
  try{
    const owner=subject(game),page=f.page();
    if(!owner || typeof mobile!=="boolean" || !f.parentFrame() || f.url()!==owner.url)return null;
    doc=await f.evaluateHandle(()=>document);
    const same=async()=>!f.isDetached()&&f.url()===owner.url&&await doc.evaluate(d=>d===document);
    canvas=await ready(f,mobile,same);
    if(!canvas)return null;
    const root=await geometry(canvas,page);
    const guard=async()=>{
      if(!await same() || (await geometry(canvas,page)).signature!==root.signature)throw Error("route/zoom");
      await safe(f,true);
      if(await f.evaluate(()=>/\b(?:loading|please wait|tap anywhere|game over|select level|press any key|restart|credits|play now)\b/i.test(document.body.innerText)))throw Error("menu");
    };
    const snap=async ms=>{await pause(f,ms);await guard();return capture(page,root.clip);};
    const pair=async ms=>[await snap(ms),await snap(470)];
    const frames=[await pair(520)];
    if(!still(...frames[0])||!spans(landmarks(...frames[0]),20))return null;
    for(let i=0;i<4;i++){
      await guard();await gesture(f,canvas,root,mobile,i%2===1);
      const p=await pair(950);
      if(!still(...p)||still(frames[0][1],p[1])!==(i%2===1))return null;
      frames.push(p);
    }
    const result=analyze(...frames);
    if(!result)return null;
    await guard();
    return {action:(mobile?"Spread two fingers on the scene, then pinch back.":"Scroll the wheel up over the scene, then down.")+" Repeat once.",
      result:result.n+" landmarks across all four quadrants scaled "+result.percent+"% and returned twice, with stable frame and page geometry.",
      controls:mobile?"Spread or pinch two fingers on the scene to zoom.":"Use the mouse wheel over the scene to zoom."};
  }catch{return null;}finally{for(const h of [canvas,doc])await h?.dispose().catch(()=>{});}
}
module.exports={probe,analyze};

