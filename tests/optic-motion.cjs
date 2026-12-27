"use strict";
// Last-resort camera motion evidence from composited frames only. A pulse
// must move the same distributed background twice *during* a hold. Test a
// second, unequal hold from the new resting position, without reversing it.
const {image,still,fixed,landmarks,patch,correlation,spans,median,subject,safe,
  geometry,ready,capture,stick,pause,excluded,WIDTH:W,HEIGHT:H,RADIUS:R}=require("./scene-controls.cjs").helpers;

function baseline(a,b){
  if(!still(a,b))return null;
  const points=landmarks(b,a);
  if(!spans(points,19))return null;
  return points;
}
// Search in two dimensions. Reject ambiguous repeated patterns, edge
// matches and brightness changes with no actual feature displacement.
function find(a,p,b,minShift=2){
  if(fixed(a,p,b))return null;
  const x0=Math.max(R,p.x-23),x1=Math.min(W-R-1,p.x+23);
  const y0=Math.max(R,p.y-16),y1=Math.min(H-R-1,p.y+16);
  let best=.835,mx=-1,my=-1;
  const peaks=[];
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const score=correlation(a,p,b,x,y);
    if(score>.785)peaks.push({score,x,y});
    if(score>best){best=score;mx=x;my=y;}
  }
  if(mx<=x0||mx>=x1||my<=y0||my>=y1||Math.hypot(mx-p.x,my-p.y)<minShift)return null;
  if(peaks.some(t=>t.score>best-.05&&Math.hypot(t.x-mx,t.y-my)>2.5))return null;
  const q=patch(b,mx,my);
  if(Math.abs(q.mean-p.mean)>25)return null;
  return q;
}
function unit(x,y){const n=Math.hypot(x,y);return n?[x/n,y/n]:[0,0];}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function pulse(a,b,c,points){
  if(!points||still(a,b)||still(b,c)||still(a,c))return null;
  const tracks=[];
  for(const t of points){
    const p=t.point,q=find(a,p,b);
    if(!q)continue;
    const r=find(b,q,c);
    if(!r)continue;
    const u=unit(q.x-p.x,q.y-p.y),v=unit(r.x-q.x,r.y-q.y);
    if(dot(u,v)<.8)continue;
    const d1=Math.hypot(q.x-p.x,q.y-p.y),d2=Math.hypot(r.x-q.x,r.y-q.y);
    if(Math.max(d1,d2)>3.75*Math.min(d1,d2))continue;
    tracks.push({...t,last:r,dir:unit(r.x-p.x,r.y-p.y),d1,d2});
  }
  // Allow translation (strafe / pan), or outward flow (forward travel).
  // Require local vectors to agree with the same model in both pulses.
  const mean=unit(tracks.reduce((n,t)=>n+t.dir[0],0),tracks.reduce((n,t)=>n+t.dir[1],0));
  const parallel=tracks.filter(t=>dot(mean,t.dir)>.8);
  const forward=tracks.filter(t=>dot(t.dir,unit(t.origin.x-W/2,t.origin.y-H/2))>.76);
  const radial=forward.length>parallel.length;
  const good=radial?forward:parallel;
  if(good.length<tracks.length*.75||!spans(good,Math.max(12,Math.ceil(points.length*.23))))return null;
  if(!radial&&Math.abs(mean[1])>.94)return null; // ambiguous vertical scrolling
  const regions=new Set(good.map(t=>Math.floor(t.origin.y/48)*4+Math.floor(t.origin.x/48)));
  return {tracks:good,n:good.length,regions:regions.size,radial,mean,
    shifts:["d1","d2"].map(k=>+median(good.map(t=>t[k])).toFixed(1))};
}
// The released camera must preserve a recognizable portion of the same
// scene. A cut or a briefly animated control snapping back cannot qualify.
function retained(before,mid,last,rest,motion){
  if(!motion||still(before,rest)||still(mid,rest))return false;
  const kept=motion.tracks.filter(t=>{
    const p=t.last;
    if(fixed(last,p,rest))return true;
    const q=find(last,p,rest,1);
    if(!q)return false;
    return dot(t.dir,unit(q.x-p.x,q.y-p.y))>.65;
  });
  return spans(kept,Math.max(8,Math.ceil(motion.n*.4)));
}
function confirm(first,second){
  if(!first||!second||first.radial!==second.radial)return null;
  if(!first.radial&&dot(first.mean,second.mean)<.85)return null;
  return [first,second].map(p=>p.n+" landmarks across "+p.regions+" regions, median shifts "+p.shifts.join(" and ")+" px").join(" then ");
}

