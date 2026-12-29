"use strict";
// Test only. No in-game state is read or written. Track the same landmarks
// in ten composited images, with two separate reversals in opposite order.
// A screen change, a launch, or a single apparent turn is never sufficient.
const fs=require("node:fs"),path=require("node:path");
const WIDTH=192,HEIGHT=144,RADIUS=4,SIDE=2*RADIUS+1,AREA=SIDE*SIDE;
const WIDTH1=WIDTH+1;
function image(bytes){
  if(bytes.length!==WIDTH*HEIGHT)throw Error("invalid sample");
  const sum=new Float64Array((HEIGHT+1)*WIDTH1),sq=new Float64Array(sum.length);
  for(let y=0;y<HEIGHT;y++){
    let a=0,b=0;
    for(let x=0;x<WIDTH;x++){
      const v=bytes[y*WIDTH+x],i=(y+1)*WIDTH1+x+1;
      a+=v;b+=v*v;
      sum[i]=sum[i-WIDTH1]+a;
      sq[i]=sq[i-WIDTH1]+b;
    }
  }
  return {bytes,sum,sq};
}
function rect(table,x,y){
  const i=(y-RADIUS)*WIDTH1+x-RADIUS,j=i+SIDE*WIDTH1;
  return table[j+SIDE]+table[i]-table[i+SIDE]-table[j];
}
function patch(a,x,y){
  const s=rect(a.sum,x,y);
  const energy=rect(a.sq,x,y)-s*s/AREA;
  return {x,y,energy,mean:s/AREA};
}
// Zero-mean normalized cross-correlation tolerates small lighting changes.
// Untextured regions, repeated patterns, and isolated edges are ambiguous.
function correlation(a,p,b,x,y){
  const s=rect(b.sum,x,y),e=rect(b.sq,x,y)-s*s/AREA;
  if(e<AREA*49||e<.24*p.energy||e>4*p.energy)return -1;
  let total=0,ai=(p.y-RADIUS)*WIDTH+p.x-RADIUS,bi=(y-RADIUS)*WIDTH+x-RADIUS;
  for(let j=0;j<SIDE;j++){
    for(let k=0;k<SIDE;k++)total+=a.bytes[ai+k]*b.bytes[bi+k];
    ai+=WIDTH;bi+=WIDTH;
  }
  return (total-p.mean*s)/Math.sqrt(p.energy*e);
}
function fixed(a,p,b){
  return p.energy>AREA*64&&Math.abs(p.mean-rect(b.sum,p.x,p.y)/AREA)<9&&
    correlation(a,p,b,p.x,p.y)>.938;
}
function still(a,b){
  let n=0,s=0,changed=0;
  for(let y=12;y<HEIGHT-12;y+=2)for(let x=12;x<WIDTH-12;x+=2){
    const d=Math.abs(a.bytes[y*WIDTH+x]-b.bytes[y*WIDTH+x]);
    s+=d;n++;if(d>19)changed++;
  }
  return s/n<7&&changed/n<.115;
}
function landmarks(a,b){
  const result=[];
  // One two-dimensional feature per cell. Dense text or a single moving
  // object cannot dominate the estimate by supplying hundreds of points.
  for(let by=16;by<133;by+=14)for(let bx=16;bx<179;bx+=14){
    let best=0,point;
    for(let v=-4;v<=4;v+=2)for(let u=-4;u<=4;u+=2){
      const x=bx+u,y=by+v;
      if(x>=WIDTH-12||y>=HEIGHT-11)continue;
      const p=patch(a,x,y);
      if(!fixed(a,p,b))continue;
      let xx=0,yy=0,xy=0;
      for(let j=-3;j<=3;j++)for(let k=-3;k<=3;k++){
        const i=(y+j)*WIDTH+x+k;
        const dx=a.bytes[i+1]-a.bytes[i-1],dy=a.bytes[i+WIDTH]-a.bytes[i-WIDTH];
        xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;
      }
      const corner=(xx*yy-xy*xy)/(xx+yy+1);
      if(corner>Math.max(1050,best)){best=corner;point=p;}
    }
    if(point)result.push({origin:point,point,steps:[]});
  }
  return result;
}
function match(a,p,b){
  const left=Math.max(RADIUS,p.x-38),right=Math.min(WIDTH-1-RADIUS,p.x+38);
  const top=Math.max(RADIUS,p.y-8),bottom=Math.min(HEIGHT-1-RADIUS,p.y+8);
  let best=.825,mx=-1,my=-1;
  const stride=right-left+1,scores=new Float32Array(stride*(bottom-top+1));
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    const s=correlation(a,p,b,x,y);
    scores[(y-top)*stride+x-left]=s;
    if(s>best){best=s;mx=x;my=y;}
  }
  if(mx<0||mx===left||mx===right||my===top||my===bottom)return;
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
    if(Math.abs(x-mx)<=2&&Math.abs(y-my)<=2)continue;
    if(scores[(y-top)*stride+x-left]>best-.045)return;
  }
  return patch(b,mx,my);
}
const median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
function spans(tracks,min){
  if(tracks.length<min)return false;
  const x=tracks.map(t=>t.origin.x),y=tracks.map(t=>t.origin.y);
  const regions=new Set(tracks.map(t=>Math.floor(t.origin.y/48)*4+Math.floor(t.origin.x/48)));
  return regions.size>=6&&Math.max(...x)-Math.min(...x)>WIDTH*.52&&
    Math.max(...y)-Math.min(...y)>HEIGHT*.27&&
    x.filter(n=>n<WIDTH*.4).length>=2&&x.filter(n=>n>WIDTH*.6).length>=2;
}
function advance(a,b,tracks,phase){
  const moved=[];
  let stationary=0;
  for(const t of tracks){
    const p=t.point;
    if(fixed(a,p,b)){stationary++;continue;}
    const q=match(a,p,b);
    if(!q)continue;
    const dx=q.x-p.x,dy=q.y-p.y;
    if(Math.abs(dx)<3||Math.abs(dy)>1+Math.abs(dx)*.43)continue;
    if(phase){
      const initial=Math.sign(t.steps[0]);
      if(Math.sign(dx)!==initial*[1,-1,-1,1][phase])continue;
    }
    if(phase%2===1){
      // The matched feature must return near its original location, not
      // merely change direction or be replaced by a different feature.
      const error=Math.hypot(q.x-t.origin.x,q.y-t.origin.y);
      if(error>Math.max(2.6,Math.abs(t.steps[phase-1])*.37))continue;
    }
    moved.push({origin:t.origin,point:q,dx,dy,steps:t.steps.concat(dx)});
  }
  if(!moved.length)return [];
  const dx=median(moved.map(t=>t.dx));
  const consistent=moved.filter(t=>Math.sign(t.dx)===Math.sign(dx)&&Math.abs(t.dx-dx)<=Math.max(2.5,Math.abs(dx)*.64));
  if(consistent.length<.73*moved.length||stationary>consistent.length*1.75)return [];
  if(!spans(consistent,phase?9:13))return [];
  // Expansion about the center and changes in scale do not count as
  // horizontal travel. Compare both margins as well as the pooled flow.
  const left=consistent.filter(t=>t.origin.x<WIDTH*.4),right=consistent.filter(t=>t.origin.x>WIDTH*.6);
  const gradient=Math.abs(median(left.map(t=>t.dx))-median(right.map(t=>t.dx)));
  if(gradient>Math.max(2,Math.abs(dx)*.7))return [];
  return consistent;
}
function begin(a,b){
  if(!still(a,b))return null;
  const tracks=landmarks(b,a);
  if(!spans(tracks,16))return null;
  return {a:b,tracks,initial:tracks.length,phase:0};
}
function step(state,moving,settled){
  if(!state||state.phase>=4||!still(moving,settled))return null;
  const next=advance(state.a,settled,state.tracks,state.phase)
    .filter(t=>fixed(settled,t.point,moving));
  if(!spans(next,Math.max(9,Math.ceil(state.initial*.12))))return null;
  return {...state,tracks:next,phase:state.phase+1,a:settled};
}
function observed(state){
  if(!state||state.phase!==4||!spans(state.tracks,9))return null;
  const motion=[0,1,2,3].map(i=>median(state.tracks.map(t=>t.steps[i])));
  if(motion.some(n=>Math.abs(n)<3)||motion[0]*motion[1]>=0||motion[0]*motion[2]>=0||motion[2]*motion[3]>=0)return null;
  return {count:state.tracks.length,regions:new Set(state.tracks.map(t=>Math.floor(t.origin.y/48)*4+Math.floor(t.origin.x/48))).size,motion};
}

