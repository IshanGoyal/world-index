"use strict";
// Read-only observations in a disposable Playwright game frame. The caller
// independently checks document delivery, pixels and the submitted identity.
// The only changes to the game come from actual keyboard, mouse or touch input.
const path=require("node:path");
const root=path.basename(__dirname)==="tests"?path.join(__dirname,".."):path.join(__dirname,"ph");
const catalog=require(path.join(root,"scripts/live-worlds.cjs")).inputs().worlds.concat(require("../review/candidates-dec27.json"));
const hosted=require(path.join(root,"src/hosted-list.js"));
const reviewed=new Set(`
de995caae043 3d7082b92f62 c12987599139 57ba90a091bd 7e90bf79e382 20a3c262bc3d 86f7bc25fd5c 5c6072b4d952
095f1af652e5 90ba31eba854 72120d1ebec6 a3171f949037 b1c0830cd862 6a7c2d98bdb2 46f4415395a7 8db998063647
89a604c802f4 ef0cb26f7dcc 03bc21bafb21 c24c0c2aa014 94b7cd72e87e 5a022f475ab1 b27eaba52730 a74723e5911d
fbd49154a2b5 3d58373608c6 fa16372d1046 978b23c25878 53ac7d8265f4 b025500c294d 0477278b746a d4a6739151fb
747b97c5450e 8b6ee0adc725 a89d3d475979 a9f2abbd1eaa d9fd9a6f0682 1475643dfd6a 302c9c35d3fc af91987f18bc
48b6991ae2f2 807afcd3d082 3ecf9e79434f 8d4664dc526e 4d38cde4755d 6da11a5d4b26 e85349608f5d 855e69e311ed
1aaede20e1ee c6735a171d9e 90554bbf6b21 489542439e07 5fd1560a133c 1871be7d1f09 14542ff79f15 227755cd2406
9decb6a08423 f0d742926d96 a11f99943077 c8f94ac78694 8d40365c8f71 6b69b13fbcfb bc8b6ba83d84 4dd13387503d
26b628a0a623 7d22b5252f1c 40d23613bf27 0492c39504b9 ca235d36747b c0f3f5c50be5 fc9df8efceec 965f971ca369
33166ac2e97e a5f326a79f07 030e8a7e2812 07066da3db99 ef7a8f89730a d3286bef41ff 305b67d51725 c8bff650dcd7
1972c896e01a bf9dc4e91984 dfbb6f601bf6 372c27acf127 585205411d2a ce56c2c4d721 ba5c3ff1aec0 63804435f1d7
1b0c9ed4a7ee bc737f2c4b3f 52d4ba3b77e4 0bb31bfc7cbe 5691341cf20c e5c8395cc25f 4ddb0d2cacfe f500a5a51cf0
7f91fc2258a0 6608cbfc438c f5ad56ae5f23 d1bb9dc841c1 c25366c6e0a1 f81c836efbfd 91b861114c45 89fd306719c3
40ebf1eecdfa ae373729025a 3568b4caba24 bf17b66f68ad 63c4c1227933 8d519dad6689 ce6e641bef85 30eaf851e9aa
2529d7fcc076 dac267b2f526 58ad7326c169 7d7d0ddbc003 a05538112662 d9492cefea67 3d4df0e54509 af644eb7765a
66aa85e95e9d 8f382f04beac 8f53bacb52ca f6d3b00eba72 87649746febe 9ed33174b730 6935ed82df9d 51ed60c45714
e98e095eb055 a651daac9d49 e5c6d3916c58 39f7c230b3e3 bf8c052e4b88 e609c50aeafc 953c18f60eb3 569599bb1f1a
b8ba548e4b56 ad94235d4b1f 04c4658efce0 90cc0756c607 e7ab891a501e 35e33f9adb11 445275674258 f8b03c9d7f87
3356cf848794 054d06aac140 debad8e93a29 ced8d4f874b4 9e2b7fa1b098 86be3e9a25cd 42485e6a5165 9ecca1056d03
38756173824a f3728cc74d11 63e9ec9b2676 884c82e23865 dfa349e642b9 9c997ac7c8f6 f5c2c6184b65 47405379ee9a
e3cc09811c2c 428dd2e5c7ca e64ce7920d83 d800aed5007a 85af8c3216e2 7ef36e8a7150 3b0cecf47eb1 30c6a41b971d
16e32ceef9fa 23830bca57f3 81c55882048f d8602a756a06 be3c100ded72 271b31f767ed ce0444610317 add561bda338
a611d2e180de c72e8a1ca5ab 69d974ad7edd bce6ef71780f 8724d18e9b56 9645f6f202f6 e6d305b251ab 43a0ca99b6de
84aece4c4e21 e34b7c3b7f95 c51e0f809bf7 7da681e56ba3 a877a82d3c01 0edb36d819f1 19068000e4eb 437cab632505
757edc90a387 a823bd2c501a cbaf088e183e e1430a32a099 e3a013f0e138
`.trim().split(/\s+/));
const queueFile=path.join(root,"review/queue-dec27.json");
if(require("node:fs").existsSync(queueFile))for(const id of require(path.join(root,"scripts/review-gaps.cjs")).targets(require(queueFile)))reviewed.add(id);
for(const g of hosted)if(!g.mirrorOnly)reviewed.add(g.id);
const subjects=new Map(catalog.filter(w=>reviewed.has(w.id)).map(w=>[w.id,w]));
for(const g of hosted)if(reviewed.has(g.id)){
  const w=subjects.get(g.id)||g.supplement;
  if(w&&w.url===g.url)subjects.set(g.id,{...w,hostedUrl:g.hostedUrl});
}
const exactLaunch={
  de995caae043:/^start shift$/i,"94b7cd72e87e":/^enter (the )?city$/i,
  "53ac7d8265f4":/^enter campus\b/i,"8b6ee0adc725":/^начать смену/iu,
  a89d3d475979:/^solo(?: play)?$/i,"90554bbf6b21":/^new game$/i,
  "8d40365c8f71":/^carry the light$/i,a5f326a79f07:/^free roam$/i,
  "8f53bacb52ca":/^(free ride|downhill)$/i,a651daac9d49:/^start free drive$/i,
  "90cc0756c607":/^let the mischief begin$/i,"9ecca1056d03":/^begin dive$/i,
  e3cc09811c2c:/^enter the world$/i,e64ce7920d83:/^play arcade$/i,
  "23830bca57f3":/^start game$/i,"8724d18e9b56":/^(start riding|ride)$/i,
  "9645f6f202f6":/^arcade$/i, "437cab632505":/^(?:\[\s*)?Explore(?:\s*\])?(?:\s*Solo)?$/i,
  "7da681e56ba3":/^进入展馆$/,e1430a32a099:/^explore on foot$/i,
  e3a013f0e138:/^play early with reduced detail$/i,
  "66aa85e95e9d":/^dive in$/i,"8f382f04beac":/^come aboard$/i,
  fc9df8efceec:/^free drive$/i
};
const launch=/^(?:play solo|explore solo|single[ -]player|start (?:shift|driving|game|flight|race|riding|mission|walking|run|playing)|click to play|tap to play|free (?:drive|roam|flight|play|ride)|explore on foot|enter (?:the )?(?:game|city|world|campus)|walk the campus|walk around|start|begin|play(?: now| game)?|explore(?: now)?|jogar|iniciar juego|empezar juego|начать игру|начать|играть|开始探索|开始游戏|開始|スタート|시작하기)[! →›»]*$/i;
const hazard=/(?:sign in|log in|register) to (?:continue|play)|agree to (?:our |the )?terms|accept (?:the )?terms|confirm your age|verify your age|enter your (?:name|email|age)|connect (?:your )?wallet|purchase required|age verification/i;
const requiresConsent=new Set(["84aece4c4e21","c51e0f809bf7"]);
const forbidden="a,form,input,textarea,select,[form],[contenteditable]:not([contenteditable=false]),[role=textbox],[role=link],[inert],iframe";
const args={timeout:2300};
const delay=(frame,ms)=>frame.page().waitForTimeout(ms);
function guard(node,selectors){
  if(!node.isConnected||node.disabled||node.form||node.closest(selectors))return false;
  const r=node.getBoundingClientRect(),t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
  return !!t&&node.contains(t)&&!t.closest(selectors)&&node.checkVisibility({opacityProperty:true,visibilityProperty:true});
}
async function safe(frame){
  if(!await frame.evaluate(({pattern,selectors})=>{
    if(document.activeElement?.closest(selectors))return false;
    if(new RegExp(pattern,"i").test(document.body.innerText.slice(0,8000)))return false;
    return ![...document.querySelectorAll('input[type=password],input[type=email],form input:not([type=hidden]),[role=textbox]')]
      .some(n=>n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length);
  },{pattern:hazard.source,selectors:forbidden}))throw Error("guarded UI");
}
async function target(f,re,allowText=false){
  const buttons=f.getByRole("button",{name:re});
  for(const group of allowText?[buttons,f.getByText(re)]:[buttons]){
    for(const el of (await group.all()).slice(0,3)){
      if(await el.isVisible()&&await el.evaluate(guard,forbidden,args))return el;
    }
  }
}
async function click(f,el,mobile){
  await safe(f);
  if(!el||!await el.evaluate(guard,forbidden,args))return false;
  if(mobile)await el.tap(args);else await el.click(args);
  return true;
}
async function keys(f,list,during){
  await safe(f);
  const h=await f.frameElement();
  try{await h.focus();}finally{await h.dispose();}
  const page=f.page(),kb=page.keyboard,down=[];
  if(!await f.evaluate(({activate,selectors})=>document.hasFocus()&&
    !document.activeElement?.closest(selectors+(activate?",button,[role=button]":"")),
    {activate:list.some(k=>k==="Enter"||k==="Space"),selectors:forbidden}))return;
  try{
    for(const k of list){await kb.down(k);down.push(k);}
    return await during();
  }finally{for(const k of down.reverse())await kb.up(k);}
}
// Only touch the visible, hit-tested part of the selected control. The
// coordinates passed to CDP are absolute, including nested iframe offsets.
async function gesture(f,el,mobile,from,to,during){
  await safe(f);
  if(!el)return;
  const hit=await el.evaluate((n,{from,to,selectors})=>{
    const r=n.getBoundingClientRect();
    if(!r.width||!r.height||n.closest(selectors)||n.disabled||n.form||!n.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
    for(let k=0;k<=6;k++){
      const at=i=>from[i]+(to[i]-from[i])*k/6;
      const t=document.elementFromPoint(r.left+at(0)*r.width,r.top+at(1)*r.height);
      if(!t||!n.contains(t)||t.closest(selectors))return false;
    }
    return true;
  },{from,to,selectors:forbidden},args);
  if(!hit)return;
  const r=await el.boundingBox(args),page=f.page(),v=page.viewportSize();
  if(!r||!v)return;
  const point=t=>({x:Math.round(r.x+r.width*(from[0]+(to[0]-from[0])*t)),y:Math.round(r.y+r.height*(from[1]+(to[1]-from[1])*t))});
  if([point(0),point(1)].some(p=>p.x<1||p.y<1||p.x>=v.width||p.y>=v.height))return;
  const moving=from[0]!==to[0]||from[1]!==to[1],p=point(0);
  if(!mobile){
    await page.mouse.move(p.x,p.y);
    await page.mouse.down();
    try{
      for(let i=1;moving&&i<=8;i++){const q=point(i/8);await page.mouse.move(q.x,q.y);await delay(f,32);}
      return await during();
    }finally{await page.mouse.up();}
  }
  const s=await page.context().newCDPSession(page);
  const send=(type,touchPoints)=>s.send("Input.dispatchTouchEvent",{type,touchPoints});
  try{
    await send("touchStart",[p]);
    for(let i=1;moving&&i<=8;i++){await delay(f,32);await send("touchMove",[point(i/8)]);}
    return await during();
  }finally{try{await send("touchEnd",[]);}finally{await s.detach();}}
}
async function control(f,selector,min=14){
  for(const el of (await f.locator(selector).all()).slice(0,18)){
    const r=await el.boundingBox(args);
    if(r&&Math.min(r.width,r.height)>=min&&r.width<=280&&r.height<=260&&await el.evaluate(guard,forbidden,args))return el;
  }
}
async function prepare(f,id,mobile){
  await safe(f);
  const entry=await (exactLaunch[id]?target(f,exactLaunch[id],true):null)||await target(f,launch);
  if(entry){
    if(await click(f,entry,mobile))await delay(f,2000);
  }else if(!mobile){
    const prompt=(await f.locator("body").innerText(args)).match(/press\s+(?:the )?(enter|space)(?: key|bar)?\s+to\s+(?:start|enter|play|begin)/i);
    if(prompt){
      await keys(f,[/^enter$/i.test(prompt[1])?"Enter":"Space"],()=>delay(f,100));
      await delay(f,1700);
    }
  }
}
async function board(f){
  let best,max=0;
  for(const el of (await f.locator("canvas:visible").all()).slice(0,18)){
    const r=await el.boundingBox(args);
    if(r&&r.width>=160&&r.height>=110&&r.width*r.height>max&&
      await el.evaluate(n=>n.width>32&&n.height>32&&n.checkVisibility({opacityProperty:true,visibilityProperty:true}),null,args)){
      best=el;max=r.width*r.height;
    }
  }
  return best;
}
const extra=path.join(root,"review/candidates-dec27.json");
if(require("node:fs").existsSync(extra)){
  for(const w of require(extra))if(typeof w.id==="string"&&w.name&&w.url&&!subjects.has(w.id))
    subjects.set(w.id,{...w,extra:true});
}
// Called inside the frame. Observe which rendering programs the world
// actually uses. Read existing view uniforms, never write uniforms, draw
// pixels, call game commands or inspect texture contents.
function watch(canvas){
  const programs=new Map(),restore=[],seenGL=new WeakSet();
  let sequence=0;
  function add(gl,p){
    if(!p||programs.has(p)||programs.size>=48)return;
    programs.set(p,{gl,id:++sequence});
  }
  function wrap(proto,key,observe){
    if(!proto)return;
    const descriptor=Object.getOwnPropertyDescriptor(proto,key);
    if(!descriptor?.writable||typeof descriptor.value!=="function")return;
    function trace(...args){
      const reply=Reflect.apply(descriptor.value,this,args);
      try{if(this.canvas===canvas)observe(this,args);}catch{}
      return reply;
    }
    Object.defineProperty(proto,key,{...descriptor,value:trace});
    restore.push(()=>{if(proto[key]===trace)Object.defineProperty(proto,key,descriptor);});
  }
  try{
    for(const Class of [window.WebGLRenderingContext,window.WebGL2RenderingContext]){
      wrap(Class?.prototype,"useProgram",(gl,a)=>add(gl,a[0]));
      const discover=gl=>{
        if(!seenGL.has(gl)){seenGL.add(gl);add(gl,gl.getParameter(gl.CURRENT_PROGRAM));}
      };
      for(const op of ["uniformMatrix4fv","uniform3fv","uniform3f","drawArrays","drawElements"])
        wrap(Class?.prototype,op,discover);
    }
  }catch{for(const undo of restore.reverse())undo();throw Error("observation unavailable");}
  const vector=(x,y,z)=>[x,y,z].every(Number.isFinite)?[x,y,z]:null;
  const visible=n=>n&&n.checkVisibility({opacityProperty:true,visibilityProperty:true})&&n.getClientRects().length;
  function read(){
    if(!visible(canvas)||!canvas.isConnected||document.hidden)throw Error("scene lost");
    const out={position:{},look:{},speed:{},height:{},scroll:[scrollX,scrollY]};
    // Read eye uniforms even when the material optimizes the view matrix
    // away. A model-view alone is never evidence of camera movement.
    for(const [p,s] of programs){
      const gl=s.gl;
      if(!gl.isProgram(p)||gl.isContextLost())continue;
      if(!s.checked){
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))continue;
        s.checked=true;
        const find=(...names)=>{
          for(const name of names){
            const loc=gl.getUniformLocation(p,name);
            if(loc!=null)return loc;
          }
        };
        s.loc=find("viewMatrix","uViewMatrix","u_viewMatrix","u_view","uView","view","matrix_view","u_view_matrix","view_matrix","matView","cameraViewMatrix");
        s.eye=find("cameraPosition","uCameraPosition","u_cameraPosition","cameraPos","uCameraPos","u_cameraPos","camera_position","u_camera_position","view_position","viewPos","uViewPos","eyePosition","uEyePosition","_WorldSpaceCameraPos");
        if(s.loc==null)s.inverse=find("viewMatrixInverse","inverseViewMatrix","viewInverse","uInverseView","cameraMatrixWorld","uCameraMatrixWorld");
        if(s.loc==null&&s.inverse==null){
          s.model=find("modelMatrix","uModelMatrix","matrix_model");
          if(s.model!=null)s.mv=find("modelViewMatrix","uModelViewMatrix","matrix_modelView");
        }
      }
      if(s.eye!=null){
        const v=gl.getUniform(p,s.eye);
        if((v?.length===3||v?.length===4)&&vector(v[0],v[1],v[2])){
          out.position["eye"+s.id]=[v[0],v[2]];
          out.height["eye"+s.id]=v[1];
        }
      }
      let a;
      if(s.loc!=null)a=gl.getUniform(p,s.loc);
      else if(s.inverse!=null)a=gl.getUniform(p,s.inverse);
      else if(s.mv!=null){
        // V = (V M) M^-1. Cancel the model's transform on this program
        // before measuring anything. Reject singular and non-rigid views.
        const m=gl.getUniform(p,s.model),mv=gl.getUniform(p,s.mv);
        if(m?.length!==16||mv?.length!==16||!window.DOMMatrix)continue;
        a=new DOMMatrix(mv).multiply(new DOMMatrix(m).inverse()).toFloat64Array();
      }
      if(a?.length!==16||Math.abs(a[15]-1)>1e-6||Math.hypot(a[3],a[7],a[11])>1e-6||!a.every(Number.isFinite))continue;
      const row=n=>[a[n],a[n+4],a[n+8]];
      if([0,1,2].some(n=>Math.abs(Math.hypot(...row(n))-1)>.002||
        Math.abs(row(n).reduce((sum,x,i)=>sum+x*row((n+1)%3)[i],0))>.002))continue;
      const k="view"+s.id;
      if(s.inverse!=null){
        out.position[k]=[a[12],a[14]];
        out.height[k]=a[13];
        out.look[k]=[a[8],a[9],a[10]];
        continue;
      }
      const pos=n=>-(a[n]*a[12]+a[n+1]*a[13]+a[n+2]*a[14]);
      out.position[k]=[pos(0),pos(8)];
      out.height[k]=pos(4);
      out.look[k]=row(2);
    }
    // Named, readable player coordinates and in-game minimap markers are
    // also valid when an engine renders without an exposed view matrix.
    let p,cam;
    try{if(typeof player==="object")p=player;}catch{}
    try{if(typeof camera==="object")cam=camera;}catch{}
    const list=[p,window.player,window.game?.player,window.state?.player,window.avatar,
      window.playerMesh,window.playerGroup,window.car,window.vehicle,window.plane,window.bike,cam,window.camera,
      window.game?.camera,window.controls?.object?.isCamera&&window.controls.object,window.playerObject,window.playerPosition,
      window.playerPos,window.character,window.carMesh,window.aircraft,window.scene?.activeCamera];
    list.forEach((entry,i)=>{
      if(!entry||entry.nodeType)return;
      const pt=entry.position||entry.pos||entry;
      if(!Number.isFinite(pt.x)||!Number.isFinite(pt.z??pt.y))return;
      const k=(entry.isCamera?"camera":"player")+i;
      out.position[k]=[pt.x,pt.z??pt.y];
      if(Number.isFinite(pt.y)&&Number.isFinite(pt.z))out.height[k]=pt.y;
      const m=entry.isCamera&&entry.matrixWorld?.elements;
      if(m?.length===16&&vector(m[8],m[9],m[10]))out.look[k]=[m[8],m[9],m[10]];
    });
    const mark=document.querySelector("#playerMarker,#player-marker,#playerDot,#player-dot,#miniPlayer,#minimap-player,.minimap .player,.player-marker,.player-dot,.mapboxgl-user-location-dot");
    if(visible(mark)){
      const r=mark.getBoundingClientRect();
      if(r.width>1&&r.width<80&&r.height>1&&r.height<80&&r.left>=0&&r.top>=0&&r.right<innerWidth&&r.bottom<innerHeight)
        out.position.marker=[r.left+r.width/2,r.top+r.height/2];
    }
    const hud=document.body.innerText.slice(0,12000).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[\u200e\u200f\u061c]/g,"");
    let i=0;
    for(const m of hud.matchAll(/(?:^|[^\d.,-])(\d{1,4}(?:[.,]\d+)?)\s*(km\s*\/?\s*h|kph|mph|kts?|knots|m\/s|км\/ч|كم\s*\/\s*س)(?!\p{L})/giu)){
      const unit=m[2].replace(/\s+/g,"").toLowerCase();
      out.speed[unit+"#"+i++]=Number(m[1].replace(",","."));
    }
    for(const el of document.querySelectorAll('#speed,#speedValue,#speed-value,#speedNum,#speed-num,#hudSpeed,.speed-value,.speed-num,[data-hud="speed"],#airspeed,#speedometer .value,.hud-speed,.speedometer-value')){
      if(visible(el)&&/^\d{1,4}(?:\.\d+)?$/.test(el.innerText?.trim()))out.speed["gauge#"+i++]=Number(el.innerText.trim());
    }
    const h=hud.match(/(?:altitude|elevation|alt)\s*[:=]?\s*(-?\d+(?:\.\d+)?)\s*(?:m|ft)\b/i);
    if(h)out.height.altitude=Number(h[1]);
    const angle=hud.match(/(?:heading|yaw|bearing)\s*[:=]?\s*(-?\d+(?:\.\d+)?)\s*°/i);
    if(angle){const r=Number(angle[1])*Math.PI/180;out.look.heading=[Math.sin(r),0,Math.cos(r)];}
    return out;
  }
  return {read,stop(){for(const undo of restore.reverse())undo();programs.clear();}};
}
const diff=(a,b)=>a.map((x,i)=>x-b[i]);
const norm=a=>Math.hypot(...a);
const dist=(a,b)=>a&&b?norm(diff(a,b)):Infinity;
const units=k=>k==="marker"?"screen pixels":"scene units";
const round=v=>Number(v.toFixed(3));
function stable(a,b,c,group,key,tol){
  const val=s=>s[group][key];
  if([a,b,c].some(x=>!Object.hasOwn(x[group],key)))return false;
  return Array.isArray(val(a))?dist(val(a),val(b))<=tol&&dist(val(a),val(c))<=tol:
    Math.abs(val(a)-val(b))<=tol&&Math.abs(val(a)-val(c))<=tol;
}
function reversed(start,peak,end,threshold){
  if(!start||!peak||!end)return false;
  const f=diff(peak,start),r=diff(end,peak),a=norm(f),b=norm(r);
  return a>=threshold&&b>=threshold*.6&&dist(end,start)<.70*a&&
    f.reduce((sum,x,i)=>sum+x*r[i],0)<-.75*a*b;
}
function proof(action,result,controls=action){return {action,result,controls};}
async function verify(f,w,mobile,canvas,observed){
  const wait=ms=>delay(f,ms);
  const read=()=>observed.evaluate(o=>o.read());
  const hud=()=>f.locator("body").innerText(args);
  const tags=[...(Array.isArray(w.modes)?w.modes:[]),...(Array.isArray(w.tags)?w.tags:[])].join(" ");
  const world=/\b(Walk|Drive|Explore|Fly|Cycle|Sail|Swim|Orbit|Map|Ride|Train|Dive|Transit|Race|Snowboard|Ski|Skate|Surf)\b/i.test(tags);
  const mode=/1.4 to (?:walk|switch modes)/i.test(w.controls||"");
  const mobileStick=mobile&&await control(f,'[id*="joy" i],[class*="joystick" i],[class*="joypad" i],[class*="joy-base" i],[id*="stick" i],[class*="stick-base" i],[class*="virtual-stick" i],[aria-label*="joystick" i],#movePad',46);
  const accel=mobile&&(await target(f,/^(?:gas|go|pedal|throttle|accelerate|accelerator|forward|move forward|acelerar|acelerador|газ|вперёд|前进|加速|↑|▲)$/i)||
    await control(f,'#gas,#btnGas,#throttle,#accelerate,#btnForward,#forward,[data-action="accelerate"],[data-key="w"],[data-key="ArrowUp"],[aria-label="Throttle" i]'));
  const center=[.5,.5];
  const timed=async(ms=500)=>{await wait(ms);return read();};
  const stationary=async()=>[await read(),await timed(470),await timed(520)];
  const during=async()=>[await timed(430),await timed(710),await timed(760)];
  const input=(go,fn)=>{
    if(!mobile){
      const throttle=w.id==="a877a82d3c01";
      const horizontal=["a05538112662","ad94235d4b1f","9645f6f202f6"].includes(w.id);
      return keys(f,throttle?[go?"z":"x"]:horizontal?(go?["d","ArrowRight"]:["a","ArrowLeft"]):(go?["w","ArrowUp"]:["s","ArrowDown"]),fn);
    }
    if(go&&accel)return gesture(f,accel,true,center,center,fn);
    if(mobileStick)return gesture(f,mobileStick,true,center,[.5,go ? .08 : .92],fn);
    if(world||w.id==="054d06aac140"||w.id==="271b31f767ed")
      return gesture(f,canvas,true,[.19,.68],[.19,go ? .48 : .88],fn);
  };
  const hand=mobile?(accel?"Hold the forward control":mobileStick?"Push the stick up":"Drag up on the lower left"):
    w.id==="a877a82d3c01"?"Hold Z":["a05538112662","ad94235d4b1f","9645f6f202f6"].includes(w.id)?"Hold D and Right Arrow":"Hold W and Up Arrow";
  // A newly attached observer has not seen a draw yet. Give the renderer
  // an opportunity to present and then take three idle samples using the
  // same program, even on a slow software GPU.
  await wait(420);
  let idle=await stationary();
  // Event-driven renderers can be completely idle at rest. Wake them
  // through the same guarded input and discard that entire first move.
  // No title can qualify on a wake-up or a transition out of a menu.
  if(world&&["position","look","speed"].every(g=>!Object.keys(idle[2][g]).length)){
    const woke=await input(true,async()=>{await wait(280);return true;});
    if(woke){
      await wait(850);
      if(await target(f,launch))return null;
      idle=await stationary();
    }
  }
  if(["position","look","speed"].some(g=>!Object.keys(idle[0][g]).length&&Object.keys(idle[2][g]).length))
    idle=[idle[2],await timed(480),await timed(500)];
  const stableKeys=(group,tolerance)=>Object.keys(idle[2][group]).filter(k=>stable(...idle,group,k,tolerance));
  // An idle near-zero gauge must rise over two distinct samples under a
  // real held control. Do not promote a run timer, score or single change.
  const gauges=stableKeys("speed",.08).filter(k=>idle[2].speed[k]<=.3);
  const positions=Object.keys(idle[2].position).filter(k=>idle.every(v=>v.position[k]));
  const subject=k=>k==="marker"?"map marker":/camera|view|eye/.test(k)?"viewpoint":"player";
  // Require spatial progress during both halves of the hold. Compare
  // movement with the scene's own idle noise, including camera breathing.
  const travel=(rest,move,k)=>{
    if(!move||[...rest,...move].some(v=>!v.position[k]||dist(v.scroll,idle[2].scroll)>.5))return 0;
    const from=rest[2].position[k];
    const drift=Math.max(...rest.map(v=>dist(v.position[k],from)));
    const [a,b,c]=move.map(v=>dist(from,v.position[k]));
    if(c<Math.max(k==="marker"?4:.016,drift*16)||c>100000)return 0;
    if(a>c*.85||b<a+c*.04||c<b+c*.04)return 0;
    return c;
  };
  const stopped=(first,rest,k,d)=>{
    const end=first[2].position[k];
    return rest.every(v=>dist(v.position[k],end)<=d*.42&&dist(v.scroll,idle[2].scroll)<=.5)&&
      stable(...rest,"position",k,d*.055);
  };
  const settle=async()=>[await timed(540),await timed(440),await timed(580)];
  const coins=w.id==="a05538112662",pumpkins=w.id==="90cc0756c607";
  const counter=async()=>Number((await hud()).match(coins?/\bcoins?\s*[:×x]?\s*(\d+)\b/i:/\b(?:score|pumpkins?)\s*[:×x]?\s*(\d+)\b/i)?.[1]);
  const zero=(coins||pumpkins)&&await counter()===0;
  if(zero)await wait(580);
  if(gauges.length||positions.length||zero){
    const atRest=zero&&await counter()===0;
    const first=await input(true,during);
    if(first){
      if(atRest){
        const count=await counter();
        if(count>0)return proof(hand+".","The "+(coins?"coin count":"score")+" rose from zero to "+count+".",hand+" to collect "+(coins?"coins.":"pumpkins."));
      }
      for(const k of gauges){
        const start=idle[2].speed[k],vals=first.map(x=>x.speed[k]);
        if(!vals.every(Number.isFinite)||vals[2]<start+1||vals[2]>1100||vals[1]<vals[0]||vals[2]<vals[1])continue;
        if(vals[1]<=start||vals[2]<=vals[0])continue;
        const unit=k.startsWith("gauge")?"":" "+k.split("#")[0];
        const mid=vals[1]<vals[2]?vals[1]:vals[0];
        const rise=mid>start?" to "+mid+" and then":"";
        return proof(hand+".","The stationary speed display rose from "+start+rise+" to "+vals[2]+unit+".",hand+" to accelerate.");
      }
      const forward=positions.filter(k=>travel(idle,first,k));
      // Many games smooth the chase camera, have a one-way throttle or
      // stop at obstacles. Reproduce the command from a second stationary
      // position. Both independent moves must settle after key/touch up.
      let reverseFrom=idle[2];
      if(forward.length){
        const rest=await settle();
        const ready=forward.filter(k=>stopped(first,rest,k,travel(idle,first,k)));
        if(ready.length){
          const again=await input(true,during);
          const matches=ready.filter(k=>{
            const d=travel(idle,first,k),e=travel(rest,again,k);
            if(e<.25*d||e>4*d)return false;
            const u=diff(first[2].position[k],idle[2].position[k]);
            const v=diff(again[2].position[k],rest[2].position[k]);
            return u.reduce((sum,x,i)=>sum+x*v[i],0)>.8*d*e;
          });
          if(matches.length){
            const end=await settle();
            for(const k of matches){
              const d=travel(idle,first,k),e=travel(rest,again,k);
              if(!stopped(again,end,k,e))continue;
              return proof(hand+" twice, releasing between holds.",
                "The "+subject(k)+" moved "+round(d)+" and "+round(e)+" "+units(k)+" in the same direction, settling after each release.",
                hand+" to move.");
            }
          }
          // A second hold changes the baseline. Only attempt a reverse
          // from its own starting position and confirmed displacement.
          reverseFrom=rest[2];
          forward.splice(0,forward.length,...ready.filter(k=>travel(rest,again,k)));
        }
      }
      if(forward.length&&(!mobile||!accel)){
        const peak=await timed(300);
        const back=await input(false,during);
        if(back)for(const k of forward){
          const from=reverseFrom.position[k],to=peak.position[k],end=back[2].position[k];
          if(!reversed(from,to,end,k==="marker"?4:.08)||[peak,...back].some(v=>dist(v.scroll,idle[2].scroll)>.5))continue;
          const reverse=mobile?"drag down":hand.includes("Right")?"hold A and Left Arrow":w.id==="a877a82d3c01"?"hold X":"hold S and Down Arrow";
          const remaining=round(dist(from,end));
          return proof(hand+", then "+reverse+".","The stationary "+subject(k)+" moved "+round(dist(from,to))+" "+units(k)+" and returned "+(remaining?"to within "+remaining+" of its start.":"to its starting position."),hand+" to move, then "+reverse+" to reverse.");
        }
      }
      idle=await stationary();
    }
  }
  // Orbit or camera-look requires a previously stable scene, a substantial
  // change of camera direction, and an actual reversal on the same camera.
  // A freely moving showcase, page scroll or one-way camera cut cannot pass.
  const lookKeys=stableKeys("look",.003);
  const viewAllowed=world||/camera|look|orbit|diorama|open world|3d|explore|simulator/i.test(w.name+" "+(w.controls||""));
  if(viewAllowed&&lookKeys.length){
    const from=[.59,.42],to=[.80,.42];
    const drag=async(a,b)=>gesture(f,canvas,mobile,a,b,async()=>{await wait(180);return true;});
    if(await drag(from,to)){
      const mid=await timed(540),peak=await timed(350);
      const changed=lookKeys.filter(k=>dist(mid.look[k],peak.look[k])<.035&&dist(idle[2].look[k],peak.look[k])>.065);
      if(changed.length&&await drag(to,from)){
        const end=await timed(710),hold=await timed(300);
        for(const k of changed){
          const a=idle[2].look[k],b=peak.look[k],c=end.look[k];
          if(!reversed(a,b,c,.065)||dist(c,hold.look[k])>.035)continue;
          if([peak,mid,hold,end].some(v=>dist(v.scroll,idle[2].scroll)>.5))continue;
          const angle=(x,y)=>Math.round(360/Math.PI*Math.asin(Math.min(1,dist(x,y)/2)));
          const cmd=mobile?"Drag on the right side of the scene":"Drag across the scene with the mouse";
          return proof(mobile?"Drag right and then left on the scene.":"Drag right and then left with the mouse.","The view turned "+angle(a,b)+" degrees from rest and reversed "+angle(b,c)+" degrees while the page stayed fixed.",cmd+" to turn the view.");
        }
      }
      idle=await stationary();
    }
  }
  if(world||/Jump|Combat|Run|Survive/i.test(tags)){
    const jump=mobile&&(await target(f,/^(?:jump|saltar|springen|sauter|прыжок|跳跃|ジャンプ)(?:\s*\(space\))?$/i,true)||
      await control(f,'#jump,#jumpBtn,#btnJump,[data-action="jump"],[aria-label="Jump" i]'));
    // Prove lift-off and landing twice. Decorative bobbing and generic
    // changes in the camera's orientation cannot satisfy this check.
    let candidates=stableKeys("height",.008);
    if(candidates.length&&(jump||(!mobile&&/Walk|Jump|Run|Combat/i.test(tags)))){
      for(let i=0;i<2&&candidates.length;i++){
        const base=await read();
        if(mobile){if(!await click(f,jump,true))return null;}
        else await keys(f,["Space"],()=>wait(95));
        const samples=[];
        for(let j=0;j<8;j++)samples.push(await timed(j<4?125:280));
        candidates=candidates.filter(k=>{
          const diffs=samples.map(v=>v.height[k]-base.height[k]);
          const high=Math.max(...diffs.slice(0,5));
          return high>.12&&high<1000&&diffs.slice(0,5).filter(n=>n>high*.28).length>=2&&diffs.slice(-2).every(n=>Math.abs(n)<.12*high);
        });
        if(i===1&&candidates.length){
          const cmd=mobile?"Tap Jump":"Press Space";
          return proof(cmd+" twice, waiting for each landing.","Height rose from rest and returned to ground level after each of two jumps.",cmd+" to jump.");
        }
      }
    }
  }
  const readAfter=async re=>{
    for(let n=0;n<6;n++){await wait(320);if(re.test(await hud()))return true;}
    return false;
  };
  if(mode||w.id==="b025500c294d"||w.id==="e1430a32a099"){
    const flight=w.id==="b025500c294d";
    const switchMode=flight?/^(?:plane|fly|airplane|flight)$/i:/^(?:drive|car)(?:\s+\(?[23]\)?)?$/i;
    const newGauge=flight?/\bairspeed\b|\baltitude\s*:?\s*\d+/i:/\b\d+(?:[.,]\d+)?\s*(?:km\s*\/\s*h|mph)\b/i;
    if(!newGauge.test(await hud())){
      const button=await target(f,switchMode,true);
      let label;
      if(button&&await click(f,button,mobile))label=flight?"Select the plane":"Select Drive";
      else if(!mobile&&!flight){
        const num=w.id==="e1430a32a099"?"3":"2";
        await keys(f,[num],()=>wait(115));label="Press "+num;
      }
      if(label&&await readAfter(newGauge)){
        const actor=flight?"aircraft":"vehicle";
        return proof(label+".","The "+actor+" instrument display appeared with a new "+(flight?"flight":"speed")+" gauge.",label+" to switch to the "+actor+".");
      }
    }
  }
  if(/campus|university|simulator|walkabout|school/i.test(w.name+" "+(w.place||""))||w.id==="a823bd2c501a"){
    // An in-game map must have actual places/navigation and close again
    // in response to the player's second command.
    const map=/Buildings\s*\d+|Places\s*\d+|Landmarks\s*\d+|fast travel|teleport to|resume walk|University Park[\s\S]{0,180}Zoom|DINING\s+Bruin/i;
    if(!map.test(await hud())){
      const item=await target(f,/^map(?:\s+\(?m\)?)?$/i,true);
      const toggle=async close=>{
        if(!mobile)return keys(f,["m"],async()=>{await wait(100);return true;});
        const el=close?await target(f,/^(?:close map|back to campus|resume walk|map)$/i):item;
        return el&&click(f,el,true);
      };
      if(await toggle(false)&&await readAfter(map)&&await toggle(true)){
        await wait(540);
        if(!map.test(await hud())){
          const cmd=mobile?"Tap Map":"Press M";
          return proof(cmd+" and return to the scene.","The campus map showed destinations, then closed on command.",cmd+" to open the map.");
        }
      }
    }
  }
  return null;
}
async function special(f,w,mobile){
  const hud=()=>f.locator("body").innerText(args),wait=ms=>delay(f,ms);
  if(["d800aed5007a","81c55882048f"].includes(w.id)){
    // Only these two games have a reviewed press-to-score mechanic.
    const score=async()=>Number((await hud()).match(/(?:score|점수|points)\s*[:×x]?\s*(\d{1,7})\b/i)?.[1]);
    if(await score()!==0)return null;
    await wait(800);
    if(await score()!==0)return null;
    const game=await board(f);
    const hit=async()=>{
      if(mobile)return click(f,game,true);
      return keys(f,["Space"],async()=>{await wait(90);return true;});
    };
    for(let i=0;i<2;i++){
      if(!await hit())return null;
      await wait(500);
      const points=await score();
      if(points>0){
        const cmd=mobile?"Tap the center of the game":"Press Space";
        return proof(cmd+(i?" twice.":"."),"The score increased from zero to "+points+".",cmd+" to "+(w.id==="d800aed5007a"?"stop the marker.":"punch the opponent."));
      }
    }
  }
  if(w.id==="437cab632505"||w.id==="8d4664dc526e"){
    const before=await hud();
    if(/\bBike\b/i.test(before)){
      if(mobile){
        const bike=await target(f,/^bike$/i,true);
        if(!bike||!await click(f,bike,true))return null;
      }else await keys(f,["b"],()=>wait(110));
      await wait(1100);
      const next=await hud();
      if(!/\bBike\b/i.test(next)&&/\bWalk\b/i.test(next)){
        const cmd=mobile?"Tap Bike":"Press B";
        return proof(cmd+".","The Bike control was replaced by Walk.",cmd+" to switch to cycling.");
      }
    }
  }
  if(w.id==="40d23613bf27"){
    if(!/floodlights/i.test(await hud())){
      const menu=await target(f,/^systems$/i,true);
      if(!menu||!await click(f,menu,mobile))return null;
      await wait(700);
    }
    const on=/floodlights\s*on\b/i,off=/floodlights\s*off\b/i;
    if(!off.test(await hud())||on.test(await hud()))return null;
    for(const state of [on,off]){
      const el=await target(f,/^floodlights(?:\s+(?:on|off))?$/i,true);
      if(!el||!await click(f,el,mobile))return null;
      await wait(620);
      if(!state.test(await hud()))return null;
    }
    return proof("Open Systems and toggle Floodlights twice.","The rover panel switched the lights from OFF to ON and back to OFF.","Open Systems and select Floodlights to toggle the rover lights.");
  }
  if(w.id==="757edc90a387"){
    if(!/walk\s*tap to switch/i.test(await hud()))return null;
    for(const re of [/^walk(?:\s+tap to switch)?$/i,/^run(?:\s+tap to switch)?$/i]){
      const el=await target(f,re,true);
      if(!el||!await click(f,el,mobile))return null;
      await wait(700);
    }
    if(/walk\s*tap to switch/i.test(await hud()))
      return proof("Switch from Walk to Run and back.","The movement selector changed to Run and returned to Walk.","Select Walk to run and Run to walk.");
  }
  if(["0492c39504b9","d3286bef41ff"].includes(w.id)&&!mobile){
    const years=async()=>[...new Set((await hud()).match(/\b(?:18|19|20)\d{2}\b/g)||[])];
    const initial=await years();
    if(initial.length===1){
      await wait(900);
      if((await years()).join()!==initial[0])return null;
      await keys(f,["t"],()=>wait(120));await wait(1300);
      const after=await years();
      if(after.length===1&&initial[0]!==after[0])
        return proof("Press T to switch eras.","The displayed year changed from "+initial[0]+" to "+after[0]+".","Press T to change eras.");
    }
  }
  if(w.id==="7d22b5252f1c"&&!mobile){
    const before=await hud();
    if(/Great Zimbabwe/i.test(before)&&!/Pyramids of Mero/i.test(before)){
      await keys(f,["ArrowRight"],()=>wait(110));await wait(1100);
      const after=await hud();
      if(/Pyramids of Mero/i.test(after)&&!/Great Zimbabwe/i.test(after))
        return proof("Press Right Arrow.","The display advanced from Great Zimbabwe to the Pyramids of Meroë.","Press Right Arrow to visit the next exhibit.");
    }
  }
  return null;
}
async function probe(frame,game,mobile){
  let observer,doc;
  try{
    if(typeof mobile!=="boolean")return null;
    const w=subjects.get(game?.id);
    if(!w||requiresConsent.has(w.id)||w.status==="paused"||w.interstitial||w.unconfirmed)return null;
    const url=new URL(w.hostedUrl||w.url);
    if(url.protocol!=="https:"||url.username||url.password||frame.url()!==url.href)return null;
    if(game.name&&w.name!==game.name)return null;
    if(game.url&&new URL(game.url).href!==new URL(w.url).href)return null;
    if(w.extra&&(!game.url||game.name!==w.name))return null;
    doc=await frame.evaluateHandle(()=>document);
    const same=async()=>!frame.isDetached()&&frame.url()===url.href&&await doc.evaluate(d=>d===document);
    await prepare(frame,w.id,mobile);
    if(!await same())return null;
    let canvas=await board(frame);
    if(!canvas){
      await frame.locator("canvas:visible").first().waitFor({timeout:4300});
      canvas=await board(frame);
    }
    if(!canvas||!await same())return null;
    await safe(frame);
    if(await target(frame,launch)){
      await prepare(frame,w.id,mobile);
      if(!await same()||await target(frame,launch))return null;
    }
    const isMenu=()=>frame.evaluate(()=>/\b(?:press (?:enter|space)|click|tap) to (?:start|play|begin)|\bloading\s*\.{2,}|\bloading\s*\d{1,3}%/i.test(document.body.innerText));
    if(await isMenu()){await delay(frame,2000);if(await isMenu())return null;}
    let result=await special(frame,w,mobile);
    if(!result){
      observer=await canvas.evaluateHandle(watch,null,args);
      result=await verify(frame,w,mobile,canvas,observer);
    }
    if(!result||!await same()||!await canvas.isVisible()||await isMenu())return null;
    await safe(frame);
    return result;
  }catch{return null;}
  finally{
    if(observer){
      try{await observer.evaluate(o=>o.stop());}catch{}
      await observer.dispose().catch(()=>{});
    }
    if(doc)await doc.dispose().catch(()=>{});
  }
}
module.exports=probe;
module.exports.probe=probe;