async function hold(f,target,pad,key,run){
  const page=f.page();
  if(key){
    if(!await f.evaluate(sel=>document.hasFocus()&&document.activeElement&&!document.activeElement.closest(sel),excluded))return null;
    await page.keyboard.down(key);
    try{return await run();}finally{await page.keyboard.up(key);}
  }
  const rect=await target.boundingBox();
  if(!rect)return null;
  const ox=pad ? .5 : .22,oy=pad ? .5 : .72;
  const dy=Math.min(pad?rect.height*.36:rect.height*.12,48);
  if(dy<14)return null;
  if(!await target.evaluate((n,{sel,ox,oy,dy})=>{
    const r=n.getBoundingClientRect();
    for(let i=0;i<=6;i++){
      const el=document.elementFromPoint(r.left+r.width*ox,r.top+r.height*oy-i*dy/6);
      if(!el||!n.contains(el)||el.closest(sel)||el.form||el.disabled)return false;
    }
    return true;
  },{sel:excluded+",button,[role=button]",ox,oy,dy}))return null;
  const x=Math.round(rect.x+rect.width*ox),y=Math.round(rect.y+rect.height*oy);
  const size=page.viewportSize();
  if(x<=0||x>=size.width||y-dy<=0||y>=size.height)return null;
  const session=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  try{
    await send("touchStart",[{x,y}]);
    for(let i=1;i<=6;i++){
      await pause(f,17);
      await send("touchMove",[{x,y:y-dy*i/6}]);
    }
    return await run();
  }finally{try{await send("touchEnd",[]);}finally{await session.detach();}}
}
async function probe(f,game,mobile,options={}){
  let doc,canvas,pad;
  try{
    const owner=subject(game),page=f.page();
    if(!owner||typeof mobile!=="boolean"||f===page.mainFrame()||f.url()!==owner.url)return null;
    const until=Date.now()+Math.min(30000,Math.max(2500,Number(options?.timeout)||19000));
    doc=await f.evaluateHandle(()=>document);
    const same=async()=>Date.now()<until&&!f.isDetached()&&f.url()===owner.url&&await doc.evaluate(d=>d===document);
    canvas=await ready(f,mobile,same);
    if(!canvas||!await same())return null;
    if(mobile)pad=await stick(f);
    else{
      const host=await f.frameElement();
      try{await host.focus();}finally{await host.dispose();}
    }
    const root=await geometry(canvas,page);
    const guard=async()=>{
      if(!await same())throw Error("navigation");
      await safe(f,true);
      if(!await f.evaluate(()=>!/(?:^|\n)\s*(?:loading|initializing|please wait|new game|play now|select level|press any key|tap anywhere|start game|start menu|choose mode|press start|connecting)\b/i.test(document.body.innerText)))throw Error("menu");
      if((await geometry(canvas,page)).signature!==root.signature)throw Error("scroll");
    };
    const shot=async ms=>{await pause(f,ms);await guard();return capture(page,root.clip);};
    for(const key of mobile?[null]:["w","d","ArrowRight"]){
      let a=await shot(460),b=await shot(620);
      if(!baseline(a,b)){a=b;b=await shot(860);}
      let points=baseline(a,b);
      if(!points)return null;
      const held=[];
      for(const i of [0,1]){
        await guard();
        const pair=await hold(f,pad||canvas,!!pad,key,async()=>[await shot(i?245:165),await shot(i?215:150)]);
        if(!pair)break;
        const before=b;
        const movement=pulse(before,pair[0],pair[1],points);
        if(!movement)break;
        held.push(movement);
        a=await shot(i?640:510);b=await shot(i?670:920);
        points=baseline(a,b);
        if(!points)return null;
        // Reject temporary UI animations and immediate recentering.
        if(!retained(before,pair[0],pair[1],b,movement))return null;
      }
      const detail=confirm(...held);
      if(!detail)continue;
      await guard();
      const control=mobile?(pad?"Push the left joystick up":"Drag upward on the lower left of the scene"):"Hold "+(key==="ArrowRight"?"Right Arrow":key.toUpperCase());
      return {action:control+", release, then repeat for a longer hold.",
        result:"Scene still before, between and after holds. During holds on a 192 × 144 sample, "+detail+".",
        controls:control+" to move the view."};
    }
  }catch{return null;}
  finally{for(const h of [pad,canvas,doc])if(h)await h.dispose().catch(()=>{});}
  return null;
}
module.exports=probe;
module.exports.probe=probe;

