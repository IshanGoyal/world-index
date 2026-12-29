"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const vm = require("node:vm");
const { setImmediate: tick } = require("node:timers/promises");
const { lineup, page } = require("../src/player.js");

function build(credit, fixture, staged=true) {
  const game = lineup.find(entry => entry.credit === credit);
  return page(game,[fixture],"key","https://tour.example",true,staged);
}

// Only the pinned adapter anchors are shared with the original. The fixture
// counts draws, real start transitions and dirtied scenes independently.
const cab = `(()=>{
  let s=false,l="title",v=true,V="cab",p=0,pe=0;
  let ue=Promise.all([q.loaded,document.fonts.ready]).then(()=>!0);
  function R(){l="game";stats.starts++}
  function H(camera){V=camera;q.setCamera(camera);v=true}
  function Ne(){v=false}
  function ae(){const F=n.telemetry();F.bank=_t(n.state.D,n.state.t);
    const ut=he.update(V,F);q.draw(F,p,pe,ut),Ne()}
  function G(pe){R(),p=0,n.restart(pe),H("cab"),he.config(),ae()}
  function Xe(pe){if(s)return;pe>=ze}
  return flags.start=G,flags.dirty=()=>{v=true},ae(),We("loading").remove(),requestAnimationFrame(Xe)
})()`;

async function run(change=()=>{},stall=false) {
  let resolve;
  const loaded=new Promise(done=>{resolve=done});
  const Et=[{id:1},{id:2}],button={disabled:false},hud={},stats={draws:0,starts:0,hud:0,resets:0};
  const rect={width:160,height:90,left:20,bottom:100}, flags={};
  const state=D=>({D,t:0,started:false});
  const env={
    setTimeout(fn){flags.timeout=fn},clearTimeout(){flags.timeout=null},
    stats,flags,Et,window:{__tris:25},devicePixelRatio:1,E:{tier:"low"},
    document:{fonts:{ready:Promise.resolve()}},requestAnimationFrame(){},
    We:id=>id==="playShift"?button:id==="hud"?hud:{remove(){}},
    q:{loaded,setCamera(){},draw(){stats.draws++}},
    n:{state:state(Et[0]),restart(job){this.state=state(job);stats.resets++},telemetry:()=>({})},
    he:{update(){stats.hud++;hud.hidden=false;return rect},config(){}},
    _t:()=>0,r:{width:800,height:480,clientWidth:800,clientHeight:480,
      getContext:()=>({isContextLost:()=>false})}
  };
  vm.runInNewContext(build("oakland",cab), env);
  assert.equal(button.disabled,true);
  assert.equal(stats.draws,0);
  if(stall) {
    flags.timeout();
    assert.equal(button.disabled,false);
    flags.start(Et[0]);
    resolve(); await tick();
    assert.equal(stats.draws,1);
    assert.equal(hud.hidden,false);
    return;
  }
  resolve(); await tick();
  assert.equal(button.disabled,false);
  assert.deepEqual(stats,{draws:1,starts:0,hud:1,resets:0});
  assert.equal(hud.hidden,true);
  change(env,rect);
  flags.start(Et[flags.other?1:0]);
  assert.equal(hud.hidden,false);
  assert.equal(stats.hud,2);
  assert.equal(stats.starts,1);
  assert.equal(stats.resets,1);
  return {stats,flags,Et};
}

test("a fully loaded cab keeps its first frame through a native start only once",async()=>{
  const {stats,flags,Et}=await run();
  assert.equal(stats.draws,1);
  flags.start(Et[0]);
  assert.equal(stats.draws,2);
  assert.equal(stats.resets,2);
  assert(!build("oakland",cab,false).includes("ttStage"));
});

test("stalled Oakland textures fall back to a native draw without a late cab repaint",()=>run(undefined,true));

const phoneBay = `(()=>{
  let n,z,u=false,m=false,N=false,o="home",c=0;
  const i={},R={},a={has:()=>false};
  function oe(){return z||(z=(async()=>(n=zm(i,R,()=>{m=!0}),n?(await n.loaded,u?!1:(n.frame(),Xe(0),N=!0,!0)):(ie(),!1)))(),z)}
  async function ue(job){
    if(!N&&!await oe())return;
    events.push("shift "+job);o="play";n.frame();Xe(0);
  }
  function Xe(){events.push(o)}
  function St(){}
  we("startTouch").onclick=()=>ue(c);
  a.has("play")?ue(0):requestAnimationFrame(()=>requestAnimationFrame(()=>{z||oe()})),requestAnimationFrame(St)
})()`;
const oakland = lineup.find(game=>game.credit==="oakland");
const phonePage = fixture=>page(oakland,[fixture],"key","https://tour.example",true,true,true);

