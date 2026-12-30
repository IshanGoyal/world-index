"use strict";
const fs = require("node:fs");
const test = require("node:test");
const assert = require("node:assert/strict");
const {compile,checkEntry,subject,generate} = require("../scripts/hosted.cjs");
const {approvals, create, extend, validate, validity, unavailable} = require("../src/hosted.js");
const pins = require("../scripts/live-worlds.json").map(p=>p.id);
const read = file => fs.readFileSync(require("node:path").join(__dirname,"..",file),"utf8");
const catalog = JSON.parse(read("data/catalog.js").split("const catalog = ")[1].trim().replace(/;$/,""));
const directory=catalog.worlds.slice();
const extras=approvals.filter(a=>a.supplement);
for (const a of extras) extend(directory,validity(a).checked);
assert.equal(directory.length,catalog.worlds.length+extras.length);
const worlds = new Map(directory.map(w=>[w.id,w]));
const own="tabtourist.com";

test("homepage controls resolve and the underlying tour cannot take keyboard focus",()=>{
  const html=read("index.html"),app=read("play/play.js");
  const ids=[...html.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  assert.doesNotMatch(html, /id="playHere"|id="hostedExit"/);
  assert.doesNotMatch(html,/id="(?:nowPlaying|hostedDetails|hostedTitle|hostedPanel|hostedHint|hostedProvider|hostedMore)"|class="hostedFoot"/);
  assert.match(html,/id="hostedRecovery"[^>]* hidden>/);
  assert.match(html, /data-scope="live"[^>]*>Play here<span id="playHereCount"><\/span><span id="playHereMatches" hidden>/);
  assert.match(html, /id="status" role="status"/);
  assert.match(app,/playFilter\.getAttribute\("aria-pressed"\)/);
  assert.match(app, /LiveTour\.create\(catalogById,/);
  for (const [,id] of read("src/hosted.js").matchAll(/\$\("([\w-]+)"\)/g)) assert(ids.includes(id),id);
  assert.match(app,/canFocus:\(\)=>!hosted\.open && dir\.hidden/);
  assert.match(app,/if\(hosted\.open\) \{[\s\S]*?step\(e.shiftKey\?"previous":"next"\)/);
  assert(extras.every(a=>!a.supplement.imageSource));
  assert.deepEqual(read("index.html").match(/src="src\/hosted\.js"/g),['src="src/hosted.js"']);
});

test("creator approvals are separate from the pinned player and match the catalog",()=>{
  assert.equal(read("src/hosted-list.js"),generate(approvals));
  const seen=new Set();
  for (const a of approvals) {
    checkEntry(a);
    for (const key of new Set([a.id,a.url,a.hostedUrl])) {
      assert(!seen.has(key));
      seen.add(key);
    }
    assert(!pins.includes(a.id));
    assert.equal(worlds.get(a.id)?.url,a.url);
    assert.equal(worlds.get(a.id).name,a.name);
    assert.equal(worlds.get(a.id).maker,a.maker);
    assert.equal(worlds.get(a.id).repo||null,a.repo);
  }
  assert.match(read("index.html"),/src="src\/hosted\.js"[\s\S]+src="play\/play\.js"/);
  assert.match(read("play/play.js"),/hosted\.start\(id\)/);
  assert.match(read("play/play.js"),/live:playable, touch:/);
  assert(!/postMessage|allow-popups|allow-top-navigation|allow-forms/.test(read("src/hosted.js")));
});

test("only the reviewed IRON MAW launch can carry its track selector",()=>{
  const frost="https://iron-maw.vercel.app/?track=frost";
  const row={id:"145484a1d89a",url:frost,hostedUrl:frost,controls:"Start Race and steer",checked:"2026-12-27",
    proof:{provider:"X",date:"2026-12-27"}};
  assert.equal(worlds.get(row.id).url,frost);
  validate(row,own);
  for (const url of [frost+"&next=1",frost+"#extra",frost+"&track=frost",
    frost.replace("frost","quarry"),frost.replace("iron-maw","other")]) {
    assert.throws(()=>validate({...row,url,hostedUrl:url},own),/Unsafe creator/);
  }
  assert.throws(()=>validate({...row,id:"111111111111"},own),/Unsafe creator/);
  assert.throws(()=>validate(row,"iron-maw.vercel.app"),/Unsafe creator/);
});

test("the Shikharji version selector is bound to its reviewed world and host",()=>{
  const row=approvals.find(a=>a.id==="7b0d59aed1b4");
  const version="https://sammedshikhar.pages.dev/?v=3";
  assert.equal(worlds.get(row.id).url,version);
  assert.equal(row.hostedUrl,version);
  validate(row,own);
  for(const url of [version+"&next=1",version+"#extra",version+"&v=3",
    version.replace("v=3","v=4"),version.replace("sammedshikhar","other")]) {
    assert.throws(()=>validate({...row,url,hostedUrl:url},own),/Unsafe creator/);
  }
  assert.throws(()=>validate({...row,id:"145484a1d89a"},own),/Unsafe creator/);
  assert.throws(()=>validate(row,"sammedshikhar.pages.dev"),/Unsafe creator/);
});

test("the Matsue language selector is specific to the reviewed English launch",()=>{
  const row=approvals.find(a=>a.id==="daae9152e80d");
  const launch="https://matsue-orochi.yasei-no-otoko.chatgpt.site/?lang=en";
  assert.equal(worlds.get(row.id).url,launch);
  assert.equal(row.hostedUrl,launch);
  validate(row,own);
  for(const url of [launch+"&next=1",launch+"#extra",launch+"&lang=en",
    launch.replace("lang=en","lang=ja"),launch.replace("matsue-orochi","other")])
    assert.throws(()=>validate({...row,url,hostedUrl:url},own),/Unsafe creator/);
  assert.throws(()=>validate({...row,id:"145484a1d89a"},own),/Unsafe creator/);
});

test("paused hosts stay listed and cannot participate in the tour",()=>{
  const passes=require("../src/device-passes.js");
  for(const w of catalog.worlds.filter(w=>w.status==="paused")){
    assert(!approvals.some(a=>a.id===w.id));
    assert(!passes.desktop[w.id] && !passes.touch[w.id]);
  }
});

test("only exact, independent HTTPS locations are permitted",()=>{
  const row={id:"111111111111",url:"https://demo.dev/",hostedUrl:"https://demo.dev/",controls:"Select play",checked:"2026-12-26",proof:{provider:"GitHub",date:"2026-12-26"}};
  validate(row,own);
  for (const hostedUrl of ["http://demo.dev/","https://127.0.0.1/","https://localhost/","https://intranet.local/",
    "https://tabtourist.com/","https://sub.tabtourist.com/","https://world-index-seven.vercel.app/",
    "https://demo.dev@tabtourist.com/","https://demo.dev:444/","https://demo.dev/../route","https://demo.dev/%2e/",
    "https://demo.dev/redirect?url=https://tabtourist.com/","https://demo.dev/#world","https://demo.dev/\n"]) {
    assert.throws(()=>validate({...row,hostedUrl},own),hostedUrl);
  }
  for (const url of ["https://tabtourist.com/", "https://www.tabtourist.com/", "https://world-index-orig.vercel.app/",
    "https://demo.dev/../route", "https://demo.dev/%2e/", "https://demo.dev/#world",
    "https://demo.dev@tabtourist.com/", "https://127.0.0.1/", "https://localhost/"]) {
    assert.throws(()=>validate({...row,url,hostedUrl:url},own),url);
  }
  assert.throws(()=>validate({...row,checked:"2026-02-30"},own));
  assert.throws(()=>validate(row,"demo.dev"));
  assert.throws(()=>validate({...row,hostedUrl:"https://other.dev/"},own));
  assert.throws(()=>validate({...row,hostedUrl:"https://demo.dev/account/"},own));
});

function element() {
  const events={};
  return {events,isConnected:true,open:false,
    setAttribute(k,v){this[k]=v;},addEventListener(k,f){events[k]=f;},
    replaceChildren(node){this.child=node;},append(...nodes){this.nodes=nodes;this.child=nodes[1]||nodes[0];},
    focus(){this.focused=true;},show(){this.open=true;},close(){this.open=false;}
  };
}

test("published credits preserve exact approval bytes and device-specific renewals",async()=>{
  const {publicFiles,retired}=require("../scripts/world-export.cjs");
  const {hash,roster}=require("../scripts/renew.cjs");
  const files=publicFiles(), nodes={};
  const now=Math.max(...approvals.map(a=>validity(a).expires));
  const {shipped,credits}=require("node:vm").runInNewContext([
    files.get("src/tour-picks.js"),files.get("src/hosted-list.js"),read("src/hosted.js"),
    "({shipped:HostedPlayer,credits:TourPicks.credits})"
  ].join("\n"),{
    URL,TextEncoder,crypto:require("node:crypto").webcrypto,Date:class extends Date{static now(){return now;}},
    location:{hostname:own},window:element(),document:{...element(),getElementById:id=>nodes[id]??=element()}
  });
  const reviewed=approvals.filter(a=>!retired.has(a.id));
  assert.equal(shipped.approvals.length,reviewed.length);
  const rows=[];
  shipped.extend(rows,now,true);
  for(const [i,a] of reviewed.entries())assert.equal(hash(shipped.approvals[i]),hash(a),a.name);
  const reviews=roster();
  const row=rows.find(w=>w.modelSource && w.creatorPosts?.length && reviews.get(w.id)?.desktop && reviews.get(w.id).touch);
  assert(row,"expected a published supplement with both model and creator attribution");
  const {id}=row, approval=reviewed.find(a=>a.id===id);
  const check=reviews.get(id);
  Object.assign(credits[id],{id:"a".repeat(12),name:"Changed",maker:"Other",phone:"desktop",
    url:"https://changed.test/",hostedUrl:"https://changed.test/",repo:"changed",status:"blocked",
    unconfirmed:true,interstitial:true,landscape:true,touchControls:"Changed controls"});
  const altered=[];
  shipped.extend(altered,now,true);
  assert.deepEqual(altered,rows,"credits cannot supply identity, device or launch fields");
  let touch=false;
  const player=shipped.create(new Map([[id,row]]),pins,{touch:()=>touch});
  const renew=digest=>player.renew({version:1,worlds:{[id]:{hash:digest,desktop:now}}});
  assert(!player.has(id));
  await renew(hash({...approval,supplement:row}));
  assert(!player.has(id),"rendered metadata cannot authorize a renewal");
  await renew(check.hash);
  assert(player.has(id));
  touch=true;
  assert(!player.has(id));
});

test("at most one anonymous origin hint survives eligibility and data preferences", t=>{
  const game=approvals[0], {checked,expires}=validity(game);
  let now=checked;
  t.mock.method(Date,"now",()=>now);
  const hints=new Set();
  const nodes={}, nav={};
  Object.assign(global,{location:{hostname:own},window:{...element(),navigator:nav},
    document:{...element(),getElementById:id=>nodes[id]??=element(),
      head:{append(link){hints.add(link);}},
      createElement(tag){
        assert.equal(tag,"link","preconnect may not create any frames");
        return {set href(value){this.url=new URL(value).href;}, get href(){return this.url;},
          remove(){hints.delete(this);}};
      }}});
  t.after(()=>{delete global.location;delete global.window;delete global.document;});
  const ui=create(worlds,pins);
  ui.prepare(game.id);
  const [first]=hints;
  assert.equal(first.href,new URL(game.hostedUrl).origin+"/");
  assert.equal(first.rel,"preconnect");
  assert.equal(first.crossOrigin,"anonymous");
  ui.prepare(game.id);
  assert.equal(hints.size,1);
  assert(hints.has(first));
  for(const option of [{onLine:false},{connection:{saveData:true}},{connection:{effectiveType:"3g"}},
    {doNotTrack:"1"},{globalPrivacyControl:true},{webdriver:true}]){
    window.navigator=option;
    ui.prepare(game.id);
    assert.equal(hints.size,0);
    window.navigator=nav;
    ui.prepare(game.id);
    assert.equal(hints.size,1);
  }
  ui.prepare("https://example.com/");
  assert.equal(hints.size,0);
  ui.prepare(game.id);
  document.hidden=true;
  document.events.visibilitychange();
  assert.equal(hints.size,0);
  document.hidden=false;
  now=expires;
  ui.prepare(game.id);
  assert.equal(hints.size,0);
});

test("only an idle, empty, reserved creator shell can be promoted in place", t=>{
  const [a,b,c]=approvals;
  let now=Math.max(...[a,b,c].map(g=>validity(g).checked));
  t.mock.method(Date,"now",()=>now);
  const nodes={}, get=id=>nodes[id]??=element();
  const desktop={...element(),matches:true}, nav={deviceMemory:8,hardwareConcurrency:8,connection:element()};
  const screen=get("hostedScreen"), frames=new Set(), idle=new Set(), requests=[];
  for(const id of ["directory","copy","loading"])get(id).hidden=true;
  screen.append=box=>{box.parentNode=screen;frames.add(box);};
  screen.replaceChildren=box=>{for(const old of frames)old.remove();if(box)screen.append(box);};
  function newBox(){
    const body={childNodes:[],append(...args){this.childNodes.push(...args);requests.push(args[1].src);}};
    return {...element(),contentDocument:{URL:"about:srcdoc",body,createElement:element},
      remove(){frames.delete(this);this.isConnected=false;},
      removeAttribute(k){if(k==="tabindex")delete this.tabIndex;}};
  }
  const deadline={timeRemaining:()=>20};
  const flush=()=>{
    assert.equal(idle.size,1);
    const [run]=idle;
    idle.clear();
    run(deadline);
    return [...frames].at(-1);
  };
  let expire;
  t.mock.method(global,"setTimeout",(fn,ms)=>{if(ms===30000)expire=fn;});
  Object.assign(global,{location:{hostname:own},
    window:{...element(),navigator:nav,matchMedia:query=>{
      if(query.includes('min-width'))assert(query.includes('(pointer: coarse)'));
      return desktop;
    },
      requestIdleCallback:fn=>{idle.add(fn);return fn;},cancelIdleCallback:fn=>idle.delete(fn)},
    document:{...element(),getElementById:get,head:element(),
      createElement:tag=>tag==="iframe"?newBox():{remove(){}}}});
  const ui=create(worlds,pins);
  t.after(()=>{ui.close();delete global.location;delete global.window;delete global.document;});
  ui.warm(b.id);
  assert.equal(idle.size,0,"unreserved warmup");
  ui.prepare(b.id);
  assert.equal(frames.size,0);
  const attempt=()=>{ui.prepare(b.id);ui.warm(b.id);assert.equal(idle.size,0);};
  for(const [key,value] of [["deviceMemory",4],["hardwareConcurrency",4],["onLine",false],["doNotTrack","1"]]){
    const before=nav[key];nav[key]=value;attempt();nav[key]=before;
  }
  desktop.matches=false;attempt();desktop.matches=true;
  get("loading").hidden=false;attempt();get("loading").hidden=true;
  nav.connection.saveData=true;attempt();nav.connection.saveData=false;
  assert(ui.start(a.id));
  const [current]=frames;
  current.events.load();
  attempt();
  current.contentDocument.body.childNodes[1].events.load();
  ui.prepare(b.id);ui.warm(b.id);
  const [late]=idle;
  ui.prepare(c.id);
  assert.equal(idle.size,0);
  late(deadline);
  assert.equal(frames.size,1,"stale callback mounted a frame");
  ui.prepare(b.id);ui.warm(b.id);ui.warm(b.id);
  const blank=flush(), doc=blank.contentDocument;
  blank.events.load();ui.warm(b.id);
  assert.equal(idle.size,0);
  assert.equal(frames.size,2);
  assert(blank.hidden && blank.inert && blank.tabIndex===-1 && !blank.focused);
  assert.equal(blank.srcdoc.match(/frame-src ([^"]+)/)[1],b.hostedUrl);
  assert(!/<script|<iframe|<img|<link/.test(blank.srcdoc));
  assert.deepEqual(doc.body.childNodes,[]);
  assert.deepEqual(requests,[a.hostedUrl]);
  assert(ui.start(b.id));
  assert(!current.isConnected && frames.size===1 && frames.has(blank));
  assert(!blank.inert && !blank.hidden && blank.tabIndex===undefined);
  assert.equal(blank.contentDocument,doc);
  const child=doc.body.childNodes[1];
  assert.equal(child.sandbox,"allow-scripts allow-same-origin allow-pointer-lock");
  assert.equal(child.credentialless,"");
  assert.equal(child.referrerPolicy,"no-referrer");
  assert.deepEqual(requests,[a.hostedUrl,b.hostedUrl]);
  child.events.load();
  for(const cancel of [()=>ui.prepare(null),()=>ui.prepare(a.id),()=>expire(),
    ()=>{document.hidden=true;document.events.visibilitychange();document.hidden=false;},
    ()=>{desktop.matches=false;desktop.events.change();desktop.matches=true;},
    ()=>{nav.connection.saveData=true;nav.connection.events.change();nav.connection.saveData=false;}]){
    ui.prepare(c.id);ui.warm(c.id);
    const stale=flush();
    cancel();stale.events.load();
    assert.equal(frames.size,1);
    assert(!stale.isConnected && frames.has(blank));
  }
  ui.prepare(c.id);ui.warm(c.id);
  const incomplete=flush();
  assert(ui.start(c.id));
  incomplete.events.load();
  assert(!incomplete.isConnected && frames.size===1);
  assert.deepEqual(requests,[a.hostedUrl,b.hostedUrl],"unfinished shell navigated a child");
  const [fresh]=frames;
  fresh.events.load();fresh.contentDocument.body.childNodes[1].events.load();
  ui.prepare(a.id);ui.warm(a.id);
  const expiring=flush();
  expiring.events.load();
  now=validity(a).expires;
  assert(!ui.start(a.id));
  assert(!expiring.isConnected);
});

test("dismissing the initial cover never confirms readiness or cancels a slow launch", t=>{
  const [a,b]=approvals;
  t.mock.method(Date,"now",()=>Math.max(validity(a).checked,validity(b).checked));
  const pending=new Set();
  t.mock.method(global,"setTimeout",(fn,ms)=>{
    const timer={ms,fn};pending.add(timer);return timer;
  });
  t.mock.method(global,"clearTimeout",timer=>pending.delete(timer));
  const timers=ms=>[...pending].filter(t=>t.ms===ms);
  const nodes={}, get=id=>nodes[id]??=element();
  const doc=()=>({...element(),body:element(),createElement:element});
  Object.assign(global,{location:{hostname:own},window:element(),
    document:{...doc(),getElementById:get,createElement:()=>({...element(),contentDocument:doc()})}});
  const events=[], ui=create(worlds,pins,{frame:()=>events.push("loaded"),status:(_,s)=>events.push(s)});
  t.after(()=>{ui.close();delete global.location;delete global.window;delete global.document;});
  const screen=get("hostedScreen"),loader=get("hostedLoader");
  ui.start(a.id);
  const [first]=timers(250);
  assert(first && !loader.hidden);
  ui.start(b.id);
  assert(!pending.has(first),"old reveal must not hide a different world");
  const box=screen.child;
  box.events.load();
  assert.equal(timers(250).length,1);
  timers(250)[0].fn();
  assert(loader.hidden && !ui.frameLoaded);
  assert.equal(screen["aria-busy"],"true");
  assert.deepEqual(events,[]);
  const slow=timers(1900)[0].fn;
  slow();
  assert.deepEqual(events,["slow"]);
  const timeout=timers(10100)[0].fn;
  timeout();
  assert.deepEqual(events,["slow","error"]);
  assert(ui.framePending && !ui.frameLoaded && loader.hidden);
  assert.equal(screen.child,box);
  box.contentDocument.body.child.events.load();
  assert(ui.frameLoaded && loader.hidden);
  assert.equal(screen["aria-busy"],"false");
  slow();
  timeout();
  assert(!ui.framePending);
  assert.deepEqual(events,["slow","error","loaded"]);
  assert.equal(loader["data-slow"],"false");
  ui.start(a.id);
  assert(!loader.hidden);
  screen.child.events.load();
  screen.child.contentDocument.body.child.events.load();
  assert(loader.hidden && !timers(250).length);
  ui.start(b.id);
  ui.close();
  assert(loader.hidden && !timers(250).length);
});

test("a quick creator gets a paint before reveal, bounded by the original cover timer",t=>{
  const [a,b]=approvals;
  t.mock.method(Date,"now",()=>Math.max(validity(a).checked,validity(b).checked));
  const nodes={}, get=id=>nodes[id]??=element(), frames=[];
  const doc=()=>({...element(),body:element(),createElement:element});
  Object.assign(global,{location:{hostname:own},window:{...element(),requestAnimationFrame:fn=>frames.push(fn)},
    document:{...doc(),getElementById:get,createElement:()=>({...element(),contentDocument:doc()})}});
  let reveal;
  t.mock.method(global,"setTimeout",(fn,ms)=>{if(ms===250)reveal=fn;});
  const ui=create(worlds,pins), screen=get("hostedScreen"), loader=get("hostedLoader");
  t.after(()=>{ui.close();delete global.location;delete global.window;delete global.document;});
  function arrive(id){
    assert(ui.start(id));
    screen.child.events.load();
    screen.child.contentDocument.body.child.events.load();
    assert(!loader.hidden && screen["aria-busy"]==="true");
    frames.shift()();
    assert(!loader.hidden);
  }
  arrive(a.id);
  frames.shift()();
  assert(loader.hidden && screen["aria-busy"]==="false");
  arrive(b.id);
  ui.start(a.id);
  frames.shift()();
  assert(!loader.hidden,"a stale paint cannot uncover its replacement");
  screen.child.events.load();
  screen.child.contentDocument.body.child.events.load();
  reveal();
  assert(loader.hidden && screen["aria-busy"]==="false","throttled paints cannot delay reveal");
});

test("slow creator frames stay unobstructed and late loads clear timeout actions", t=>{
  const game=approvals[0];
  t.mock.method(Date,"now",()=>validity(game).checked);
  const nodes={}, get=id=>nodes[id]??=element();
  const doc=()=>({...element(),body:element(),createElement:element});
  Object.assign(global,{location:{hostname:own},window:element(),
    document:{...doc(),getElementById:get,createElement:()=>({...element(),contentDocument:doc()})}});
  t.after(()=>{delete global.location;delete global.window;delete global.document;});
  const delays=new Map();
  t.mock.method(global,"setTimeout",(fn,ms)=>{delays.set(ms,fn);});
  const events=[],ui=create(worlds,pins,{status:(id,status)=>events.push(status)});
  const screen=get("hostedScreen"), recovery=get("hostedRecovery");
  assert(ui.start(game.id));
  const box=screen.child;
  box.events.load();
  assert.equal(ui.frameLoaded,false,"only the local wrapper has loaded");
  assert.equal(screen["aria-busy"],"true");
  const slow=delays.get(1900);
  slow();
  assert(recovery.hidden);
  const timeout=delays.get(10100);
  timeout();
  assert(!recovery.hidden);
  assert.equal(screen.child,box);
  box.contentDocument.body.child.events.load();
  assert.equal(ui.frameLoaded,true);
  assert.equal(screen["aria-busy"],"false");
  assert(recovery.hidden);
  slow();
  timeout();
  assert(recovery.hidden,"a stale timer cannot cover the loaded game");
  assert.deepEqual(events,["slow","error"]);
  ui.close();
  assert.equal(ui.frameLoaded,false);
  assert.equal(screen["aria-busy"],"false");
});

test("only a fresh reviewed target can open, retry or remain mounted", t=>{
  let now=0;
  t.mock.method(Date,"now",()=>now);
  const nodes={};
  const get=id=>(nodes[id]??=element());
  const newDocument=()=>({...element(),body:element(),createElement:()=>element()});
  Object.assign(global,{
    location:{hostname:own},window:element(),document:{...newDocument(),getElementById:get,
      createElement:()=>({...element(),contentDocument:newDocument()})},
  });
  t.after(()=>{delete global.location;delete global.window;delete global.document;});
  const player=create(worlds,pins);
  assert.equal(player.start("https://example.org/"),false);
  assert(!get("hostedScreen").child);
  for(const a of approvals) {
    const {checked:start,expires}=validity(a);
    const steps=[];
    now=start-1;
    assert.equal(player.start(a.id),false);
    now=start;
    if(a.mirrorOnly){
      assert(!player.has(a.id));
      assert(!player.start(a.id),"a missing mirror must not fall through to a web frame");
      continue;
    }
    const changed=new Map(worlds);
    changed.set(a.id,{...worlds.get(a.id),url:"https://other.dev/"});
    assert(!create(changed,pins).has(a.id));
    changed.set(a.id,{...worlds.get(a.id),maker:"Different creator"});
    assert(!create(changed,pins).has(a.id));
    assert(!create(worlds,[...pins,a.id]).has(a.id));
    // Rebind this fixture's controls after constructing the negative cases.
    const ui=create(worlds,pins,{step:direction=>steps.push(direction)});
    assert(ui.start(a.id));
    assert(!ui.start(a.id));
    assert(get("liveNext").focused && ui.open);
    assert.equal(get("hostedOriginal").href,a.url);
    assert.equal(get("hosted")["aria-label"],a.name);
    assert(get("hostedRecovery").hidden);
    const box=get("hostedScreen").child;
    assert.equal(box.srcdoc.match(/frame-src ([^"]+)/)[1],a.hostedUrl);
    assert(!box.srcdoc.includes("<script"));
    assert.match(box.allow,/display-capture 'none'/);
    assert.match(box.allow,/clipboard-read 'none'/);
    assert.equal(box.referrerPolicy,"no-referrer");
    box.events.load();
    const child=box.contentDocument.body.child;
    const [before,,after]=box.contentDocument.body.nodes;
    before.events.focus();after.events.focus();
    assert.deepEqual(steps,["previous","next"]);
    assert.equal(child.src,a.hostedUrl);
    assert.equal(child.referrerPolicy,"no-referrer");
    assert.equal(child.sandbox,"allow-scripts allow-same-origin allow-pointer-lock");
    assert.equal(child.credentialless,"");
    assert.match(child.allow,/fullscreen 'none'/);
    child.events.load();
    assert(!/ready|playing/i.test(get("hostedStatus").textContent));
    get("hostedRetry").onclick();
    const second=get("hostedScreen").child;
    assert.notEqual(second,box);
    child.events.error();
    child.events.load();
    assert.equal(ui.frameLoaded,false,"a stale response cannot enable speculation");
    assert.equal(get("hostedScreen").child,second);
    second.events.error();
    assert(!get("hostedRecovery").hidden,"failed games expose recovery");
    assert(!get("hostedScreen").child);
    get("hostedRetry").onclick();
    assert(get("hostedRecovery").hidden);
    assert(get("hostedScreen").child);
    ui.close();
    after.events.focus();
    assert.equal(steps.length,2,"old boundary should be inert");
    assert(!ui.open && !get("hostedScreen").child);
    assert(ui.start(a.id));
    let prevented=false;
    get("hosted").events.cancel({preventDefault(){prevented=true;}});
    assert(prevented && !ui.open && !get("hostedScreen").child);
    assert(ui.start(a.id));
    const old=get("hostedScreen").child;
    window.events.pagehide();
    old.events.load();
    assert(!old.contentDocument.body.child && !get("hostedScreen").child);
    now=expires-1;
    window.events.pageshow({persisted:true});
    if(unavailable(a.hostedUrl,now)){
      assert(!get("hostedScreen").child && !ui.has(a.id) && get("hostedRetry").disabled,
        "A disabled deployment cannot be restored before its review expires");
      assert(!ui.start(a.id));
    }else{
      assert(get("hostedScreen").child);
    }
    now++;
    document.events.visibilitychange();
    assert(!get("hostedScreen").child && !ui.has(a.id) && get("hostedRetry").disabled);
    get("hostedRetry").onclick();
    assert(!get("hostedScreen").child);
    ui.close();
    assert(!ui.open);
  }
});

test("additional games are unique, expire and never change the map inventory",()=>{
  const initial=catalog.worlds.slice();
  const retired=initial.slice();
  extend(retired,Math.max(0,...approvals.map(a=>validity(a).expires)));
  assert.deepEqual(retired,initial);
  for (const a of extras) {
    const copy=initial.slice();
    const {checked}=validity(a);
    extend(copy,checked);extend(copy,checked);
    assert.equal(copy.filter(w=>w.id===a.id).length,1);
    assert(!initial.some(w=>w.id===a.id));
  }
  assert.deepEqual(initial,catalog.worlds);
});

function fixture(index=1) {
  const repo="https://github.com/creator/studio-"+index;
  const url="https://studio-"+index+".dev/";
  const checked="2026-12-26";
  const row={
    id:String(index).padStart(12,"0"),url,hostedUrl:url,name:"Fixture "+index,maker:"Studio",repo,
    creatorSource:repo,checked,mode:"embed",approved:true,verdict:"interactive",
    action:"Held the left key for three seconds.",result:"The vehicle moved to the next lane.",
    device:"Chromium Desktop",controls:"Use the arrow keys to move.",
    proof:{kind:"stars",provider:"GitHub",unit:"GitHub stars",value:25,source:repo,date:checked,window:"Repository snapshot"},
    supplement:{place:"Test track",modes:["Drive"],summary:"Drive the car",imageSource:"untrusted"},
  };
  row.subject=subject(row);
  return row;
}
test("phone controls require an interaction on the exact launch URL and keep evidence private",()=>{
  const a=fixture(), now=Date.parse(a.checked);
  const touch={verdict:"interactive",checked:a.checked,url:a.hostedUrl,device:"Touch Chromium",
    orientation:"landscape",action:"Held the right pad.",result:"Speed increased to 15 mph.",
    controls:"Rotate your phone and hold the right pad."};
  a.touchReview=touch;
  assert.throws(()=>compile([a],now),/matching phone review/);
  a.supplement.phone="touch";
  const [entry]=compile([a],now);
  assert.equal(entry.touchControls,touch.controls);
  assert.equal(entry.landscape,true);
  assert.equal(entry.controls,a.controls);
  for(const privateValue of [touch.device,touch.action,touch.result]) assert(!generate([entry]).includes(privateValue));
  for(const change of [{url:a.url+"other/"},{controls:""},{action:""},{verdict:"menu"},
    {orientation:"other"},{checked:"2099-01-01"},{result:touch.action}]){
    assert.throws(()=>compile([{...a,touchReview:{...touch,...change}}],now));
  }
});
test("an explicit input review is required for each world and only public metadata ships",()=>{
  const a=fixture(), b=fixture(2), now=Date.parse(a.checked);
  const catalogWorld=catalog.worlds.find(w=>w.id==="a16ee7a62ec1");
  const listed={...fixture(3),id:catalogWorld.id,name:catalogWorld.name,maker:catalogWorld.maker,
    url:catalogWorld.url,hostedUrl:catalogWorld.url,repo:catalogWorld.repo,creatorSource:catalogWorld.repo,
    proof:{...a.proof,source:catalogWorld.repo}};
  delete listed.supplement;
  listed.subject=subject(listed);
  const ready=compile([a,b,listed],now);
  assert.equal(ready.length,3);
  assert(!ready[2].supplement);
  assert.equal(ready[0].supplement.phone,"desktop");
  for (const privateValue of [a.device,a.action,a.result,a.subject,"untrusted"]) assert(!generate(ready).includes(privateValue));
  for (const changed of [{approved:false},{approved:"true"},{mode:"link"},{verdict:"loads"},
    {subject:""},{action:""},{device:""},{result:a.action},{result:"canvas"},
    {checked:"2026-12-27"},{checked:"2026-11-25"},{checked:"2026-11-31"},
    {name:"Changed"},{repo:null},{maker:"Another author"},{controls:""},
    {proof:null},{creatorSource:null},{hostedUrl:"https://elsewhere.dev/"},{supplement:null}]) {
    assert.throws(()=>compile([{...a,...changed}],now));
  }
  const mismatch={...listed, maker:"Impersonator"};
  mismatch.subject=subject(mismatch);
  assert.throws(()=>compile([mismatch],now),/identity/);
  assert.throws(()=>compile([a,a],now),/Duplicate/);
  assert.deepEqual(compile([],now),[]);
});
test("proof counts, provider, unit, freshness and exact source must all qualify",()=>{
  const row=fixture(), now=Date.parse(row.checked);
  const approve=p=>compile([{...row,proof:{...row.proof,...p}}],now);
  for(const p of [{value:24},{value:25.1},{unit:"views"},{source:"https://github.com/creator/another"},
    {date:"2026-11-25"},{date:"2026-12-27"},{date:"2026-02-30"},{provider:"X"},{window:""}])
    assert.throws(()=>approve(p));
  const visits={kind:"visits",provider:"Neon Gamewall",unit:"outbound clicks",value:500,
    source:"https://neongamewall.com/game/fixture",window:"Total at snapshot"};
  assert.equal(approve(visits).length,1);
  for (const p of [{value:499},{unit:"views"},{source:"https://unverified.dev/game/fixture"},{window:"Daily"}])
    assert.throws(()=>approve({...visits,...p}));
  const post="https://x.com/studio/status/123456789";
  const social={...row,creatorSource:post,proof:{kind:"likes",provider:"X",unit:"likes",
    value:25,source:post,window:"Post snapshot",date:"2026-12-19"}};
  assert.equal(compile([social],now).length,1);
  assert.throws(()=>compile([social],now+86400000));
});

function reviewed(id,proof) {
  const w=catalog.worlds.find(w=>w.id===id);
  const a={...fixture(),id,name:w.name,maker:w.maker,url:w.url,hostedUrl:w.url,
    repo:w.repo||null,creatorSource:proof.source,proof};
  delete a.supplement;
  a.subject=subject(a);
  return a;
}
const yc=(slug,value)=>({provider:"YC Astra Games",kind:"likes",unit:"likes",value,
  source:"https://astra-games.ycombinator.com/g/"+slug,date:"2026-12-26",window:"Game snapshot"});

test("YC likes bind to one reviewed listing and expire at the start of day 31",()=>{
  const proof=yc("san-francisco-parking-simulator-gh",148);
  const a=reviewed("dcd5e1c8caad",proof);
  const start=Date.parse(proof.date), expiry=start+31*86400000;
  const [result]=compile([a],start);
  assert.equal(validity(result).expires,expiry);
  assert.equal(compile([{...a,creatorSource:a.repo}],expiry-1).length,1);
  assert.throws(()=>compile([a],expiry));
  assert.throws(()=>compile([a],start-1));
  for(const change of [{value:99},{value:149},{kind:"visits"},{unit:"votes"},{window:"Creator total"},
    {source:yc("san-francisco-parking-simulator-1zz",148).source},
    {source:yc("skywing-iy",170).source},{source:proof.source+"/"},{date:"2026-12-25"}]){
    assert.throws(()=>compile([{...a,proof:{...proof,...change}}],start));
  }
  const sky=reviewed("ec06ea8e9719",yc("skywing-iy",170));
  assert.equal(compile([sky,a],start).length,2);
  assert.throws(()=>compile([{...sky,proof}],start));
  assert.throws(()=>compile([reviewed("fadf3be5590b",yc("under-the-street-1jj",100))],start),/pinned/);
});

test("additional YC games require an approved input review, independent identity and search fields",()=>{
  const proof=yc("office-printer-64",187), now=Date.parse(proof.date);
  const url="https://katherinebernstein.github.io/office-printer/";
  const a={...fixture(),id:"78bda92a7b2b",name:"Office Printer",maker:"Katherine Bernstein",
    url,hostedUrl:url,repo:"https://github.com/katherinebernstein/office-printer",
    proof,creatorSource:proof.source};
  a.subject=subject(a);
  assert(compile([a],now)[0].supplement);
  for(const changes of [{approved:false},{action:""},{supplement:null},{name:"Printer"},{maker:"Someone else"},
    {id:"111111111111"},{repo:null},{url:"https://other.dev/",hostedUrl:"https://other.dev/"},
    {creatorSource:"https://other.dev/"},{proof:yc("formula-drip-fz",172)}]){
    const bad={...a,...changes};
    bad.subject=subject(bad);
    assert.throws(()=>compile([bad],now));
  }
  assert.deepEqual(compile([],now),[]);
});

test("only the selected SF post has independent attribution; the X cutoff and expiry are unchanged",()=>{
  const proof={provider:"X",kind:"likes",unit:"likes",value:7250,window:"Post snapshot",
    date:"2026-12-26",source:"https://x.com/thijs/status/2091909073038082139"};
  const a=reviewed("55d410e92aac",proof);
  const now=Date.parse(proof.date), end=now+8*86400000;
  assert.equal(compile([a],end-1).length,1);
  assert.equal(compile([{...a,creatorSource:worlds.get(a.id).post}],now).length,1);
  assert.throws(()=>compile([a],end));
  for(const change of [{value:7300},{date:"2026-12-25"},{source:"https://x.com/thijs/status/2091909074556428474"},
    {source:"https://x.com/thijs/status/2091947008122929632"},{kind:"reposts",unit:"reposts"}])
    assert.throws(()=>compile([{...a,proof:{...proof,...change}}],now));
  assert.throws(()=>compile([{...fixture(),creatorSource:proof.source,proof}],now));
});

test("an unavailable local copy cannot silently load the untested remote route",async t=>{
  const id="973a4e308ee5";
  t.mock.method(Date,"now",()=>validity(approvals.find(a=>a.id===id)).checked);
  const nodes={},get=id=>nodes[id]??=element(),events=[];
  let frames=0;
  Object.assign(global,{location:{hostname:own},window:{...element(),navigator:{},matchMedia:()=>({matches:true})},
    CreatorMirror:{has:key=>key===id,document:async()=>{throw Error("digest mismatch");}},
    document:{...element(),getElementById:get,head:element(),createElement(tag){
      if(tag==="iframe")frames++;
      return element();
    }}});
  t.after(()=>{for(const k of ["location","window","document","CreatorMirror"])delete global[k];});
  const ui=create(worlds,pins,{status:(key,event)=>events.push([key,event]),touchVerified:key=>key===id});
  t.after(()=>ui.close());
  assert(ui.start(id));
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(events,[[id,"error"]]);
  assert.equal(frames,0);
  assert.equal(ui.frameLoaded,false);
  assert.equal(get("hostedRecovery").hidden,false);
  assert.match(get("hostedStatus").textContent,/unavailable/);
  assert.equal(get("hostedOriginal").href,worlds.get(id).url);
  ui.close();
  assert(ui.start(id));
  ui.close();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(events.length,1,"a canceled load cannot quarantine the next game");
});

test("only the selected local transfer is reused, with no speculative frame",async t=>{
  const id="973a4e308ee5";
  t.mock.method(Date,"now",()=>validity(approvals.find(a=>a.id===id)).checked);
  const nodes={},get=id=>nodes[id]??=element(),calls=[];
  const navigator={connection:{saveData:true}};
  Object.assign(global,{location:{hostname:own},window:{...element(),navigator},
    CreatorMirror:{has:key=>key===id,document:async(key,signal)=>{calls.push(signal);return "unverified";}},
    document:{...element(),getElementById:get,head:element(),createElement(){assert.fail("unexpected frame");}}});
  t.after(()=>{for(const k of ["location","window","document","CreatorMirror"])delete global[k];});
  const ui=create(worlds,pins,{});
  ui.warm(id);
  navigator.connection.saveData=false;
  ui.warm("unknown");
  assert.equal(calls.length,0);
  ui.warm(id);ui.warm(id);
  assert.equal(calls.length,1);
  ui.prepare(null);
  assert.equal(calls[0].aborted,true);
  ui.warm(id);
  assert(ui.start(id));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,2);
  assert.equal(ui.frameLoaded,false);
  assert.match(get("hostedStatus").textContent,/unavailable/);
  ui.close();
});


test("a later device review cannot advance renewal for an earlier device",()=>{
  const {reviewDate}=require("../scripts/local-controls.cjs");
  const earlier={checked:"2026-12-29"}, later={checked:"2026-12-30"};
  assert.equal(reviewDate({desktop:later,touch:earlier}),earlier.checked);
  assert.equal(reviewDate({desktop:earlier,touch:later}),earlier.checked);
  assert.equal(reviewDate({touch:later}),later.checked);
  assert.equal(reviewDate({desktop:earlier,touch:{checked:"2026-11-31"}}),undefined);
});

test("local controls match creator identity, device, launch and the reviewed instructions",()=>{
  const local=require("../scripts/local-controls.cjs");
  const checks=require("../data/interaction-checks.json");
  const passes=require("../src/device-passes.js");
  const picks=require("../src/tour-picks.js");
  for(const file of fs.readdirSync(require("node:path").join(__dirname,"../review/local-controls"))){
    assert.match(file,/^[a-f0-9]{12}\.json$/);
    const id=file.slice(0,12), record=local.receipt(id);
    const game=approvals.find(a=>a.id===id);
    assert(game && !game.mirrorOnly);
    assert.equal(record.url,game.hostedUrl);
    assert.equal(record.creator,game.creatorSource);
    assert.equal(record.subject,subject(game));
    assert.equal(record.checked,game.checked);
    assert.equal(game.controls,(record.desktop||record.touch).controls);
    assert.equal(game.touchControls,record.touch?.controls);
    const profiles=["desktop","touch"].filter(d=>record[d]);
    assert.deepEqual(checks.find(r=>r.id===id).devices,profiles);
    for(const d of profiles){
      const r=record[d];
      assert.equal(passes[d][id],"creator");
      if(!r.local){
        assert.deepEqual(r,require("../review/embedded-controls.json").worlds[id][d]);
        continue;
      }
      assert(local.reviewed(id,d,game.hostedUrl,local.digest(JSON.stringify(r))));
      if(r.directOnly || game.proof.provider==="X")assert(!picks[d].includes(id));
    }
  }
});

test("in-page receipts are tied to a reviewed identity, device, source and controls",()=>{
  const reviews=require("../review/embedded-controls.json");
  const matches=approvals.filter(a=>a.proof.provider==="Tab Tourist");
  assert(matches.length);
  for(const game of matches){
    const local=require("../scripts/local-controls.cjs");
    const receipt=game.mirrorOnly?require("../review/potku-controls.json"):(local.receipt(game.id)||reviews.worlds[game.id]);
    assert(receipt);
    assert.equal(game.checked,receipt.checked ?? reviews.checked);
    assert.equal(game.proof.date,game.checked);
    const devices=["desktop","touch"].filter(device=>receipt[device]);
    const checks=require("../data/interaction-checks.json").find(r=>r.id===game.id);
    if(game.mirrorOnly){
      assert(!checks,"a local-only receipt cannot qualify the original");
      assert.throws(()=>checkEntry({...game,mirrorOnly:false}));
      const builds=require("../data/creator-mirrors.json");
      assert.equal(receipt.sha256,builds.find(g=>g.id===game.id).sha256);
    }else assert.deepEqual(checks.devices,devices);
    for(const device of devices){
      const card=require("../review/tour-quality.json").find(w=>w.id===game.id)[device];
      if(receipt[device].local){
        assert.equal(card.run,undefined);
        assert(local.reviewed(game.id,device,game.hostedUrl,card.local));
        assert(!local.reviewed(game.id,device,game.hostedUrl+"?different",card.local));
        assert(!local.reviewed(game.id,device,game.hostedUrl,"0".repeat(64)));
        assert(!local.reviewed(game.id,device==="touch"?"desktop":"touch",game.hostedUrl,card.local));
        assert.throws(()=>checkEntry({...game,proof:{...game.proof,source:local.source("aaaaaaaaaaaa")}}));
      } else assert.equal(card.run,game.mirrorOnly?receipt.run:receipt[device].run||reviews.run);
      assert.equal(card.route,game.mirrorOnly?"mirror":"creator");
      if(game.mirrorOnly){
        const report=require("../data/device-checks.json")[device].find(r=>r.id===game.id);
        assert.equal(report.source,receipt.sha256);
        assert.equal(report.result,"confirmed");
        assert.equal(report.delivery,"mirror");
        assert.equal(report.job,receipt[device].job);
      }
      assert.equal(card.ms,receipt[device].ms);
    }
    for(const delta of [{controls:"Different tested action"}, {checked:"2026-12-25"},
      ...[{value:0},{date:"2026-12-25"},{source:game.creatorSource},{kind:"likes"}].map(p=>({proof:{...game.proof,...p}}))])
      assert.throws(()=>checkEntry({...game,...delta}));
  }
});