// Deterministic textured terrain. No game code, browser or network.
function selfTest(){
  const assert=require("node:assert/strict");
  let seed=713950;
  const rand=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>24;
  const n=400,texture=Uint8Array.from({length:n*n},rand);
  function view(dx=0,opts={}){
    const plane=new Uint8Array(W*H);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const hud=opts.small&&(x<56||x>132||y<38||y>104);
      const d=hud?0:dx;
      const u=x+(opts.vertical?0:opts.radial?-(d*(x-W/2)/88):d);
      const v=y+(opts.vertical?d:opts.radial?-(d*(y-H/2)/88):0);
      const i=Math.floor(u)+60+(Math.floor(v)+60)*n;
      const fx=u-Math.floor(u),fy=v-Math.floor(v);
      const sample=j=>(texture[j]*3+texture[j-1]+texture[j+1]+texture[j-n]+texture[j+n])/7;
      const blend=j=>sample(j)*(1-fx)+sample(j+1)*fx;
      plane[x+y*W]=opts.flat?120:opts.noise?rand():opts.tiles?(((u>>2)+(v>>2))%2)*160:
        blend(i)*(1-fy)+blend(i+n)*fy;
    }
    return image(plane);
  }
  const run=(path,opts={})=>{
    const v=path.map(d=>view(d,opts));
    const starts=[0,4,8].map(i=>baseline(v[i],v[i+1]));
    if(starts.some(x=>!x))return null;
    const results=[0,4].map((i,k)=>{
      const movement=pulse(v[i+1],v[i+2],v[i+3],starts[k]);
      return retained(v[i+1],v[i+2],v[i+3],v[i+5],movement)?movement:null;
    });
    return confirm(...results);
  };
  const path=[0,0,5,10,11,11,19,28,30,30];
  const ok=run(path);
  assert.match(ok,/5 and 5 px.*8 and 9 px/);
  assert(run([0,0,6,12,13,13,20,27,28,28],{radial:true}));
  for(const opts of [{flat:true},{noise:true},{tiles:true},{vertical:true},{small:true}])
    assert.equal(run(path,opts),null,JSON.stringify(opts));
  for(const wrong of [
    [0,1,2,3,4,5,6,7,8,9], // ongoing drift
    [0,0,6,6,6,6,12,12,12,12], // press-only changes
    [0,0,5,10,10,10,10,10,10,10], // just one pulse
    [0,0,5,10,0,0,5,10,0,0], // recentering on release
    [0,0,5,10,10,10,5,0,0,0], // unrelated reverse
    [0,0,5,10,10,10,14,18,22,26] // never stopped
  ])assert.equal(run(wrong),null,wrong.join(","));
  console.log("Verified sustained lateral and forward motion, three stable rests and two independent holds. Rejected drift, brief changes, reversals, scroll, small overlays, repeated tiles and noise.");
}
if(require.main===module&&process.argv[2]==="--self-test")selfTest();
