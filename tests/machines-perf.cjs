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
