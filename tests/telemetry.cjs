"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync(require.resolve("../src/telemetry.js"), "utf8");
const root = "https://tabtourist.com/";
function visit({ url = root + "?key=private#q=private", preferences = {}, sample = 1,
                 blocked = false, hosted = [] } = {}) {
  const listeners = {}, clock = {now:0};
  const window = {addEventListener:(key,fn)=>listeners[key]=fn}, scripts = [];
  const context = vm.createContext({
    performance:{now:()=>clock.now}, window, navigator: preferences, location: new URL(url), Math: { max: Math.max, random: () => sample },
    HostedList: hosted,
    catalog: { worlds: [{ id: "demo", name: "Test World" }, {id:"elsewhere", name:"Second"}] },
    document: {
      hidden: false,
      addEventListener: (key,fn) => listeners[key]=fn,
      createElement: () => ({ dataset: {} }),
      head: { appendChild(script) {
        if (blocked) throw new Error("blocked");
        scripts.push(script);
      } },
    },
  });
  const run = () => vm.runInContext(source, context);
  run();
  const events = name => Array.from(window.vaq.slice(2), ([, e]) => e)
    .filter(e => e.name === name).map(e => e.data);
  return { clock, listeners, window, scripts, run, events, document:context.document, stats: window.TourStats };
}

test("creator frame events stay separate from ready, never count as gameplay", () => {
  const {stats, window}=visit();
  stats.frame("demo",1999.7);
  stats.frame("elsewhere",2000);
  stats.frame("unknown",1);
  stats.frame("demo",-1);
  const events=Array.from(window.vaq.slice(2),([,v])=>v);
  assert.deepEqual(events.map(e=>e.name),["creator_frame_load","creator_frame_load"]);
  assert.deepEqual(events.map(e=>e.data.elapsed),["under_2s","2s+"]);
  assert(!JSON.stringify(events).includes("arrival"));
});

test("one sanitized page view per document and sampled performance", () => {
  const { window, scripts, run } = visit({ sample: 0.05 });
  run();
  assert.deepEqual(scripts.map((s) => s.src),
    ["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"]);
  assert(scripts.every(s=>s.fetchPriority==="low"));
  assert.equal(scripts[0].dataset.disableAutoTrack, "1");
  assert.equal(scripts[1].dataset.softNavs, "false");
  for (const q of [window.vaq, window.siq]) {
    assert.equal(q[0][0], "beforeSend");
    assert.equal(q[0][1]({ url: root + "?key=private#q=private" }).url, root);
  }
  assert.equal(window.vaq.length, 2);
  assert.equal(window.vaq[1][0], "pageview");
  assert.equal(window.vaq[1][1].path, "/");
  assert.equal(visit().scripts.length, 1);
});