let allowed;
function subject(game){
  if(!allowed){
    const root=path.basename(__dirname)==="tests"?path.join(__dirname,".."):path.join(__dirname,"max");
    const record=(name,fallback)=>fs.existsSync(path.join(root,name))?require(path.join(root,name)):fallback;
    const q=record("review/queue-dec27.json",{targets:[]});
    const ids=new Set(require(path.join(root,"scripts/review-gaps.cjs")).targets(q)),arcade=new Set(record("src/tour-picks.js",{}).arcade);
    allowed=new Map();
    const catalog=new Map(require(path.join(root,"scripts/live-worlds.cjs")).inputs().worlds.map(w=>[w.id,w]));
    for(const id of ids)if(catalog.has(id))allowed.set(id,catalog.get(id));
    for(const w of record("review/candidates-dec27.json",[]))
      if(!allowed.has(w.id))allowed.set(w.id,w);
    for(const w of record("src/hosted-list.js",[])){
      const existing=catalog.get(w.id)||w.supplement||allowed.get(w.id);
      if(existing&&(existing.url!==w.url||existing.name!==w.name)){allowed.delete(w.id);continue;}
      allowed.set(w.id,{...existing,...w});
    }
    for(const id of [...arcade,"84aece4c4e21","c51e0f809bf7"])allowed.delete(id);
  }
  const w=allowed.get(game?.id);
  if(!w||w.name!==game.name||w.url!==game.url||w.status==="paused"||w.unconfirmed||w.interstitial||w.contentAdvisory)return null;
  const url=new URL(w.hostedUrl||w.url);
  if(url.protocol!=="https:"||url.username||url.password||url.href!==new URL(game.hostedUrl||game.url).href)return null;
  const tags=[...(w.tags||[]),...(w.modes||[])].join(" ");
  const spatial=/\b(walk|fly|drive|cycle|bike|boat|ride|race|sail|swim|dive|transit|train|explore|exploration|orbit|city|3d|map|skate|surf|ski|snowboard|run|jump|survive)\b/i;
  if(!spatial.test([tags,w.name,w.controls,w.summary].join(" ")))return null;
  return {w,url:url.href,tags};
}
const excluded='a,form,[form],input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=link],iframe,[inert]';
const stopText=/\b(?:sign in|register|log in) to (?:play|start|continue)|\b(?:accept|agree to|by playing|by continuing)\b.{0,50}\b(?:terms|privacy|conditions)|\b(?:verify|confirm|enter) your (?:age|name|email)|\b(?:age verification|connect wallet|connect your wallet|buy now|purchase required|pay now|checkout|allow location access)\b/i;
const startText=/^(?:play solo|solo play|explore solo|single[ -]player|start (?:game|run|playing|race|driving|riding|walking|flight|shift|mission)|click to (?:play|start)|tap to (?:play|start)|free (?:roam|ride|drive|flight|play)|explore on foot|enter (?:the )?(?:city|campus|game|world)|walk the campus|play(?: now| game)?|start|begin|explore(?: now)?|jogar|iniciar juego|empezar juego|начать игру|играть|开始游戏|开始探索|进入展馆|スタート|시작하기)[! →›»]*$/i;
const menuText=/\b(?:press (?:enter|space)|click|tap|touch)(?: anywhere)? to (?:play|start|begin)|\b(?:select|choose) (?:a |your )?(?:character|avatar|game mode|difficulty)|\b(?:game paused|resume game|return to menu|loading\s*(?:\.{2,}|\d{1,3}%))|(?:^|\n)\s*(?:new game|play now|start game|main menu|select mode|game over|sign in|paused|resume|tap to continue)\s*(?:$|\n)/i;
const budget={timeout:2600};
const pause=(f,ms)=>f.page().waitForTimeout(ms);
async function safe(f,playing=false){
  const ok=await f.evaluate(({forbidden,stop,play,menu,start})=>{
    const visible=n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length;
    if(document.hidden||document.activeElement?.closest(forbidden)||!document.body)return false;
    if([...document.querySelectorAll('input[type=password],input[type=email],input[type=text],input:not([type]),textarea,form input:not([type=hidden]),[role=textbox],[contenteditable=true]')].some(visible))return false;
    const text=document.body.innerText;
    if(new RegExp(stop,"i").test(text))return false;
    if(!play)return true;
    if(new RegExp(menu,"i").test(text)||[...document.querySelectorAll('dialog[open],[aria-modal=true],[role=dialog]')].some(visible))return false;
    const launch=new RegExp(start,"i");
    return ![...document.querySelectorAll('button,[role=button]')].some(n=>visible(n)&&launch.test((n.innerText||n.textContent||"").trim()));
  },{forbidden:excluded,stop:stopText.source,play:playing,menu:menuText.source,start:startText.source});
  if(!ok)throw Error("not a playable scene");
}
async function selectCanvas(f){
  let candidate,max=0;
  for(const item of (await f.locator("canvas:visible").all()).slice(0,20)){
    const r=await item.boundingBox(budget);
    if(r&&r.width>180&&r.height>115&&r.width*r.height>max){
      candidate=item;max=r.width*r.height;
    }
  }
  return candidate;
}
async function ready(f,mobile,same){
  // A late menu may have been absent at DOMContentLoaded. Only a clearly
  // named game-start button can be pressed, once, outside forms and links.
  let pressed=false;
  for(let i=0;i<9;i++){
    if(!await same())return null;
    await safe(f);
    if(!pressed){
      const start=f.getByRole("button",{name:startText}).first();
      if(await start.isVisible()){
        if(!await start.evaluate((node,sel)=>{
          const r=node.getBoundingClientRect(),at=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return !node.disabled&&!node.form&&!node.closest(sel)&&at&&node.contains(at)&&!at.closest(sel);
        },excluded,budget))return null;
        pressed=true;
        if(mobile)await start.tap(budget);else await start.click(budget);
        await pause(f,1400);
        continue;
      }
    }
    const c=await selectCanvas(f);
    if(c&&i>=1&&await safe(f,true).then(()=>true,()=>false))return c.elementHandle(budget);
    await pause(f,i<2?470:830);
  }
  return null;
}
// Bind the composited crop to the same visible canvas and the same geometry
// throughout. Reject scroll, DOM replacement, CSS transforms and overlays.
async function geometry(canvas,page){
  const info=await canvas.evaluate((n,sel)=>{
    if(!n.isConnected||n.width<100||n.height<65||n.closest(sel)||!n.checkVisibility({opacityProperty:true,visibilityProperty:true}))return;
    const b=n.getBoundingClientRect(),geometry=[innerWidth,innerHeight,scrollX,scrollY,n.width,n.height,b.left,b.top,b.width,b.height];
    const area=innerWidth*innerHeight;
    if(b.width*b.height<area*.44||b.width<innerWidth*.64||b.height<innerHeight*.47)return;
    let covered=0;
    for(const x of [.2,.36,.5,.64,.8])for(const y of [.23,.42,.6,.75]){
      const el=document.elementFromPoint(b.left+x*b.width,b.top+y*b.height);
      if(el!==n)covered++;
    }
    if(covered>5)return;
    for(let k=n;k;k=k.parentElement){
      const css=getComputedStyle(k);
      if(+css.opacity<.90||css.visibility==="hidden")return;
      geometry.push(k.scrollLeft,k.scrollTop,css.transform,css.translate,css.scale,css.rotate);
    }
    return geometry;
  },excluded);
  if(!info)throw Error("hidden canvas");
  const r=await canvas.boundingBox(),v=page.viewportSize();
  if(!r||!v)throw Error("missing viewport");
  const clip={x:Math.max(0,Math.ceil(r.x)),y:Math.max(0,Math.ceil(r.y))};
  clip.width=Math.floor(Math.min(v.width,r.x+r.width))-clip.x;
  clip.height=Math.floor(Math.min(v.height,r.y+r.height))-clip.y;
  if(clip.width<180||clip.height<115||clip.width*clip.height<.85*r.width*r.height)throw Error("clipped canvas");
  const scroll=await page.evaluate(()=>[scrollX,scrollY,visualViewport?.scale]);
  return {r,clip,signature:JSON.stringify([info,r,clip,scroll])};
}
async function capture(page,clip){
  // Decode in the trusted test page. Never ask the game for a screenshot or
  // read back a WebGL buffer. Only the reduced luma plane leaves the parent.
  const jpeg=await page.screenshot({type:"jpeg",quality:88,scale:"css",clip,timeout:6000});
  const grey=await page.evaluate(async({data,width,height})=>{
    const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:"image/jpeg"}));
    const c=document.createElement("canvas");c.width=width;c.height=height;
    const ctx=c.getContext("2d");
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
    ctx.drawImage(bitmap,0,0,width,height);bitmap.close();
    const rgba=ctx.getImageData(0,0,width,height).data;
    let s="";
    for(let i=0;i<rgba.length;i+=4)s+=String.fromCharCode((77*rgba[i]+150*rgba[i+1]+29*rgba[i+2])>>8);
    return btoa(s);
  },{data:jpeg.toString("base64"),width:WIDTH,height:HEIGHT});
  return image(Buffer.from(grey,"base64"));
}
async function horizontal(f,el,mobile,amount,stick=false){
  const page=f.page();
  const fromX=stick ? .50 : .61,y=stick ? .50 : .43;
  const b=await el.boundingBox();
  if(!b)return false;
  const dx=stick?amount*Math.min(42,b.width*.35):amount*Math.min(43,Math.max(21,b.width*.055));
  const p={x:Math.round(b.x+b.width*fromX),y:Math.round(b.y+b.height*y)};
  const v=page.viewportSize();
  if(p.y<1||p.y>=v.height||Math.min(p.x,p.x+dx)<1||Math.max(p.x,p.x+dx)>=v.width)return false;
  const hit=await el.evaluate((n,{sel,fromX,y,dx})=>{
    if(n.disabled||n.form||n.closest(sel)||!n.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
    const b=n.getBoundingClientRect();
    for(let i=0;i<=6;i++){
      const el=document.elementFromPoint(b.x+b.width*fromX+dx*i/6,b.y+b.height*y);
      if(!el||!n.contains(el)||el.closest(sel))return false;
    }
    return true;
  },{sel:excluded,fromX,y,dx});
  if(!hit)return false;
  if(!mobile){
    await page.mouse.move(p.x,p.y);
    await page.mouse.down();
    try{await page.mouse.move(p.x+dx,p.y,{steps:7});await pause(f,85);}
    finally{await page.mouse.up();}
    // Neutralize hover motion. Every sample uses the same cursor position.
    await page.mouse.move(p.x,p.y,{steps:3});
    return true;
  }
  const session=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  try{
    await send("touchStart",[p]);
    for(let i=1;i<=7;i++){
      await pause(f,26);
      await send("touchMove",[{x:p.x+dx*i/7,y:p.y}]);
    }
    await pause(f,stick?360:105);
  }finally{try{await send("touchEnd",[]);}finally{await session.detach();}}
  return true;
}
async function strafe(f,amount){
  const host=await f.frameElement();
  try{await host.focus();}finally{await host.dispose();}
  if(!await f.evaluate(sel=>document.hasFocus()&&!document.activeElement?.closest(sel),excluded))return false;
  const kb=f.page().keyboard,k=amount>0?"d":"a";
  await kb.down(k);
  try{await pause(f,Math.round(390*Math.abs(amount)));}finally{await kb.up(k);}
  return true;
}
async function stick(f){
  const options=f.locator('[id*="joystick" i],[class*="joystick" i],[class*="joypad" i],[class*="joy-base" i],[id*="left-stick" i],[class*="stick-base" i],[aria-label*="joystick" i],#movePad');
  for(const el of (await options.all()).slice(0,15)){
    const r=await el.boundingBox(budget);
    if(r&&Math.min(r.width,r.height)>=47&&Math.max(r.width,r.height)<=260&&r.x+r.width/2<f.page().viewportSize().width*.48)return el.elementHandle(budget);
  }
}
async function probe(frame,game,mobile,options={}){
  let doc,canvas,pad;
  const page=frame.page();
  const limit=Math.min(55000,Math.max(2500,Number(options?.timeout)||32000));
  const deadline=Date.now()+limit;
  try{
    const owner=subject(game);
    if(typeof mobile!=="boolean"||!owner||frame===page.mainFrame()||frame.url()!==owner.url)return null;
    doc=await frame.evaluateHandle(()=>document);
    const same=async()=>Date.now()<deadline&&!frame.isDetached()&&frame.url()===owner.url&&
      await doc.evaluate(d=>document===d);
    canvas=await ready(frame,mobile,same);
    if(!canvas||!await same())return null;
    const root=await geometry(canvas,page);
    const validate=async()=>{
      if(!await same())throw Error("stale frame");
      await safe(frame,true);
      if((await geometry(canvas,page)).signature!==root.signature)throw Error("viewport moved");
    };
    const shot=async ms=>{
      await pause(frame,ms);
      await validate();
      return capture(page,root.clip);
    };
    if(mobile)pad=await stick(frame);
    const drag={
      input:amount=>horizontal(frame,canvas,mobile,amount),
      action:mobile?"Drag right and left, then left and right across the scene.":"Drag right and left with the mouse, then left and right.",
      controls:mobile?"Drag horizontally on the right side of the scene to change the view.":"Drag horizontally with the mouse to change the view."
    };
    const side=mobile?pad&&{
      input:amount=>horizontal(frame,pad,true,amount,true),
      action:"Push the left stick right and left, then left and right.",
      controls:"Push the left stick sideways to move the view."
    }:{
      input:amount=>strafe(frame,amount),
      action:"Hold D, then A. Repeat in the opposite order.",
      controls:"Hold A or D to move the view sideways."
    };
    for(const test of [drag,side]){
      if(!test||deadline-Date.now()<4500)continue;
      await validate();
      if(!mobile&&test===drag){
        const {x,y,width,height}=root.r;
        const px=x+width*.61,py=y+height*.43,v=page.viewportSize();
        if(px<1||py<1||px>=v.width||py>=v.height)continue;
        await page.mouse.move(Math.round(px),Math.round(py));
      }
      let idle=await shot(490),rest=await shot(640);
      if(!still(idle,rest)){
        idle=rest;
        rest=await shot(880);
      }
      let state=begin(idle,rest);
      if(!state)continue;
      // Opposite order on the second cycle rules out a simple oscillation.
      // Use a different travel distance and unequal rest times as well.
      const order=[1,-1,-.82,.82];
      for(const [i,amount] of order.entries()){
        await validate();
        if(!await test.input(amount)){state=null;break;}
        let peak=await shot([460,520,410,590][i]),settled=await shot([370,510,440,340][i]);
        if(!still(peak,settled)){
          peak=settled;
          settled=await shot(620);
        }
        state=step(state,peak,settled);
        if(!state)break;
      }
      const response=observed(state);
      if(!response)continue;
      await validate();
      const {count,regions,motion}=response;
      return {action:test.action,result:count+" scene landmarks in "+regions+
        " regions moved sideways and returned twice. Median shifts on a 192 px sample were "+
        motion.join(", ")+" px, with the view still between moves.",controls:test.controls};
    }
    return null;
  }catch{return null;}
  finally{
    for(const handle of [pad,canvas,doc])if(handle)await handle.dispose().catch(()=>{});
  }
}
module.exports=probe;
module.exports.probe=probe;
module.exports.helpers={image,still,fixed,landmarks,patch,correlation,spans,median,subject,safe,geometry,ready,capture,stick,pause,excluded,WIDTH,HEIGHT,RADIUS};

// Offline tests use deterministic textured terrain, no browser, network,
// real game assets, screenshot persistence or system-level interactions.
function selfTest(){
  const assert=require("node:assert/strict");
  let seed=0x5343454e;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)>>>8)/16777216;
  const side=400,source=Uint8Array.from({length:side*side},()=>rand()*252);
  const texel=(x,y)=>{
    const i=(x+104)+(y+104)*side;
    const v=(j)=>source[j]*2+source[j-1]+source[j+1];
    return (v(i)*2+v(i-side)+v(i+side))/16;
  };
  function frame(dx,opts={}){
    const bytes=new Uint8Array(WIDTH*HEIGHT);
    for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
      const k=y*WIDTH+x;
      const shift=opts.parallax?dx*(.85+y*.002):dx;
      const u=opts.zoom?(x-WIDTH/2)/(1+dx*.01)+WIDTH/2:x+shift;
      const v=opts.zoom?(y-HEIGHT/2)/(1+dx*.01)+HEIGHT/2:y;
      const x0=Math.floor(u),y0=Math.floor(v),rx=u-x0,ry=v-y0;
      const blend=j=>texel(x0,j)*(1-rx)+texel(x0+1,j)*rx;
      let sample=blend(y0)*(1-ry)+blend(y0+1)*ry;
      if(opts.hud&&(y<27||x<22))sample=texel(x,y);
      if(opts.small&&!(x>67&&x<115&&y>36&&y<81))sample=texel(x,y);
      if(opts.flat)sample=132;
      if(opts.checker)sample=((x+dx>>2)+(y>>2))%2?22:197;
      if(opts.noise)sample+=(rand()-.5)*opts.noise;
      bytes[k]=Math.max(0,Math.min(255,sample));
    }
    return image(bytes);
  }
  const simulate=(path,opts={})=>{
    let state=begin(frame(0,opts),frame(0,opts));
    for(const n of path)state=step(state,frame(n,opts),frame(n,opts));
    return observed(state);
  };
  const valid=[8,0,-6,0];
  const simple=simulate(valid);
  assert(simple&&simple.count>=35);
  assert.deepEqual(simple.motion,[-8,8,6,-6]);
  assert(simulate([-8,0,6,0],{noise:5,hud:true}));
  assert(simulate([8,1,-6,0],{parallax:true,noise:4}));
  assert.equal(begin(frame(0),frame(5)),null,"moving baseline");
  assert.equal(step(begin(frame(0),frame(0)),frame(6),frame(10)),null,"motion after release");
  for(const p of [[0,0,0,0],[7,14,21,28],[7,0],[7,0,7,0],[7,0,-6,-10],[1,0,-1,0]])
    assert.equal(simulate(p),null,"accepted "+p.join(","));
  for(const opts of [{small:true},{flat:true},{checker:true},{zoom:true},{noise:100}])
    assert.equal(simulate(valid,opts),null,"accepted "+JSON.stringify(opts));
  console.log("Two opposed cycles passed. Rejected drift, motion after release, single cycles, bouncing, zoom, jitter, moving overlays, blank frames, repeating patterns and noise.");
}
if(require.main===module&&process.argv[2]==="--self-test")selfTest();