function reserveBay(){
  const events=[],frames=[],button={disabled:false};
  const textures=Promise.withResolvers();
  let timeout;
  vm.runInNewContext(phonePage(phoneBay),{
    events,we:key=>key==="startTouch"?button:null,
    zm() {
      events.push("load");
      return {loaded:events.length===1?textures.promise:Promise.resolve(),frame(){events.push("frame")}};
    },
    requestAnimationFrame(fn){frames.push(fn)},
    setTimeout(fn){timeout=fn},clearTimeout(){timeout=null},
  });
  assert(button.disabled);
  assert.deepEqual(events,[]);
  return {button,events,textures,paint:frames[0],expire:()=>timeout()};
}

test("the phone crane warms its home view without starting a shift",async()=>{
  const {button,events,textures,paint}=reserveBay();
  const preparing=paint();
  assert.deepEqual(events,["load"]);
  assert(button.disabled);
  textures.resolve();
  await preparing;
  assert.deepEqual(events,["load","frame","home"]);
  assert.equal(button.disabled,false);
  await button.onclick();
  assert.deepEqual(events,["load","frame","home","shift 0","frame","play"]);
});

test("a late phone preview cannot paint over a selected shift",async()=>{
  for(const started of [true,false]){
    const {button,events,textures,paint,expire}=reserveBay();
    const preparing=started && paint();
    expire();
    assert.equal(button.disabled,false);
    const shift=button.onclick();
    textures.resolve();
    await (preparing || paint());
    await shift;
    assert.deepEqual(events,["load","shift 0","frame","play"]);
  }
});

test("a failed phone preload permits a fresh load on Start",async()=>{
  for (const late of [false,true]) {
    const {button,events,textures,paint,expire}=reserveBay();
    const preparing=paint();
    if(late)expire();
    textures.reject(Error("Textures unavailable"));
    await preparing;
    assert.equal(button.disabled,false);
    await button.onclick();
    assert.deepEqual(events,["load","load","shift 0","frame","play"]);
  }
});

test("only the reserved touch version forces the phone controls and primes its renderer",()=>{
  const source=`if(override==='1'||media.matches)return useTouch();
    if(!document.documentElement.classList.contains("touch")){const {bakes,cabLines,...maps}=desktop}
    delete window.__berthAssets;`+phoneBay;
  assert(!phonePage(source).includes("media.matches"));
  assert(!phonePage(source).includes("...maps"));
  assert(build("oakland",source).includes("media.matches"));
  assert(!build("oakland",phoneBay).includes("button.disabled"));
  assert(!build("oakland",phoneBay,false).includes("button.disabled"));
  assert(!phonePage(phoneBay.replace("startTouch","changed")).includes("button.disabled"));
  assert.equal(page({...oakland,ref:"other"},[source],"key","https://tour.example",true,true,true),source);
});

test("stale Oakland frames take the original draw path",async()=>{
  for (const change of [
    e=>e.flags.dirty(), e=>e.flags.other=true, e=>e.r.width++, e=>e.E.tier="high",
    e=>e.r.getContext=()=>({isContextLost:()=>true}), (e,rect)=>rect.left++,
    e=>e.n.telemetry=()=>({changed:true}), e=>e.devicePixelRatio++
  ]) assert.equal((await run(change)).stats.draws,2);
});

test("Street retains the same seeded noise and skips only the first covered title image",()=>{
  const input=`function Om(e,t=!1,n=512){let h=32,r=()=>((e=e*16807%2147483647)/2147483647);
    let p=Float32Array.from({length:h*h},()=>r()-.5),x=(g,m)=>p[(g&h-1)+h*(m&h-1)];
    return p}
    Om(714)`;
  const original=vm.runInNewContext(input);
  for (const staged of [true,false]) {
    const candidate=build("san-francisco",input,staged);
    assert(candidate.includes("new Float32Array(h*h)"));
    assert.deepEqual([...vm.runInNewContext(candidate)],[...original]);
    const art='<div class="frontArt" aria-hidden="true"></div>\n    <div class="frontShade"';
    assert(build("san-francisco",art,staged).includes('background-image:${Ee?"":"none"}'));
  }
});