test("prepared switches use bounded existing results, and only distinct arrivals count", () => {
  const {stats, window} = visit();
  const timing = {action:"next",path:"primed",download:0,graphics:211.25, url:"private"};
  stats.result("demo","skipped",50,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("elsewhere","ready",211.25,timing);
  stats.result("demo","ready",211.25,timing);
  stats.result("demo","ready",100,{...timing,path:"private"});
  const events = window.vaq.slice(2).map(([,v])=>v.data);
  assert.equal(events.length,6);
  assert.deepEqual(Array.from(events,v=>v.arrival),[undefined,"first",undefined,"second",undefined,undefined]);
  assert.equal(events[1].graphics,"200-500ms");
  assert.equal(events[1].transfer,"under_100ms");
  assert.equal(events[1].action,"next");
  assert.equal(events[5].path,undefined);
  assert(!/private|211\.25/.test(JSON.stringify(events)));
});

test("no script on previews, file copies, test browsers or opted-out visits", () => {
  for (const url of ["http://localhost:8080/", "https://tabtourist.com.example.org/",
                     "https://preview.vercel.app/", "file:///site/index.html"])
    assert.equal(visit({ url }).scripts.length, 0);
  for (const preferences of [{ webdriver: true }, { globalPrivacyControl: true }, { doNotTrack: "1" }])
    assert.equal(visit({ preferences }).scripts.length, 0);
});

test("only known IDs, fixed labels and aggregate buckets can enter events", () => {
  const { stats, window } = visit();
  stats.search(0, false);
  stats.search(23, "private correction");
  stats.open("demo");
  stats.load("demo", "start");
  stats.result("demo", "ready", 4300);
  stats.crash("demo");
  stats.open("private");
  stats.search("private");
  stats.load("demo", "private");
  stats.result("demo", "private", 450);
  stats.crash("private");
  const events = JSON.parse(JSON.stringify(window.vaq.slice(2)));
  assert.equal(JSON.stringify(events).includes("private"), false);
  assert.deepEqual(events.map(([, v]) => v.data), [
    { results: "0", corrected: false }, { results: "11+", corrected: true },
    { world: "demo", title: "Test World" }, { world: "demo", title: "Test World", action: "start" },
    { world: "demo", title: "Test World", outcome: "ready", elapsed: "2-5s" }, { world: "demo", title: "Test World" },
  ]);
});

test("a blocked or broken SDK cannot interrupt the app or grow a queue forever", () => {
  assert.equal(visit({ blocked: true }).stats, undefined);
  const { stats, scripts, window } = visit();
  for (let i = 0; i < 500; i++) stats.open("demo");
  // Two first visits and the first share retain their reserved slots.
  assert.equal(window.vaq.length, 99);
  stats.stop("demo", "creator", "start", "home");
  stats.stop("elsewhere", "creator", "next", "shuffle");
  stats.share("elsewhere", "copy");
  assert.equal(window.vaq.length, 102);
  scripts[0].onerror();
  assert.equal(window.vaq.length, 0);
  const broken = visit();
  broken.window.va = () => { throw new Error("unavailable"); };
  broken.stats.load("demo", "next");
});

test("edge rules leave site reads, well-known paths and Vercel collectors available", () => {
  const { routes } = require("../vercel.json");
  const denied = (path, method = "GET") => routes.some((rule) =>
    rule.mitigate?.action === "deny" && (!rule.methods || rule.methods.includes(method)) &&
    new RegExp("^" + rule.src + "$").test(path));
  for (const path of ["/", "/src/app.js", "/assets/example.webp", "/catalog.html", "/play/play.css", "/play/art/brand.webp", "/data/catalog.js"]) {
    assert(!denied(path));
    assert(!denied(path, "HEAD"));
    assert(denied(path, "POST"));
  }
  for (const path of ["/_vercel/insights/view", "/_vercel/insights/event", "/_vercel/speed-insights/vitals"])
    assert(!denied(path, "POST"));
  assert(!denied("/.well-known/acme-challenge/demo"));
  for (const path of ["/.git/config", "/.env.local", "/wp-login.php", "/xmlrpc.php"])
    assert(denied(path));
});

test("tour depth, visible time and outbound clicks stay separate from actual readiness",()=>{
  const {window,stats,clock,listeners}=visit();
  stats.stop("demo","creator","start","home");
  stats.creatorStatus("demo","slow");
  stats.creatorStatus("demo","timeout");
  stats.creatorStatus("demo","retry");
  stats.frame("demo",2000);
  clock.now=1200;
  stats.browse(true);
  clock.now=31000;
  stats.browse(false);
  stats.stop("elsewhere","pin","next","shuffle");
  stats.result("elsewhere","ready",2300);
  clock.now+=4200;
  stats.share("elsewhere","copy");
  stats.outbound("demo");
  stats.stop("demo","creator","previous","back");
  stats.stop("elsewhere","pin","next","private");
  stats.outbound("unknown");
  stats.share("demo","private");
  listeners.pagehide({persisted:false});
  const events=Array.from(window.vaq.slice(2)).map(([,v])=>v);
  const data=name=>events.filter(e=>e.name===name).map(e=>e.data);
  assert.deepEqual(data("tour_stop").map(e=>e.milestone),["1","2",undefined]);
  assert.deepEqual(data("tour_exit").map(e=>[e.signal,e.visible,e.reason]),
    [["frame","under_2s","shuffle"],["ready","2-10s","back"],["none","under_2s","pagehide"]]);
  assert.deepEqual(data("creator_status").map(e=>e.status),["slow","timeout","retry"]);
  assert.equal(data("random_original").length,1);
  assert.equal(data("world_share").length,1);
  assert(!JSON.stringify(events).includes("private"));
});

test("the verified frame relays only trusted post-ready input at most once per second", () => {
  const {relay} = require("../src/player.js");
  let now = 0;
  const queue = [], sent = [];
  const target = () => ({addEventListener(type, listener) { this[type] = listener; }});
  const window = target();
  const document = {...target(), hasFocus:()=>true, querySelectorAll:()=>[]};
  const parent = {postMessage(data,origin) {
    assert.equal(origin, root);
    assert.deepEqual(Object.keys(data).sort(),["action","key"]);
    assert.equal(data.key,"session");
    sent.push(data.action);
  }};
  vm.runInNewContext('(' + relay + ')(root,"session",null,true)', {
    window,document,parent,root,performance:{now:()=>now},requestAnimationFrame:f=>queue.push(f),
  });
  const tap = {isTrusted:true, buttons:1, clientX:12345};
  const key = {isTrusted:true, code:"KeyW", key:"w"};
  window.pointerdown(tap);
  window.keydown(key);
  window.load();
  queue.shift()();
  queue.shift()();
  assert.deepEqual(sent,["ready"]);
  window.pointerdown({...tap,isTrusted:false});
  window.pointermove({...tap,buttons:0});
  window.keydown({...key,isTrusted:false});
  window.keydown({...key,metaKey:true});
  window.keydown({...key,target:{tagName:"INPUT"}});
  window.keydown({...key,key:"Shift",code:"ShiftLeft"});
  const travel = {isTrusted:true, key:"Tab", code:"Tab", preventDefault(){}, stopImmediatePropagation(){}};
  window.keydown(travel);
  window.keydown({...travel,shiftKey:true});
  assert.deepEqual(sent,["ready","next","previous"]);
  window.keydown(key);
  now = 999;
  window.pointerdown(tap);
  assert.equal(sent.length,4);
  now = 1000;
  window.pointermove(tap);
  now = 2000;
  document.hidden = true;
  window.pointerdown(tap);
  document.hidden = false;
  assert.equal(sent.length,5);
  window.pointerdown(tap);
  window.message({source:parent,origin:root,data:{key:"session",action:"retire"}});
  now = 3000;
  window.pointerdown(tap);
  assert.deepEqual(sent,["ready","next","previous","interact","interact","interact"]);
});

test("only ready pins can report input, and activity adds no network events", () => {
  const {clock,stats,window,events,listeners} = visit();
  stats.interact("demo");
  stats.stop("demo","creator","start","home");
  stats.frame("demo",110);
  stats.interact("demo");
  stats.stop("elsewhere","pin","next","shuffle");
  stats.interact("elsewhere");
  stats.result("demo","ready",100);
  stats.interact("elsewhere");
  stats.stop("demo","pin","previous","back");
  stats.result("demo","ready",0);
  stats.interact("elsewhere");
  stats.interact("private");
  stats.stop("demo","pin","retry","retry");
  stats.result("demo","ready",0);
  const before = window.vaq.length;
  for (let i=0; i<=1000; i++) {
    clock.now = 1000*i;
    stats.interact("demo", {key:"private", x:12345});
  }
  assert.equal(window.vaq.length, before);
  listeners.pagehide({persisted:false});
  const exits = events("tour_exit");
  assert.deepEqual(exits.map(e=>[e.signal,e.active,e.firstInput]), [
    ["frame",undefined,undefined], ["none",undefined,undefined],
    ["ready","none",undefined], ["ready","60s+","under_2s"],
  ]);
  assert(!/private|12345|1000000/.test(JSON.stringify(window.vaq)));
});

test("input latency starts at ready and ignores hidden tabs and open sheets", () => {
  const {clock,stats,document,events,listeners} = visit();
  stats.stop("demo","pin","start","home");
  clock.now = 15000;
  document.hidden = true;
  listeners.visibilitychange();
  clock.now = 20000;
  stats.result("demo","ready",20000);
  stats.interact("demo");
  clock.now = 60000;
  document.hidden = false;
  listeners.visibilitychange();
  clock.now += 1800;
  stats.browse(true);
  stats.interact("demo");
  clock.now += 50000;
  stats.browse(false);
  clock.now += 200;
  stats.interact("demo");
  clock.now += 1000;
  stats.interact("demo");
  clock.now += 1000;
  stats.interact("demo");
  clock.now += 60000;
  listeners.pagehide({persisted:false});
  const [exit] = events("tour_exit");
  assert.equal(exit.firstInput,"2-5s");
  assert.equal(exit.active,"2-10s");
  assert.equal(exit.visible,"60s+");
});

test("idle gaps, paused time and back/forward cache restores never connect input bursts", () => {
  const {clock,stats,document,events,listeners} = visit();
  stats.stop("demo","pin","start","home");
  stats.result("demo","ready",0);
  stats.interact("demo");
  for (const suspend of [
    hidden=>{document.hidden=hidden;listeners.visibilitychange();},
    open=>stats.browse(open),
    hide=>hide ? listeners.pagehide({persisted:true}) : listeners.pageshow({persisted:true}),
  ]) {
    clock.now += 1000;
    suspend(true);
    clock.now += 60000;
    stats.interact("demo");
    suspend(false);
    stats.interact("demo");
  }
  clock.now += 2501;
  stats.interact("demo");
  listeners.pagehide({persisted:false});
  const exits = events("tour_exit");
  assert.equal(exits.length,1);
  assert.equal(exits[0].active,"under_2s");
  assert.equal(exits[0].visible,"2-10s");
});

test("only an explicit Next within four foreground seconds is a quick skip", () => {
  const {clock,stats,events,listeners} = visit();
  stats.stop("demo","creator","start","home");
  stats.frame("demo",100);
  stats.browse(true);
  clock.now += 30000;
  stats.browse(false);
  clock.now += 3999;
  stats.stop("elsewhere","pin","next","shuffle");
  stats.result("elsewhere","skipped",1);
  stats.stop("demo","pin","previous","back");
  stats.stop("demo","pin","retry","retry");
  stats.stop("elsewhere","pin","start","directory");
  stats.result("elsewhere","ready",100);
  clock.now += 4000;
  stats.stop("demo","pin","next","shuffle");
  listeners.pagehide({persisted:false});
  assert.deepEqual(events("tour_exit").map(e=>[e.reason,e.quickSkip]), [
    ["shuffle",true], ["back",false], ["retry",false],
    ["directory",false], ["shuffle",false], ["pagehide",false],
  ]);
});

test("successful sharing counts once per document across worlds and methods", () => {
  const {stats,events} = visit();
  stats.stop("demo","pin","start","shared");
  stats.share("unknown","native");
  stats.share("demo","canceled");
  stats.share("demo","native");
  stats.stop("elsewhere","pin","next","shuffle");
  stats.share("elsewhere","copy");
  assert.deepEqual(events("world_share").map(e=>[e.world,e.method,e.first]), [
    ["demo","native",true], ["elsewhere","copy",false],
  ]);
});

test("a noisy tour still reports conversion and a late share within the same 100-event limit", () => {
  const hosted = Array.from({length: 101}, (_, i) => ({id:"guest"+i, name:"Guest "+i}));
  const {stats, window} = visit({hosted});
  for (const [i, {id}] of hosted.entries()) {
    stats.stop(id, "creator", i ? "next" : "start", i ? "shuffle" : "home");
    stats.frame(id, 400);
    stats.stop(id, "creator", "retry", "retry");
    stats.creatorStatus(id, "slow");
    stats.frame(id, 2400);
  }
  stats.share("guest100","copy");
  stats.share("guest100","native");
  const events = Array.from(window.vaq.slice(2), ([,event])=>event);
  assert.equal(events.length, 100);
  const depth = events.filter(e=>e.name==="tour_stop" && e.data.milestone);
  assert.deepEqual(depth.map(e=>e.data.milestone), ["1","2","5","10","20","30","50","75","100"]);
  assert.equal(depth.at(-1).data.world, "guest99");
  assert.equal(depth.at(-1).data.title, "Guest 99");
  assert.equal(events.at(-1).name,"world_share");
  assert.equal(events.at(-1).data.first,true);
  assert(!events.some(e=>e.name==="world_result"));
});

test("creator frame timing distinguishes shell reuse and homepage time without implying play",()=>{
  const {clock,stats,events}=visit();
  stats.stop("demo","creator","start","home");
  clock.now=382;
  stats.frame("demo",142,"external");
  stats.creatorStatus("demo","retry");
  stats.frame("demo",210,"external");
  stats.stop("elsewhere","creator","next","shuffle");
  stats.frame("elsewhere",79,"shell");
  stats.stop("demo","creator","next","shuffle");
  stats.frame("demo",1,"preloaded");
  stats.stop("elsewhere","creator","next","shuffle");
  stats.frame("elsewhere",145,"preloading");
  stats.stop("demo","creator","previous","back");
  stats.frame("demo",1,"back");
  assert.deepEqual(events("creator_frame_load").map(d=>[d.path,d.source,d.frameTime,d.homeFrame]),[
    ["external","home","100-200ms","200-500ms"],
    ["external","retry","200-500ms",undefined],
    ["shell","shuffle","under_100ms",undefined],
    ["preloaded","shuffle","under_100ms",undefined],
    ["preloading","shuffle","100-200ms",undefined],
    ["back","back","under_100ms",undefined]
  ]);
  assert.equal(events("world_result").length,0);
});

test("opening cohorts persist through ten unique stops without recording saved IDs",()=>{
  const hosted=Array.from({length:10},(_,i)=>({id:"w"+i,name:"Guest "+i}));
  for(const [source,history,expected] of [
    ["home","saved","saved"],["home","empty","empty"],["home","private","unknown"],
    ["shared","saved","shared"],["directory","private","directory"],
  ]){
    const {clock,stats,events,window}=visit({hosted});
    stats.stop("w0","creator","start",source,{history});
    clock.now=465;
    stats.frame("w0",93,"external");
    for(let i=1;i<10;i++)
      stats.stop("w"+i,"creator","next","shuffle",{history:"private"});
    const stops=events("tour_stop");
    assert(stops.every(s=>s.entry===expected));
    assert.deepEqual(stops.filter(s=>s.milestone).map(s=>s.milestone),["1","2","5","10"]);
    const [frame]=events("creator_frame_load");
    assert.equal(frame.entry,source==="home"?expected:undefined);
    assert(!JSON.stringify(window.vaq).includes("private"));
  }
});

test("Next timing starts at the action and ends only on its first uninterrupted frame",()=>{
  const {clock,stats,events,listeners,document}=visit();
  clock.now=250;
  stats.stop("demo","creator","next","shuffle",{inputAt:123.5});
  clock.now=302;
  stats.frame("demo",39,"shell");
  stats.frame("demo",49,"external");
  stats.creatorStatus("demo","retry");
  stats.frame("demo",67,"cached");
  stats.stop("elsewhere","creator","next","shuffle",{inputAt:300});
  clock.now=350;
  stats.browse(true);
  clock.now=3500;
  stats.browse(false);
  stats.frame("elsewhere",1000);
  stats.stop("demo","creator","next","shuffle",{inputAt:3500});
  document.hidden=true;
  listeners.visibilitychange();
  document.hidden=false;
  listeners.visibilitychange();
  stats.frame("demo",55);
  for(const inputAt of [undefined,NaN,Infinity,-1,4000,"private"]){
    stats.stop("elsewhere","creator","next","shuffle",{inputAt});
    stats.frame("elsewhere",50);
  }
  const [first,...later]=events("creator_frame_load");
  assert.equal(first.frameTime,"under_100ms");
  assert.equal(first.nextFrame,"100-200ms");
  assert(later.every(r=>r.nextFrame===undefined));
  assert(!/private|123\.5/.test(JSON.stringify(first)));
  assert.equal(events("world_result").length,0);
});

test("homepage timings omit interrupted openings and distinguish the pinned path",()=>{
  for(const type of ["creator","pin"]){
    for(const interrupted of [true,false]){
      const {clock,stats,events,listeners}=visit();
      stats.stop("demo",type,"start","home",{history:"saved"});
      if(interrupted){
        listeners.pagehide({persisted:true});
        listeners.pageshow({persisted:true});
      }
      clock.now=620;
      if(type==="creator"){
        stats.frame("demo",170);
        assert.equal(events("creator_frame_load")[0].homeFrame,interrupted?undefined:"500ms-1s");
      }else{
        stats.result("demo","ready",620,{path:"cached",action:"start",download:0,graphics:130});
        const [result]=events("world_result");
        assert.equal(result.entry,interrupted?"interrupted":"saved");
        assert.equal(result.switchTime,"500ms-1s");
      }
    }
  }
});

test("post-signal exposure excludes loading, hidden time, failed retries and late responses",()=>{
  const {clock,stats,events}=visit();
  stats.stop("demo","creator","start","home");
  clock.now=4500;
  stats.stop("elsewhere","pin","next","shuffle");
  stats.frame("demo",4200);
  stats.result("elsewhere","ready",2900);
  stats.browse(true);
  clock.now+=12000;
  stats.browse(false);
  clock.now+=1500;
  stats.stop("demo","creator","next","shuffle");
  stats.frame("demo",20);
  clock.now+=3800;
  stats.frame("demo",40);
  stats.stop("elsewhere","creator","next","shuffle");
  stats.frame("elsewhere",10);
  stats.creatorStatus("elsewhere","retry");
  stats.stop("demo","pin","next","shuffle");
  assert.deepEqual(events("tour_exit").map(s=>[s.source,s.signal,s.afterSignal]),[
    ["home","none",undefined],["shuffle","ready","under_2s"],
    ["shuffle","frame","2-10s"],["retry","none",undefined]
  ]);
});
