"use strict";

// Run the shipped router and player shell together, offline. The DOM below
// deliberately cannot execute frame scripts or contact creator sites.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {readFileSync} = require("node:fs");
const {setTimeout:tick} = require("node:timers/promises");
const {deck,link,address,starters} = require("../play/travel.js");
const {approvals,validity,extend,unavailable} = require("../src/hosted.js");
const {lineup} = require("../src/player.js");
const now = Math.max(...approvals.map(a=>validity(a).checked));
const pins = lineup.filter(g=>!g.disabled).map(g=>g.id);
const creators = approvals.filter(a=>validity(a).expires>now && !unavailable(a.hostedUrl,now));
const ids = [...pins,...creators.map(a=>a.id)];

// The clock in shell() uses the newest review. Live eligibility still expires
// independently, even if no further release has been made.
test("archival stress fixtures have at least 100 distinct, non-duplicated routes",()=>{
  const launches=new Set(creators.map(a=>new URL(a.hostedUrl).href));
  assert.equal(launches.size,creators.length,"duplicate creator destination");
  assert.equal(new Set(ids).size,ids.length,"duplicate shuffle identity");
  assert(ids.length >= 100,"stress coverage fell below 100 routes");
});

test("a shuffle exhausts every valid destination, replans stale slots and retraces actual history",()=>{
  let roster=ids.slice(), n=1;
  const trip=deck(()=>roster,()=>((n=Math.imul(n,1664525)+1013904223>>>0)/2**32));
  let previous, path=[];
  const destinations=new Set();
  for(let round=0;round<100;round++){
    const lap=[];
    for(let i=0;i<ids.length;i++){
      const id=trip.peek();
      assert.notEqual(id,previous);
      assert.equal(trip.peek(),id,"preparation rerolled the next world");
      if(previous===ids[0])destinations.add(id);
      trip.arrive(id,"next");
      lap.push(id);
      path.push(id);
      previous=id;
    }
    assert.deepEqual(new Set(lap),new Set(ids));
  }
  assert(destinations.size>1);
  path.pop();
  for(const id of path.slice(-Math.max(100, ids.length)).reverse()){
    assert.equal(trip.back(),id);
    trip.arrive(id,"previous");
  }
  assert.equal(trip.back(),undefined);
  const reserved=trip.peek();
  roster=ids.filter(v=>v!==reserved);
  assert.notEqual(trip.peek(),reserved);
  roster=[];
  assert.equal(trip.peek(),undefined);
  const one=deck(()=>["solo","solo"]);
  one.arrive("solo","start");
  assert.equal(one.peek(),undefined);
  const prior=deck(()=>roster);
  for (const id of ["retired","kept","expired","active"])prior.arrive(id,"start");
  roster=["kept","active"];
  assert.equal(prior.back(),"kept");
  assert.equal(prior.back(),undefined);
});

test("shared trips travel between creator fragments and pinned paths without losing the origin",()=>{
  const origin="https://tabtourist.com/", pin=origin+"roadster-thrust", guest=creators[0].id;
  assert.equal(link(pin+"?ignored=yes",guest),origin+"#world="+guest);
  assert.equal(address(pin,guest,false,ids),origin+"#world="+guest);
  assert.equal(address(origin+"#world="+guest,pins[0],false,ids),pin);
  assert.equal(address(origin,guest,false,ids),undefined);
  assert.equal(address(pin,"unreviewed",false,ids),undefined);
});

const source=file=>readFileSync(require.resolve("../"+file),"utf8");

test("every remaining destination has an equal interval from the opener through the first five Tabs",()=>{
  for(const roster of [starters.desktop,starters.touch]){
    assert(roster.length>5);
    for(let stop=0;stop<=5;stop++){
      const remaining=roster.slice(stop);
      for(let i=0;i<remaining.length;i++){
        for(const fraction of [0.001,0.5,0.999]){
          const sample=(i+fraction)/remaining.length;
          const trip=deck(()=>roster,()=>sample);
          for(const id of roster.slice(0,stop))trip.arrive(id,"next");
          assert.equal(trip.peek(),remaining[i]);
          assert.equal(trip.peek(0),remaining[i],"prefetch cannot reroll");
        }
      }
    }
  }
});

test("reloads and other tabs share visits, never reservations, separately per device",()=>{
  const values=new Map(), storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  let roster=["a","b","c"],device="desktop";
  const open=()=>deck(()=>roster,()=>0,undefined,{storage,device:()=>device});
  const first=open(), second=open();
  assert.equal(first.peek(),"a");
  assert.equal(values.size,0);
  second.arrive(second.peek(),"start");
  assert.equal(first.peek(),"b","another tab consumed the reservation");
  first.arrive("b","next");
  device="touch";
  const mobile=open();
  assert.equal(mobile.peek(),"a");
  mobile.arrive("a","start");
  device="desktop";
  assert.equal(open().peek(),"c");
  const third=open();
  assert.equal(first.peek(),"c");
  third.arrive("c","start");
  assert.equal(first.peek(),"a","another tab finished the lap");
  roster=["b","a","new"];
  const resumed=open();
  assert.equal(resumed.peek(),"new","a new approval is unseen and retired ones cannot be drawn");
  resumed.arrive("new","start");
  assert.equal(open().peek(0.99999),"a","reload cannot repeat the last stop across laps");
  device="touch";
  assert.equal(open().peek(),"b");
});

test("blocked, corrupted, or stale storage cannot break the lap or expand its roster",()=>{
  const roster=["a","b","c"];
  const blocked=()=>{throw Error("denied");};
  for(const getItem of [blocked,()=>"invalid",()=>'{"seen":["x"],"last":"x"}',()=>'{"seen":[1],"last":1}']){
    const trip=deck(()=>roster,()=>0,undefined,{storage:{getItem,setItem:blocked}});
    for(const id of roster){
      assert.equal(trip.peek(),id);
      trip.arrive(id,"next");
    }
    assert.equal(trip.peek(),"a");
  }
});

function shell(opener,storage,coarse=false,sample,evidence,picks={desktop:ids,touch:touchPool},renewal){
  const profile=typeof coarse==="object"?coarse:null;
  const location=new URL((renewal?"https://tabtourist.com/":"https://test.example/")+(opener?.path??(opener==="globe"?"":opener?"#world="+opener:opener===null?"#directory":"#play")));
  function node(){
    return {
      value:"",removeAttribute(k){delete this[k];},firstElementChild:{},lastElementChild:{},dataset:{},children:[],events:{},classList:{toggle(){},add(){},remove(){}},
      setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];},
      addEventListener(k,fn){this.events[k]=fn;},removeEventListener(k,fn){if(this.events[k]===fn)delete this.events[k];},
      querySelector(selector){return selector==="img"?{}:null;},querySelectorAll(){return [];},
      append(...args){this.children.push(...args);},
      replaceChildren(...args){this.children=args;},
      focus(){document.activeElement=this;},
      show(){this.open=true;},showModal(){this.open=true;},close(){this.open=false;}
    };
  }
  const elements=new Map(), $=id=>elements.get(id);
  for(const [,id,rest] of source("index.html").matchAll(/\bid="([\w-]+)"([^>]*)>/g))
    elements.set(id,{...node(),hidden:/\bhidden\b/.test(rest)});
  $("intro").remove=()=>{
    assert($("player").open, "keep the readable page until the player is open");
    elements.delete("intro");
  };
  const models=[...source("index.html").matchAll(/<button [^>]*role="menuitemradio"[^>]*value="(\w*)">([^<]+)/g)]
    .map(([,value,textContent])=>({...node(),value,textContent}));
  $("modelMenu").children=models;
  $("modelMenu").querySelectorAll=()=>$("modelMenu").children;
  const document={...node(),getElementById:$,body:node(),head:node(),
    createElement(tag){
      if(tag==="link")return {...node(),remove(){document.head.children=document.head.children.filter(el=>el!==this);}};
      return {...node(),contentWindow:{},contentDocument:{body:node(),createElement:node}};
    },
    querySelectorAll:sel=>sel==="[data-scope]"?[{...node(),dataset:{scope:"live"}}]:[],querySelector:()=>node()};
  if(opener?.path)document.documentElement={dataset:{worldId:opener.id,worldSlug:opener.slug}};
  document.activeElement=document.body;
  const window={...node(),navigator:{webdriver:true},matchMedia:q=>({matches:coarse && q==="(pointer: coarse)"})};
  const requests=[];
  if(profile){
    if(profile.readings)window.fetch=async()=>({ok:true,json:async()=>profile.readings});
    Object.assign(window.navigator,{hardwareConcurrency:profile.memory,deviceMemory:profile.memory,
      connection:{saveData:!!profile.saveData,effectiveType:profile.network}});
    window.matchMedia=query=>({matches:query.includes(profile.device==="touch"?"pointer: coarse":"pointer: fine")});
  }
  const primary=window.matchMedia("(pointer: coarse)");
  const media=window.matchMedia;
  primary.addEventListener=(event,callback)=>{if(event==="change")primary.changed=callback;};
  window.matchMedia=q=>q==="(prefers-reduced-motion: reduce)"?{matches:!!profile?.reducedMotion}:
    q==="(pointer: coarse)"?primary:media(q);
  window.localStorage=storage;
  const history={replaceState(_state,_title,value){location.href=new URL(value,location).href;}};
  const html="<html><head></head><body>Test world</body></html>";
  const data=new TextEncoder().encode(html).buffer;
  const localOnly=new Set(creators.filter(a=>a.mirrorOnly).map(a=>a.id));
  const fixture=(list)=>Object.fromEntries(list.map(id=>[id,pins.includes(id)?"pin":localOnly.has(id)?"mirror":"creator"]));
  // Verify routing and the opaque-frame relay. A stub cannot execute game code.
  const mirrors={has:id=>localOnly.has(id),document:async()=>'<meta name="tt-mirror">',relay(){}};
  const subscribe=window.addEventListener.bind(window);
  window.addEventListener=(event,handler)=>{
    const existing=window.events[event];
    subscribe(event,event==="message" && existing ? e=>{existing(e);handler(e);} : handler);
  };
  // Full-roster stress tests deliberately visit every frame. Separate release
  // tests below exercise the shipped scorecard and device lists together.
  const ctx={
    setTransform(){},clearRect(){this.markers=[];},moveTo(){},beginPath(){this.circle=null;},stroke(){},
    measureText(){
      return {actualBoundingBoxLeft:4,actualBoundingBoxRight:2,actualBoundingBoxAscent:8,actualBoundingBoxDescent:1};
    },
    fillText(text,x,y,width){
      const dot=this.markers.at(-1);
      assert.equal(x,dot.x+1);
      assert.equal(y,dot.y+3.5);
      assert(width<2*dot.r);
      dot.count=Number(text);
      dot.fontSize=Number(this.font.match(/([\d.]+)px/)[1]);
    },
    createRadialGradient(x,y,inner){return {inner,addColorStop(){}};},
    arc(x,y,r){
      if(r>100){this.center={x,y};this.radius=r;}
      else if(r>2)this.circle={x,y,r};
    },
    fill(){
      // A halo begins outside the marker. The face is solid or filled from the center.
      if(this.circle && !this.fillStyle.inner)this.markers.push(this.circle);
    }
  };
  const canvas={...node(),getContext:()=>ctx,style:{},clientWidth:640,clientHeight:640,
    setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0})};
  $("planet").querySelector=()=>canvas;
  $("cityMenu").offsetLeft=216;
  const timers=new Set();
  function fire(ms){
    const timer=[...timers].find(t=>t.ms===ms);
    assert(timer,"no pending timer for "+ms+"ms");
    timers.delete(timer);
    timer.fn();
  }
  const context=vm.createContext({
    ResizeObserver:class {constructor(callback){this.callback=callback;}observe(el){el.resize=this.callback;}},Option:class {constructor(text,value){Object.assign(this,{text,value});}},
    requestAnimationFrame:fn=>{canvas.frame=fn;return 1;},cancelAnimationFrame(){},CreatorMirror:mirrors,TourPicks:picks,DevicePasses:evidence??{desktop:fixture(ids),touch:fixture(touchPool)},Image:class {decode(){return new Promise(()=>{});}},document,window,history,location,URL,URLSearchParams,performance,
    matchMedia:window.matchMedia,crypto,Blob,AbortController,AbortSignal,TextEncoder,TextDecoder,btoa,unescape,
    Date:class extends Date {static now(){return renewal?.now??now;}},
    ...(profile ? {Math:Object.assign(Object.create(Math),{random:profile.random})} : {}),
    fetch:async(_url,{signal,priority})=>{
      if(profile?.details && _url==="/src/test/details.json"){
        profile.details.push(priority);
        return Response.json({});
      }
      if(profile?.rankings && Object.hasOwn(profile.rankings,_url))return Response.json(profile.rankings[_url]);
      if(renewal&&_url==="/api/renewals")return new Response(JSON.stringify(renewal.data));
      if(_url==="/data/x-views.json" && profile?.readings)return window.fetch();
      if(profile)await new Promise(finish=>requests.push({finish,signal}));
      return {ok:true,arrayBuffer:async()=>data};
    },
    setTimeout(fn,ms){const timer={fn,ms};timers.add(timer);return timer;},
    clearTimeout(timer){timers.delete(timer);},setInterval(){},
  });
  if(profile?.rankings)window.fetch=context.fetch;
  if(sample!==undefined)context.Math=Object.assign(Object.create(Math),{random:()=>sample});
  for(const file of ["src/places.js","src/globe.js","src/models.js","src/ranking.js","src/player.js","play/travel.js","data/catalog.js","src/search.js","play/art.js","src/hosted-list.js","src/hosted.js"]){
    vm.runInContext(source(file),context,{filename:file});
  }
  vm.runInContext('for(const pin of LiveTour.lineup)pin.files=[["test","a4355fd2b36c97da9b4647bb0046744bb92f2520"],["fixture","a4355fd2b36c97da9b4647bb0046744bb92f2520"]]',context);
  if(profile?.details)vm.runInContext('catalog.details="/src/test/details.json"',context);
  vm.runInContext(source("play/play.js"),context,{filename:"play/play.js"});
  function key(shiftKey=false,extra={}){
    let prevented=false;
    document.events.keydown({key:"Tab",target:$("liveNext"),shiftKey,preventDefault(){prevented=true;},...extra});
    return prevented;
  }
  async function mounted(){
    const id=$("player").dataset.world;
    const pin=pins.includes(id);
    assert.equal(!!$("hosted").open,!pin);
    if(mirrors.has(id)){
      await tick(0);
      const box=$("hostedScreen").children[0];
      assert.equal(box["data-mirror"],id);
      assert.equal(box.sandbox,"allow-scripts");
      assert.equal(box.src,undefined);
      box.events.load();
      const token=box.srcdoc.match(/\("([a-f0-9-]+)","https:\/\/test\.example"\)/)?.[1];
      assert(token);
      return action=>window.events.message({origin:"null",source:box.contentWindow,data:{key:token,action}});
    }
    assert.equal($("hostedScreen").children.length,Number(!pin));
    if(pin){
      const end=performance.now()+5000;
      while(performance.now()<end && !$("screen").children.length)await tick(2);
      assert.equal($("screen").children.length,1,"missing pin "+id);
      const frame=$("screen").children[0];
      const token=frame.srcdoc.match(/"https:\/\/test\.example","([a-f0-9-]+)"/)?.[1];
      assert(token);
      const relay=action=>window.events.message({origin:"null",source:frame.contentWindow,data:{key:token,action}});
      relay("ready");
      assert.equal($("loading").hidden,true);
      return relay;
    }
    assert.equal($("screen").children.length,0);
    const box=$("hostedScreen").children[0];
    box.events.load();
    const [back,child,next]=box.contentDocument.body.children;
    assert.equal(child.src,creators.find(a=>a.id===id).hostedUrl);
    child.events.load();
    assert.equal(child.sandbox,"allow-scripts allow-same-origin allow-pointer-lock");
    return action=>(action==="previous"?back:next).events.focus();
  }
  return {$,key,mounted,location,requests,primary,window,fire,document};
}

for(const [mode,first] of [["keyboard",pins[0]],["touch",creators[0].id],["frame",pins[1]]]){
  test(mode+" traverses two complete laps and retraces a full lap",async()=>{
    const {$,key,mounted}=shell(first);
    const path=[first];
    const current=()=>$("player").dataset.world;
    assert.equal(current(),first);
    assert.equal(+$("playHereCount").textContent,ids.length);
    assert.equal(key(false,{ctrlKey:true}),false);
    key(false,{repeat:true});
    assert.equal(current(),first);
    async function move(back){
      const old=current(),control=await mounted();
      if(mode==="keyboard")assert(key(back));
      if(mode==="touch")$(back?"livePrev":"liveNext").onclick();
      if(mode==="frame")control(back?"previous":"next");
      const id=current();
      assert.notEqual(id,old);
      assert(ids.includes(id));
      return id;
    }
    for(let i=1;i<2*ids.length;i++)path.push(await move(false));
    for(const start of [0,ids.length])assert.deepEqual(new Set(path.slice(start,start+ids.length)),new Set(ids));
    path.pop();
    for(let i=0;i<ids.length;i++)assert.equal(await move(true),path.pop());
  });
}

test("touch openings and the first five Tabs use the same complete roster",()=>{
  const {$}=shell(undefined,undefined,true,0);
  for(const expected of touchPool.slice(0,6)){
    assert.equal($("player").dataset.world,expected);
    $("liveNext").onclick();
  }
  const last=shell(undefined,undefined,true,0.999999);
  assert.equal(last.$("player").dataset.world,touchPool.at(-1));
  assert.equal(shell(creators.at(-1).id,undefined,true,0).$("player").dataset.world,creators.at(-1).id);
});

test("Tab and the next page opening advance a single lap on desktop and touch",()=>{
  for(const touch of [false,true]){
    const pool=touch?touchPool:ids;
    const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
    const visit=()=>shell(undefined,store,touch,0);
    let tour=visit();
    for(let i=0;i<pool.length;i++){
      if(i && i%9===0)tour=visit();
      else if(i)tour.$("liveNext").onclick();
      assert.equal(tour.$("player").dataset.world,pool[i],"unexpected stop "+i);
    }
  }
});

test("fresh Tab Tour visits cycle through all fixture openings and keep explicit links intact",()=>{
  const values=new Map(), store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const harbin=lineup.find(g=>g.credit==="harbin").id;
  const openers=ids;
  const opens=openers.map(()=>shell(undefined,store).$("player").dataset.world);
  assert.deepEqual(new Set(opens),new Set(openers));
  assert.equal(shell(harbin,store).$("player").dataset.world,harbin);
  assert.notEqual(shell(undefined,store).$("player").dataset.world,harbin);
  assert.equal(shell(opens[1],store).$("player").dataset.world,opens[1]);
});

test("a creator switch keeps one dialog, rejects late events and never resumes the previous game",async()=>{
  const [one,two,three]=creators;
  const {$,mounted}=shell(one.id);
  const oldControl=await mounted();
  const screen=$("hostedScreen"), dialog=$("hosted"), results=$("results");
  const old=screen.children[0].contentDocument.body.children[1];
  let focuses=0;
  $("liveNext").focus=()=>focuses++;
  dialog.show=dialog.close=()=>assert.fail("the creator dialog must stay open between games");
  function select(id){
    $("directory").hidden=false;
    const target={dataset:{world:id},closest:s=>s.startsWith("a")?null:target};
    results.onclick({target});
    assert.equal($("player").dataset.world,id);
    assert.equal(screen.children.length,1);
    assert.equal(screen["aria-busy"],"true");
    assert.equal($("hosted").getAttribute("aria-label"),creators.find(c=>c.id===id).name);
  }
  select(two.id);
  assert.equal(focuses,1,"do not refocus the outgoing game");
  const second=screen.children[0];
  select(three.id);
  second.events.load();
  assert.equal(second.contentDocument.body.children.length,0);
  old.events.error();
  old.events.load();
  oldControl("previous");
  assert.equal(screen["aria-busy"],"true");
  assert.equal($("player").dataset.world,three.id);
  await mounted();
  assert.equal(screen["aria-busy"],"false");
});

test("search updates completion without rebuilding an unchanged list",()=>{
  const {$}=shell(creators[0].id);
  const input=$("query"), results=$("results");
  $("directory").hidden=false;
  let writes=0, html="";
  Object.defineProperty(results,"innerHTML",{get:()=>html,set:s=>{html=s;writes++;}});
  const query=text=>{
    input.value=text;
    input.selectionStart=input.selectionEnd=text.length;
    input.oninput();
  };
  query("Bogota");
  assert.match(html,/Bogotá/);
  const original=writes;
  query("Bogota ");
  assert.equal(writes,original);
  assert.equal($("ghost").firstElementChild.textContent,"Bogota ");
  query("Singapore");
  assert(writes>original);
});

for(const touch of [false,true]){
  test((touch?"touch":"desktop")+" shows the tip only on first arrival, even before dismissal",()=>{
    const saved=new Map();
    const store={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
    const home=()=>shell("globe",store,touch);
    const {$}=home();
    assert.equal($("firstStop").hidden,false);
    assert.equal($("player").dataset.world,undefined);
    assert.equal(home().$("firstStop").hidden,true);
    assert.equal(home().$("firstStop").hidden,true);
    $("dismissGuide").events.click();
    assert.equal($("firstStop").hidden,true);
    assert.equal($("planet").hidden,false);
    assert.equal($("player").dataset.world,undefined);
  });
}

test("shared links, returning players and blocked storage skip the tip",()=>{
  const saved=new Map();
  const store={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
  assert.equal(shell(pins[0],store).$("firstStop").hidden,true);
  assert.equal(shell("globe",store).$("firstStop").hidden,true);
  for(const key of [require("../src/player.js").openerKey,"tab-tourist.shuffle.v1.touch","project-activity-v1"]){
    saved.clear();
    saved.set(key,"{}");
    assert.equal(shell("globe",store).$("firstStop").hidden,true);
  }
  saved.clear();
  assert.equal(shell("globe",{...store,setItem(){throw Error("disabled");}}).$("firstStop").hidden,true);
});

test("the globe and city menus skip extra directory data until List opens",async()=>{
  for(const device of ["desktop","touch"]){
    const details=[],activity=[];
    const rankings={
      get "/data/trending.json"(){activity.push("opens");return {at:now,counts:{}};},
      "/data/x-views.json":{"5a7bf1eb690e":{at:now,total:5}}
    };
    const {$}=shell("globe",undefined,{device,random:()=>0,details,rankings});
    const picker=$("cities");
    picker.value=picker.children.find(o=>o.text.startsWith("San Francisco,")).value;
    picker.onchange();
    assert.match($("cityRows").innerHTML,/Ride Around SF/);
    $("dismissCity").onclick();
    assert.deepEqual(details,[]);
    assert.deepEqual(activity,[]);
    $("listView").onclick();
    await tick(0);
    assert.deepEqual(details,["low"]);
    assert.deepEqual(activity,["opens"]);
    $("atlas").onclick();
    $("listView").onclick();
    assert.deepEqual(details,["low"]);
    assert.deepEqual(activity,["opens"]);
  }
});

test("the globe, directory, pinned and hosted worlds replace the readable entry page",()=>{
  for(const route of ["globe",null,pins[0],creators[0].id]){
    const {$}=shell(route);
    assert($("player").open);
    assert.equal($("intro"),undefined);
  }
});

test("List keeps the trip in place on click and Space, preserving native new-tab navigation",()=>{
  const {$}=shell(pins[0]);
  $("leave").onclick();
  const list=$("listView");
  const active=$("player").dataset.world;
  assert(active);
  let prevented=0;
  const preventDefault=()=>{prevented++;};
  for(const modifier of ["ctrlKey","metaKey","shiftKey","altKey"]) {
    list.onclick({[modifier]:true,preventDefault});
    assert(!$("planet").hidden);
  }
  assert.equal(prevented,0);
  list.click=()=>list.onclick({preventDefault});
  list.click();
  assert.equal(prevented,1);
  assert.equal(list["aria-pressed"],"true");
  assert.equal($("player").dataset.world,active);
  $("atlas").onclick();
  list.onkeydown({key:" ",preventDefault});
  assert.equal(prevented,2);
  assert.equal(list["aria-pressed"],"false");
  list.onkeyup({key:" "});
  assert.equal(list["aria-pressed"],"true");
  assert.equal($("player").dataset.world,active);
});

test("home parks the tour until a visitor chooses to play",()=>{
  const {$}=shell("globe");
  assert.equal($("player").dataset.world,undefined);
  assert.equal($("planet").hidden,false);
  const sf=$("cities").children.find(o=>o.text.startsWith("San Francisco,"));
  $("cities").value=sf.value;
  $("cities").onchange();
  assert.equal($("cityName").textContent,"San Francisco");
  assert.match($("cityRows").innerHTML,/Ride Around SF/);
  assert($("cityMetric").hidden,"no measurements loaded");
  const displayed=$("cityRows").innerHTML.split(/(?=<(?:button|a) [^>]*data-world=)/).filter(row=>row.includes("data-world="));
  assert(displayed.length>5);
  assert(displayed.slice(5).every(row=>row.startsWith("<button ")));
  $("dismissCity").onclick();
  assert($("cityMenu").hidden);
  $("tourView").onclick();
  assert($("planet").hidden);
  assert($("player").dataset.world);
  assert($("directory").hidden);
});

test("a multi-world pin shows the top five by total X views even with one playable world",async()=>{
  const ranked=["ef09d5ea20bb","55d410e92aac","0492c39504b9","fadf3be5590b","06f8662d93e0","5a7bf1eb690e"];
  const readings=Object.fromEntries(ranked.map((id,i)=>[id,{at:now,total:600-i*50,day:i*10}]));
  const {$}=shell("globe",undefined,{device:"desktop",random:()=>.5,rankings:{
    "/data/x-views.json":readings,
    "/data/trending.json":{at:now,counts:{"5a7bf1eb690e":2000}}
  }},undefined,{desktop:{fadf3be5590b:"pin"},touch:{}});
  const canvas=$("planet").querySelector("canvas");
  const press=key=>canvas.onkeydown({key,preventDefault(){}});
  const index=$("cities").children.findIndex(o=>o.text==="San Francisco, United States");
  assert(index>0);
  for(let i=0;i<index;i++)press("ArrowRight");
  press("Enter");
  assert.equal($("player").dataset.world,undefined);
  assert.equal($("cityMenu").hidden,false);
  await tick(0);
  const rows=$("cityRows").innerHTML;
  assert.deepEqual([...rows.matchAll(/data-world="([^"]+)"/g)].map(m=>m[1]),ranked.slice(0,5));
  assert.match(rows,/<button [^>]*data-world="fadf3be5590b"/);
  assert.match(rows,/>600</);
  for(const id of ["citySort","cityViews","cityTrending","cityWindow"])assert.equal($(id),undefined);
});

test("city panels show only meaningful comparisons, retaining measured zeroes and accessible launch actions",async()=>{
  const {$}=shell("globe",undefined,{device:"desktop",random:()=>.5,rankings:{
    "/data/trending.json":{at:now,counts:{"5a7bf1eb690e":9}},
    "/data/x-views.json":{
      "5a7bf1eb690e":{at:now,total:1234567,day:0},
      "fadf3be5590b":{at:now,total:128,day:7},
      "06f8662d93e0":{at:now,total:0,day:0}
    }
  }});
  await tick(0);
  const picker=$("cities"), rows=$("cityRows");
  const choose=name=>{
    picker.value=picker.children.find(o=>o.text===name).value;
    picker.onchange();
  };
  const options=picker.children.map(o=>o.text);
  assert(options.includes("Cambridge, United States") && options.includes("Cambridge, United Kingdom"));
  for(const city of ["San Francisco","Tokyo"]){
    assert.equal(options.filter(name=>name.startsWith(city+",")).length,1);
  }
  assert.doesNotMatch(options.join("\n"),/[·•—]|\d+ worlds/);
  choose("San Francisco, United States");
  assert.equal($("cityCountry"),undefined);
  assert.equal($("cityMetric").hidden,false);
  assert.match(rows.innerHTML,/^<button [^>]*data-world="5a7bf1eb690e"/);
  assert.match(rows.innerHTML,/>1.23M</);
  assert.match(rows.innerHTML,/aria-label="1,234,567 X post views/);
  assert.match(rows.innerHTML,/aria-label="No X measurement available">—</);
  assert.match(rows.innerHTML,/aria-label="0 X post views/);
  assert.doesNotMatch(rows.innerHTML,/>7<|United States/);
  assert.match(rows.innerHTML,/<span class="srOnly">Play here<\/span>/);
  assert.match(rows.innerHTML,/<span class="srOnly">Open creator site in a new tab<\/span>/);
  for(const name of ["Oakland, United States","Taipei, Taiwan"]){
    choose(name);
    assert($("cityMetric").hidden);
    assert.doesNotMatch(rows.innerHTML,/class="metric"|[·•—]/);
    assert.match(rows.innerHTML,/data-world=/);
  }
});

test("every city uses its own reviewed images and keeps unillustrated worlds as text rows",async()=>{
  const art=require("../play/art.js");
  const {worlds,featured}=vm.runInNewContext(source("data/catalog.js")+";catalog");
  extend(worlds,now);
  const byId=new Map(worlds.map(w=>[w.id,w]));
  const {$}=shell("globe",undefined,{device:"desktop",random:()=>.5,rankings:{
    "/data/x-views.json":{"ef09d5ea20bb":{at:now,total:1000,day:0}}
  }});
  await tick(0);
  const picker=$("cities"), rows=$("cityRows");
  const seen=new Set();
  for(const city of picker.children.filter(o=>o.value)){
    picker.value=city.value;
    picker.onchange();
    const items=[...rows.innerHTML.matchAll(/<(a|button) [^>]*data-world="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)];
    assert(items.length>0,city.text);
    assert(items.slice(5).every(([,tag])=>tag==="button"),city.text+" extra rows must play here");
    for(const [,tag,id,html] of items){
      const w=byId.get(id);
      assert(w && !seen.has(id),id);
      seen.add(id);
      const image=art.path(w,featured);
      assert.equal(html.includes("cityThumb"),!!image,w.name);
      assert.equal(html.match(/<img [^>]*src="([^"]+)"/)?.[1]||"",image,w.name);
      assert.equal(html.match(/<svg /g)?.length,1,"only the launch icon belongs in "+w.name);
      if(id==="ef09d5ea20bb"){
        assert.equal(tag,"a");
        assert.match(html,/<strong>Downhill SF<\/strong><small>Higgsfield AI<\/small>/);
      }
    }
  }
  assert(seen.has("ef09d5ea20bb"));
  let removed=false;
  rows.events.error({target:{matches:s=>s==="img.cityThumb",remove(){removed=true;}}});
  assert(removed,"a broken preview should remove just the image");
});

test("the logo returns to the overview from a city, a list or a running tour",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"), ctx=canvas.getContext("2d");
  const before=performance.now();
  canvas.frame(before);
  const radius=ctx.radius;
  $("cities").value=$("cities").children.find(o=>o.text.startsWith("San Francisco,")).value;
  $("cities").onchange();
  canvas.frame(before+800);
  assert(ctx.radius>radius);
  $("leave").onclick();
  canvas.frame(before+1600);
  assert.equal(ctx.radius,radius);
  assert($("cityMenu").hidden);
  assert(!$("planet").hidden);
  $("listView").onclick();
  assert($("planet").hidden);
  $("leave").onclick();
  assert(!$("planet").hidden);
  assert.equal($("player").dataset.world,undefined);
  $("tourView").onclick();
  const world=$("player").dataset.world;
  assert(world);
  $("leave").onclick();
  assert(!$("planet").hidden);
  $("tourView").onclick();
  assert.equal($("player").dataset.world,world);
  assert($("directory").hidden);
  assert.doesNotMatch(source("index.html"),/indexLabel|>Index<|title="Explore worlds/);
});

test("wheel, drag and pinch can take over a city flight without jumping the camera",()=>{
  for(const action of ["out","in","drag","pinch"]){
    const {$}=shell("globe");
    const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
    let time=performance.now();
    const frame=ms=>canvas.frame(time+=ms);
    frame(16);
    const start=ctx.radius;
    $("cities").value=$("cities").children.find(o=>o.text.startsWith("San Francisco,")).value;
    $("cities").onchange();
    frame(action==="drag"?310:800);
    const {x,y}=ctx.center, radius=ctx.radius;
    assert(x<320 && radius>start);
    const finger=(pointerId,clientX)=>({pointerId,button:0,pointerType:"touch",clientX,clientY:y,timeStamp:time});
    if(action==="out" || action==="in"){
      canvas.events.wheel({...finger(1,x),deltaY:action==="out"?10:-48,preventDefault(){}});
    }else{
      canvas.onpointerdown(finger(1,x-40));
      if(action==="pinch")canvas.onpointerdown(finger(2,x+40));
      canvas.onpointermove(finger(1,x-30));
    }
    assert($("cityMenu").hidden,action);
    frame(16);
    assert(ctx.center.x<320 && ctx.center.x>=x,action+" must not snap to center");
    if(action==="drag")assert.equal(ctx.radius,radius);
    else if(action==="in")assert(ctx.radius>radius);
    else assert(ctx.radius<radius);
    if(action==="pinch")canvas.onpointerup({...finger(2,x+40),type:"pointerup"});
    if(action==="pinch" || action==="drag")canvas.onpointerup({...finger(1,x-30),type:"pointerup"});
    for(let i=0;i<35;i++)frame(40);
    assert.equal(ctx.center.x,320);
    if(action==="out")assert.equal(ctx.radius,start);
    assert($("cityMenu").hidden);
    assert(ctx.markers.length>0);
  }
});

test("drag coasts to rest, waits one second, then resumes automatic rotation",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  let time=performance.now();
  const frame=()=>{canvas.frame(time+=40);return ctx.markers;};
  const pointer=x=>({pointerId:1,button:0,clientX:x,clientY:320,timeStamp:time});
  frame();
  canvas.onpointerdown(pointer(320));
  frame();
  canvas.onpointermove(pointer(355));
  const dragged=frame();
  canvas.onpointerup({...pointer(355),type:"pointerup"});
  assert.notDeepEqual(frame(),dragged);
  // The flick winds down in just over a second. Allow a short time to aim.
  for(let i=0;i<30;i++)frame();
  const stopped=ctx.markers;
  for(let i=0;i<18;i++)frame();
  assert.deepEqual(ctx.markers,stopped);
  for(let i=0;i<8;i++)frame();
  assert.notDeepEqual(ctx.markers,stopped);
});

test("the globe resumes at its current scale after a click, regional zoom, scroll, pinch or key zoom",()=>{
  for(const input of ["click","cluster","wheel","pinch","key"]){
    const {$}=shell("globe",undefined,input==="pinch");
    const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
    let time=performance.now();
    const frame=ms=>{canvas.frame(time+=ms);return ctx.markers;};
    const pointer=(pointerId,clientX,clientY=320)=>({button:0,pointerId,clientX,clientY,
      timeStamp:time,pointerType:input==="pinch"?"touch":"mouse"});
    const lift=e=>canvas.onpointerup({...e,type:"pointerup"});
    const markers=frame(20), start=ctx.radius;
    if(input==="wheel")canvas.events.wheel({...pointer(1,320),deltaY:-120,preventDefault(){}});
    else if(input==="key")canvas.onkeydown({key:"+",preventDefault(){}});
    else if(input==="pinch"){
      canvas.onpointerdown(pointer(1,270));
      canvas.onpointerdown(pointer(2,370));
      canvas.onpointermove(pointer(2,420));
      lift(pointer(2,420));
      lift(pointer(1,270));
    }else{
      const pin=input==="cluster"?markers.find(p=>p.x<320 && p.y<320 && p.count>=12):{x:5,y:5};
      const e=pointer(1,pin.x,pin.y);
      canvas.onpointerdown(e);
      lift(e);
    }
    for(let step=0;step<16;step++)frame(45);
    const radius=ctx.radius, settled=ctx.markers;
    assert.equal(radius>start,input!=="click",input);
    assert.deepEqual(frame(100),settled,input+" should allow time to aim");
    assert.notDeepEqual(frame(450),settled,input+" should resume without another gesture");
    assert.equal(ctx.radius,radius,input+" should preserve zoom");
  }
});

test("a stationary pointer releases a pin, while keyboard focus and manual pause stay in control",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  Object.assign(canvas,{offsetLeft:0,offsetTop:0});
  Object.assign($("pinLabel"),{offsetWidth:80,style:{}});
  $("planet").clientWidth=canvas.clientWidth;
  let time=performance.now();
  const frame=ms=>{canvas.frame(time+=ms);return ctx.markers;};
  const press=key=>canvas.onkeydown({key,preventDefault(){}});
  const pin=frame(25).find(p=>Math.hypot(p.x-320,p.y-320)<200);
  canvas.onpointermove({clientX:pin.x,clientY:pin.y,pointerType:"mouse"});
  const over=frame(50);
  assert(!$("pinLabel").hidden);
  assert.deepEqual(frame(400),over);
  assert.notDeepEqual(frame(800),over);
  for(let i=0;i<80;i++)frame(50);
  assert($("pinLabel").hidden,"the label should leave with the marker");
  press("ArrowRight");
  const focused=frame(50);
  assert.deepEqual(frame(3000),focused);
  canvas.onblur();
  assert.notDeepEqual(frame(50),focused);
  press("p");
  press("+");
  const paused=frame(50);
  assert.deepEqual(frame(5000),paused);
  press("p");
  assert.notDeepEqual(frame(50),paused);
});

test("a settled city and a motionless globe sleep until the next input",()=>{
  for(const device of ["desktop","touch"])for(const reducedMotion of [false,true]){
    const {$}=shell("globe",undefined,{device,reducedMotion,random:()=>.5});
    const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
    let t=performance.now();
    function advance(ms){
      const callback=canvas.frame;
      assert.equal(typeof callback,"function");
      canvas.frame=null;
      callback(t+=ms);
    }
    advance(20);
    const initial=ctx.radius;
    if(reducedMotion){
      advance(20);
      assert.equal(canvas.frame,null);
    }
    const picker=$("cities");
    picker.value=picker.children.find(o=>o.text.startsWith("San Francisco,")).value;
    picker.onchange();
    advance(810);
    advance(20);
    assert.equal(canvas.frame,null);
    assert(ctx.radius>initial);
    canvas.resize();
    advance(40);
    advance(40);
    assert.equal(canvas.frame,null);
    $("dismissCity").onclick();
    advance(820);
    advance(20);
    assert.equal(ctx.radius,initial);
    if(reducedMotion)assert.equal(canvas.frame,null);
    else assert.equal(typeof canvas.frame,"function");
    canvas.events.wheel({clientX:320,clientY:320,deltaY:-120,preventDefault(){}});
    advance(40);
    assert(ctx.radius>initial);
  }
});

test("reduced motion keeps the zoomed globe still",()=>{
  const {$}=shell("globe",undefined,{device:"desktop",reducedMotion:true,random:()=>.5});
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  const t=performance.now();
  canvas.frame(t);
  canvas.onkeydown({key:"+",preventDefault(){}});
  canvas.frame(t+50);
  const markers=ctx.markers;
  canvas.frame(t+5000);
  assert.deepEqual(ctx.markers,markers);
});

test("arrow keys label the selected city even within a shared marker",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"),label=$("pinLabel");
  Object.assign(canvas,{offsetLeft:0,offsetTop:0});
  $("planet").clientWidth=canvas.clientWidth;
  Object.assign(label,{offsetWidth:80,style:{}});
  const t=performance.now();
  canvas.frame(t);
  canvas.onkeydown({key:"ArrowRight",preventDefault(){}});
  canvas.frame(t+50);
  assert.equal(label.hidden,false);
  assert.equal(label.textContent,$("cities").children[1].text.split(",")[0]);
  assert(Math.abs(parseFloat(label.style.left)-320)<44);
  assert(Math.abs(parseFloat(label.style.top)-303)<44);
});

test("city counts and dot sizes adapt to screen and zoom without overlapping",()=>{
  const {$}=shell("globe",undefined,{device:"desktop",reducedMotion:true,random:()=>.5});
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  let t=performance.now();
  function snapshot(width,height){
    Object.assign(canvas,{clientWidth:width,clientHeight:height});
    canvas.resize();
    canvas.frame(t+=100);
    const scale=Math.min(width,height)/640;
    const dots=ctx.markers;
    assert(dots.some(p=>!p.count && p.r*scale<6),"single worlds use small dots");
    for(const [i,p] of dots.entries()){
      if(p.count){
        assert(p.count>=2 && p.fontSize*scale>=9 && p.fontSize<1.4*p.r);
        assert(p.r*scale<25,"keep close-ups compact");
      }
      for(const q of dots.slice(i+1)){
        assert(Math.hypot(p.x-q.x,p.y-q.y)>p.r+q.r,"separate adjacent markers");
        if(p.count && p.count>q.count)assert(p.r>=q.r);
      }
    }
    const largest=dots.reduce((a,b)=>a.r>b.r?a:b);
    assert(largest.count>=12);
    return {count:largest.count,r:largest.r*scale,font:largest.fontSize*scale};
  }
  const phone=snapshot(320,505), desktop=snapshot(1440,900);
  assert.equal(phone.count,desktop.count);
  assert(phone.r<desktop.r && phone.font<desktop.font);
  canvas.onkeydown({key:"+",preventDefault(){}});
  const zoomed=snapshot(1440,900);
  assert.equal(zoomed.count,desktop.count);
  assert(zoomed.r>desktop.r && zoomed.font>desktop.font);
});

test("regional markers zoom first, then reveal the city panel and restore the camera",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  let t=performance.now();
  const step=()=>canvas.frame(t+=800);
  const tap=(clientX,clientY)=>{
    const e={clientX,clientY,button:0,pointerId:1,pointerType:"mouse",timeStamp:t};
    canvas.onpointerdown(e);
    canvas.onpointerup({...e,type:"pointerup"});
  };
  step();
  const start=ctx.radius;
  const pin=ctx.markers.find(p=>p.x<320 && p.y<320 && p.count>=12);
  assert(pin.r>14);
  canvas.onpointermove({clientX:pin.x,clientY:pin.y,pointerType:"mouse"});
  assert.equal($("pinLabel").textContent,"San Francisco + nearby");
  tap(pin.x-pin.r+.5,pin.y);
  step();
  assert(ctx.radius>start);
  assert($("cityMenu").hidden);
  tap(320,320);
  step();
  assert.equal($("cityMenu").hidden,false);
  assert.equal(ctx.center.x,$("cityMenu").offsetLeft/2);
  assert.equal(ctx.markers.length,1,"only the selected city stays visible");
  assert.equal(ctx.markers[0].count,pin.count,"the count belongs to the city, independent of neighboring dots");
  $("dismissCity").onclick();
  step();
  assert.equal(ctx.center.x,320);
  assert(ctx.markers.length>1,"other dots return with the regional view");
  tap(5,5);
  step();
  assert.equal(ctx.radius,start);
});

test("the selected pin stays halfway between the header and the top of a phone sheet",()=>{
  const {$,window}=shell("globe",undefined,true);
  Object.assign(window,{innerWidth:640,innerHeight:698});
  const canvas=$("planet").querySelector("canvas");
  canvas.resize();
  for(const [name,top] of [["San Francisco",240],["Oakland",480]]){
    $("cityMenu").offsetTop=top;
    $("cities").value=$("cities").children.find(o=>o.text.startsWith(name+",")).value;
    $("cities").onchange();
    canvas.frame(performance.now()+800);
    const ctx=canvas.getContext("2d");
    assert.equal(ctx.center.x,320);
    assert.equal(ctx.center.y,top/2);
    assert.equal(ctx.markers.length,1);
  }
});

test("the city panel follows rotation and never squeezes short portrait screens into a sidebar",()=>{
  const {$,window}=shell("globe",undefined,true);
  const canvas=$("planet").querySelector("canvas"),menu=$("cityMenu");
  for(const [width,height,layout] of [
    [320,480,"bottom"],[568,320,"side"],[390,844,"bottom"],[844,390,"side"],
    [834,1194,"bottom"],[1024,768,"side"],[1440,900,"side"]
  ]){
    window.innerHeight=height;
    canvas.clientWidth=width;
    canvas.clientHeight=height-54;
    canvas.resize();
    assert.equal(menu.dataset.layout,layout,width+"x"+height);
  }
});

test("scrolling past the visible pole at minimum zoom keeps the same hemisphere",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas"),ctx=canvas.getContext("2d");
  const t=performance.now();
  canvas.frame(t);
  const before=ctx.markers;
  assert(before.length);
  canvas.events.wheel({clientX:320,clientY:58,deltaY:120,preventDefault(){}});
  canvas.frame(t+40);
  assert.equal(ctx.markers.length,before.length);
  for(const [i,pin] of before.entries()){
    const after=ctx.markers[i];
    assert(Math.hypot(after.x-pin.x,after.y-pin.y)<.001);
  }
});

test("globe zooms both ways with trackpad scroll and two-finger pinch",()=>{
  const {$}=shell("globe");
  const canvas=$("planet").querySelector("canvas");
  let time=performance.now();
  function radius(){
    canvas.frame(time+=50);
    return canvas.getContext("2d").radius;
  }
  function scroll(deltaY){
    let prevented=false;
    canvas.events.wheel({clientX:320,clientY:320,deltaY,preventDefault(){prevented=true;}});
    assert(prevented);
    for(let i=0;i<12;i++)radius();
    return radius();
  }
  const start=radius();
  assert(scroll(-120)>start);
  assert(Math.abs(scroll(120)-start)<.001);
  const finger=(pointerId,clientX)=>({button:0,pointerType:"touch",pointerId,clientX,clientY:320});
  canvas.onpointerdown(finger(1,270));
  canvas.onpointerdown(finger(2,370));
  canvas.onpointermove(finger(2,470));
  assert(radius()>start);
  canvas.onpointermove(finger(2,350));
  assert.equal(radius(),start);
  canvas.onpointerup({...finger(1,270),type:"pointerup"});
  canvas.onpointerup({...finger(2,350),type:"pointerup"});
  assert($("cityMenu").hidden);
});

test("a city pin launches the only playable world on tap or Enter, respecting the device",()=>{
  // Use a city with one destination. Bogotá now has multiple listings.
  const game=creators.find(a=>a.name==="Doha by bike");
  assert(game);
  for(const action of ["tap","Enter","unsupported"]){
    const passes={desktop:{[game.id]:"creator"},touch:action==="unsupported"?{}:{[game.id]:"creator"}};
    const {$}=shell("globe",undefined,action!=="Enter",undefined,passes);
    const canvas=$("planet").querySelector("canvas");
    const press=key=>canvas.onkeydown({key,preventDefault(){}});
    const index=$("cities").children.findIndex(o=>o.text.startsWith("Doha,"));
    assert(index>0);
    for(let i=0;i<index;i++)press("ArrowRight");
    assert.equal($("player").dataset.world,undefined);
    if(action==="Enter")press("Enter");
    else{
      press("+");press("+");press("+");
      const time=performance.now()+800;
      canvas.frame(time);
      const e={pointerId:1,button:0,clientX:320,clientY:320,pointerType:"touch",timeStamp:time};
      canvas.onpointerdown(e);
      canvas.onpointerup({...e,type:"pointerup"});
    }
    if(action==="unsupported"){
      assert.equal($("player").dataset.world,undefined);
      assert.match($("cityRows").innerHTML,/^<a /);
    }else{
      assert.equal($("player").dataset.world,game.id);
      assert($("directory").hidden && $("cityMenu").hidden);
    }
  }
});

test("switching between X totals and 24h changes only reorders the same filtered worlds",async()=>{
  const [first,second,stale]=pins;
  const readings={
    [first]:{at:now,total:2400000,day:0},
    [second]:{at:now,total:3221,day:91},
    [stale]:{at:now-26*3600000,total:5555,day:200}
  };
  const {$}=shell(null,undefined,{device:"desktop",random:()=>.5,rankings:{
    "/data/x-views.json":readings,
    "/data/trending.json":{at:now,counts:{[first]:999}}
  }});
  $("listView").onclick();
  await tick(0);
  const listed=()=>[...$("results").innerHTML.matchAll(/data-world="([^"]+)"/g)].map(m=>m[1]);
  const total=listed();
  assert.equal(total[0],first);
  assert.match($("results").innerHTML,/>2.4M</);
  $("trending").onclick();
  assert.equal(listed()[0],first);
  assert.match($("results").innerHTML,/>999</);
  assert.match($("results").innerHTML,/999<span class="unit"> opens/);
  assert.equal($("trending")["aria-pressed"],"true");
  $("viewWindow").value="day";
  $("viewWindow").onchange();
  assert.deepEqual(listed().slice(0,2),[second,first]);
  assert.deepEqual(listed().sort(),total.sort());
  assert.match($("results").innerHTML,/>91</);
  assert.match($("results").innerHTML,/>0</);
  assert.match($("results").innerHTML,/class="metric gain"[^>]*>91</);
  assert.match($("results").innerHTML,/class="metric lifetime"[^>]*>5\.6K<span class="unit"> total/);
  assert.deepEqual(listed().slice(0,3),[second,first,stale]);
  assert.doesNotMatch($("results").innerHTML,/>999<|>200</);
  assert($("trendSummary").hidden);
  $("query").value="Bogotown";
  $("query").oninput();
  $("source").onclick();
  const filtered=listed();
  assert(filtered.length);
  assert.equal($("trendSummary").hidden,false);
  assert.match($("trendSummary").textContent,/Waiting for fresh X/);
  $("views").onclick();
  assert.deepEqual(listed().sort(),filtered.sort());
  assert($("trendSummary").hidden);
});

test("city choices respect device checks and preserve the globe for creator links",async()=>{
  for(const touch of [false,true]){
    const evidence=require("../src/device-passes.js");
    // Exercise the desktop-only route even if the live review now clears both devices.
    const passes={...evidence,touch:{...evidence.touch}};
    delete passes.touch.dcd5e1c8caad;
    const {$}=shell("globe",undefined,{device:touch?"touch":"desktop",random:()=>.5,rankings:{
      "/data/x-views.json":Object.fromEntries(["0492c39504b9","5a7bf1eb690e","fadf3be5590b","dcd5e1c8caad"].map(id=>[id,{at:now,total:100}]))
    }},undefined,passes);
    await tick(0);
    $("cities").value=$("cities").children.find(o=>o.text.startsWith("San Francisco,")).value;
    $("cities").onchange();
    const menu=$("cityRows");
    assert.match(menu.innerHTML,/<a href="https:[^>]*target="_blank" rel="noopener noreferrer" data-world="0492c39504b9"/);
    assert.match(menu.innerHTML,/<button type="button" data-world="fadf3be5590b"/);
    assert.match(menu.innerHTML,/<button type="button" data-world="5a7bf1eb690e"/);
    if(touch)assert.match(menu.innerHTML,/<a [^>]*data-world="dcd5e1c8caad"/);
    else assert.match(menu.innerHTML,/<button [^>]*data-world="dcd5e1c8caad"/);
    const click=(tagName,world)=>menu.onclick({type:"click",target:{closest:()=>({tagName,dataset:{world}})}});
    click("A","0492c39504b9");
    assert.equal($("planet").hidden,false);
    assert.equal($("continueTour").hidden,false);
    click("BUTTON","fadf3be5590b");
    assert.equal($("player").dataset.world,"fadf3be5590b");
    assert($("directory").hidden);
  }
});

test("List and Built with use the full published index on both devices",()=>{
  const files=require("../scripts/world-export.cjs").publicFiles();
  const {worlds}=vm.runInNewContext(files.get("data/catalog.js")+";catalog");
  const {credits}=vm.runInNewContext(files.get("src/tour-picks.js")+";TourPicks");
  const picks={...require("../src/tour-picks.js"),credits}, passes=require("../src/device-passes.js");
  const models=require("../src/models.js");
  const expected=models.filters.filter(f=>!["known","unknown"].includes(f.key))
    .map(f=>[f.key,worlds.filter(w=>models.matches(w,f.key)).length])
    .filter(([,n])=>n).sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,3);
  for(const device of ["desktop","touch"]){
    const {$}=shell(null,undefined,device==="touch",undefined,passes,picks);
    const ids=()=>[...$("results").innerHTML.matchAll(/data-world="([^"]+)"/g)].map(m=>m[1]).sort();
    const all=Array.from(worlds,w=>w.id).sort();
    assert.deepEqual(ids(),all);
    const local=[...$("results").innerHTML.matchAll(/<button [^>]*data-world="([^"]+)"/g)].map(m=>m[1]);
    assert(picks[device].every(id=>local.includes(id)));
    assert.deepEqual(local.sort(),Object.keys(passes[device]).filter(id=>!picks.arcade.includes(id)).sort());
    assert.equal(+$("playHereCount").textContent,local.length);
    assert.equal(+$("randomCount").textContent,picks[device].length);
    $("model").onclick();
    const [any,...named]=$("modelMenu").querySelectorAll("button");
    assert.equal(any.value,"");
    assert.equal(+any.dataset.count,worlds.length);
    assert.deepEqual(named.map(o=>[o.value,+o.dataset.count]),expected);
    for(const option of named){
      option.onclick();
      assert.deepEqual(ids(),Array.from(worlds.filter(w=>models.matches(w,option.value)),w=>w.id).sort());
      $("model").onclick();
      assert.equal(+any.dataset.count,worlds.length);
    }
    any.onclick();
    assert.deepEqual(ids(),all);
  }
});

test("duplicate titles keep both creators and prefer the device-approved match",()=>{
  const passes=require("../src/device-passes.js"),picks=require("../src/tour-picks.js");
  const {$}=shell(null,undefined,false,undefined,passes,picks);
  for(const [title,local,external] of [
    ["Georgetown Simulator","757edc90a387","ee87b199ccab"],
    ["Afterglow","af7e8862df80","9d817781284b"],
    ["Sunwake","14e9bb029f48","8d40365c8f71"]
  ]){
    $("query").value=title;
    $("query").oninput();
    const items=[...$("results").innerHTML.matchAll(/<(button|a) [^>]*data-world="([^"]+)"/g)];
    assert.deepEqual(items[0].slice(1),["button",local]);
    assert(items.some(m=>m[1]==="a" && m[2]===external));
  }
});

test("directory shows one list and combines search with model and license filters",()=>{
  const {$}=shell(null);
  assert.equal($("directory").hidden,false);
  assert.equal($("player").dataset.world,undefined);
  assert.match($("results").innerHTML,/Bogotown/);
  assert.match($("results").innerHTML,/Swingverse/);
  $("query").value="bogotwn";
  $("query").oninput();
  assert.match($("results").innerHTML,/Bogotown/);
  $("source").onclick();
  assert.match($("results").innerHTML,/Bogotown/);
  assert.match($("results").innerHTML,/Claude Opus 5.6/);
  assert.match($("results").innerHTML,/<span class="where">Bogotá<\/span><span class="sep">·<\/span>Julián Núñez/);
  $("model").onclick();
  assert.equal($("modelMenu").hidden,false);
  const choices=$("modelMenu").querySelectorAll("button");
  assert.equal(choices[0].value,"");
  assert.equal(choices[0].dataset.count,"1");
  assert(!choices.some(item=>item.value==="gemini"));
  assert.match($("results").innerHTML,/Bogotown/);
  choices[0].onclick();
  assert.equal($("modelLabel").textContent,"Built with");
  assert.match($("results").innerHTML,/Bogotown/);
  $("trending").onclick();
  assert.match($("results").innerHTML,/Bogotown/);
  $("views").onclick();
  assert.match($("results").innerHTML,/Bogotown/);
});

test("views arriving mid-scroll wait for the top, rank ties equally and leave missing counts unranked",async()=>{
  const readings=Object.fromEntries(pins.slice(0,3).map((id,i)=>
    [id,{at:now,total:i===2?0:80,day:i===2?null:0}]));
  const {$}=shell(null,undefined,{device:"desktop",random:()=>0,readings});
  const initial=$("results").innerHTML;
  $("scroll").scrollTop=100;
  await tick(0);
  assert.equal($("results").innerHTML,initial);
  $("scroll").scrollTop=0;
  $("scroll").events.scroll();
  const html=$("results").innerHTML;
  const ranks=[...html.matchAll(/class="rank">([^<]*)</g)].map(m=>m[1]);
  assert.deepEqual(ranks.slice(0,4),["1","1","3",""]);
  assert.match(html,/class="metric"[^>]*>0</);
  assert.match(html,/aria-label="No X measurement available">—</);
  $("viewWindow").value="day";
  $("viewWindow").onchange();
  $("model").onclick();
  const options=$("modelMenu").querySelectorAll("button");
  assert.equal(Number(options[0].dataset.count),ranks.length);
  assert.equal(($("results").innerHTML.match(/class="metric"[^>]*>0</g)||[]).length,2);
  assert.match($("status").textContent,/New X views/);
});

test("Tab from an empty home search opens exactly one world without intercepting modified keys",()=>{
  const {$,key}=shell(null,undefined,false,0);
  const query=$("query");
  const tab=extra=>{
    let handled=false;
    query.onkeydown({key:"Tab",target:query,preventDefault(){handled=true;},...extra});
    return handled;
  };
  for(const modifier of ["ctrlKey","metaKey","shiftKey","altKey","isComposing"]){
    assert.equal(tab({[modifier]:true}),false);
    assert.equal($("player").dataset.world,undefined);
  }
  assert(tab());
  assert.equal($("player").dataset.world,ids[0]);
  assert(key());
  assert.equal($("player").dataset.world,ids[1]);
});

test("Globe and List count the full public index while Random follows the device pool",()=>{
  const picks=require("../src/tour-picks.js"), passes=require("../src/device-passes.js");
  const {worlds}=require("../scripts/world-export.cjs").publicCatalog();
  extend(worlds,now);
  const total=new Set(worlds.filter(w=>!picks.arcade.includes(w.id)).map(w=>w.id)).size;
  for(const device of ["desktop","touch"]){
    const {$}=shell("globe",undefined,device==="touch",0,passes,picks);
    for(const view of ["atlas","listView","atlas"]){
      $(view).onclick();
      assert.equal($("worldTotal").textContent,total.toLocaleString("en-US"));
      assert(!$("randomOriginal").hidden);
      assert.equal(+$("randomCount").textContent,picks[device].length);
    }
    $("randomOriginal").onclick();
    assert(picks[device].includes($("player").dataset.world));
    assert($("directory").hidden);
  }
});

test("the directory button starts an in-page world and shares its lap with Tab and reloads",()=>{
  assert.match(source("index.html"),/<button\b[^>]*\bid="randomOriginal"/);
  const picks=require("../src/tour-picks.js"), passes=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const pool=picks[device], values=new Map();
    const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
    const open=()=>shell(null,storage,device==="touch",undefined,passes,picks);
    let tour=open(), prior;
    for(let lap=0;lap<2;lap++){
      const seen=new Set();
      for(let i=0;i<pool.length;i++){
        if(i%7===0)tour=open();
        const {$}=tour;
        if(i%7===0 || i%2===0){
          if($("directory").hidden){
            $("leave").onclick();
            $("listView").onclick();
          }
          assert.equal(+$("randomCount").textContent,pool.length);
          assert(!$("randomOriginal").hidden);
          $("randomOriginal").onclick();
        } else {
          assert(tour.key());
        }
        assert($("directory").hidden);
        const id=$("player").dataset.world;
        assert.notEqual(id,prior);
        assert(pool.includes(id) && !seen.has(id),device+" unexpected draw "+id);
        seen.add(id);
        prior=id;
      }
      assert.deepEqual(seen,new Set(pool));
    }
  }
});

test("rapid switching survives reordered downloads, stale frames, low memory and slow connections",async()=>{
  const profiles=await require("./matrix-replay.cjs")({shell,pins,ids,touchPool},Number(process.env.MATRIX_REPLAYS||Math.max(1000,8*ids.length)));
  console.log("MATRIX_SIMULATION",JSON.stringify(profiles));
});

for (const first of [pins[0],creators[0].id]) {
  test("selecting the active tile preserves the session in "+first,async()=>{
    const {$,mounted}=shell(first);
    await mounted();
    const screen=$(pins.includes(first)?"screen":"hostedScreen");
    const frame=screen.children[0];
    const target={dataset:{world:first},closest(selector){return selector.startsWith("a")?null:this;}};
    $("directory").hidden=false;
    $("scroll").scrollTop=238;
    $("query").value="active search";
    $("results").onclick({target});
    assert($("directory").hidden);
    assert.equal($("query").value,"active search");
    assert.equal($("scroll").scrollTop,238);
    assert.equal(screen.children[0],frame,"game frame was replaced");
  });
}

const catalog=require("../scripts/live-worlds.cjs").inputs().worlds;
const touchPool=pins.concat(creators.filter(a=>a.mirrorOnly?a.touchControls:(a.supplement||catalog.find(w=>w.id===a.id)).phone==="touch").map(a=>a.id));

test("touch opens and shuffles only marked worlds but preserves explicit starts and Back",async()=>{
  const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const eligibleOpeners=touchPool;
  const opened=eligibleOpeners.map(()=>shell(undefined,store,true).$("player").dataset.world);
  assert.deepEqual(new Set(opened),new Set(eligibleOpeners));
  const excluded=creators.find(a=>!touchPool.includes(a.id)).id;
  const {$,mounted}=shell(excluded,store,true);
  const current=()=>$("player").dataset.world;
  assert.equal(current(),excluded);
  await mounted();
  $("liveNext").onclick();
  assert(touchPool.includes(current()));
  await mounted();
  $("livePrev").onclick();
  assert.equal(current(),excluded);
  const tour=shell(undefined,undefined,true);
  for(let lap=0;lap<2;lap++){
    const drawn=[];
    for(let i=0;i<touchPool.length;i++){
      drawn.push(tour.$("player").dataset.world);
      await tour.mounted();
      tour.$("liveNext").onclick();
    }
    assert.deepEqual(new Set(drawn),new Set(touchPool));
  }
});

test("switching input updates the directory, count, and pending random destination",()=>{
  const picks={desktop:pins.slice(0,3),touch:pins.slice(3)};
  const {$,primary}=shell(null,undefined,false,0,undefined,picks);
  assert.equal(+$("randomCount").textContent,picks.desktop.length);
  primary.matches=true;
  primary.changed();
  assert.equal(+$("randomCount").textContent,picks.touch.length);
  $("randomOriginal").onclick();
  assert(picks.touch.includes($("player").dataset.world));
});

test("the released player gives every verified opener the same interval",()=>{
  const picks=require("../src/tour-picks.js"), passes=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const pool=ids.filter(id=>picks[device].includes(id));
    for(const [i,id] of pool.entries()){
      const sample=(i+0.5)/pool.length;
      const {$}=shell(undefined,undefined,device==="touch",sample,passes,picks);
      assert.equal($("player").dataset.world,id,device+" opener "+i);
    }
  }
});

test("homepage choices remain in the curated pool over multiple reloads",()=>{
  for(const [device,eligible] of [["desktop",ids],["touch",touchPool]]){
    const first=starters[device];
    assert(first.length>5);
    assert.equal(new Set(first).size,first.length);
    for (const id of first) assert(eligible.includes(id),device+" opening "+id);
    const values=new Map(),store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
    const visit=()=>shell(undefined,store,device==="touch",undefined,require("../src/device-passes.js"),
      require("../src/tour-picks.js")).$("player").dataset.world;
    let previous;
    for(let round=0;round<3;round++){
      const visits=first.map(visit);
      assert.notEqual(visits[0],previous);
      assert.deepEqual(new Set(visits),new Set(first));
      previous=visits.at(-1);
    }
  }
});

test("missing featured starters never fall through to a generic game",()=>{
  const creator=creators.find(a=>!starters.desktop.includes(a.id)).id;
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin",[creator]:"creator"};
  const picks=require("../src/tour-picks.js");
  const {$}=shell(undefined,undefined,false,0.999999,{desktop,touch:{}},picks);
  const eligible=Object.keys(desktop).filter(id=>picks.desktop.includes(id));
  if(!eligible.length)assert(!$("player").dataset.world);
  else assert(eligible.includes($("player").dataset.world));
});

test("missing evidence fails closed and explicit links cannot widen the draw",async()=>{
  const evidence={desktop:{[pins[0]]:"pin",[pins[1]]:"pin"},touch:{}};
  const empty=shell(undefined,undefined,true,0,evidence);
  assert(!empty.$("player").dataset.world);
  assert.equal(empty.$("directory").hidden,false);
  const explicit=shell(creators[0].id,undefined,false,0,evidence);
  for(let i=0;i<5;i++){
    await explicit.mounted();
    explicit.$("liveNext").onclick();
    assert(Object.hasOwn(evidence.desktop,explicit.$("player").dataset.world));
  }
});

test("a primary pointer change discards a reserved stop and rechecks each jump",async()=>{
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin"};
  const touch={[pins[2]]:"pin",[pins[3]]:"pin"};
  const {$,mounted,primary}=shell(undefined,undefined,false,0,{desktop,touch});
  const current=()=>$("player").dataset.world;
  assert(Object.hasOwn(desktop,current()));
  for(const next of [true,false,true]){
    await mounted();
    primary.matches=next;
    primary.changed();
    $("liveNext").onclick();
    assert(Object.hasOwn(next?touch:desktop,current()));
  }
});

test("a tour press warms only the selected creator until its frame settles",async()=>{
  const [a,b]=creators.filter(w=>!w.mirrorOnly);
  const pool=[a.id,b.id],approved={[a.id]:"creator",[b.id]:"creator"};
  for(const touch of [false,true]){
    const visits=new Map();
    const storage={getItem:k=>visits.get(k),setItem:(k,v)=>visits.set(k,v)};
    const {$,document,window,mounted,fire}=shell("globe",storage,touch,0,
      {desktop:approved,touch:approved},{desktop:pool,touch:pool});
    const origins=()=>document.head.children.filter(el=>el.rel==="preconnect").map(el=>el.href);
    const button=$("tourView");
    const before=new Map(visits);
    const press=()=>button.events.pointerdown({button:0,pointerType:touch?"touch":"mouse"});
    assert.deepEqual(origins(),[]);
    window.navigator.webdriver=false;
    window.navigator.connection={saveData:true};
    press();
    assert.deepEqual(origins(),[]);
    window.navigator.connection.saveData=false;
    press();
    assert.deepEqual(origins(),[new URL(a.hostedUrl).origin]);
    assert.deepEqual(visits,before);
    assert.equal($("hostedScreen").children.length,0);
    button.events.pointercancel();
    assert.deepEqual(origins(),[]);
    press();
    button.onclick();
    assert.equal($("player").dataset.world,a.id);
    assert.deepEqual(origins(),[new URL(a.hostedUrl).origin]);
    await mounted();
    fire(32);
    assert.deepEqual(origins(),[new URL(b.hostedUrl).origin]);
  }
});

test("a late creator stays in the automatic trip after loading or Retry",async()=>{
  const id=creators.find(a=>!a.mirrorOnly).id;
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin",[id]:"creator"};
  for(const retry of [false,true]){
    const {$,mounted,fire,window}=shell(id,undefined,false,0,{desktop,touch:{}});
    const events=[];
    window.TourStats={creatorStatus:(world,status)=>events.push([world,status])};
    fire(1900);
    fire(10100);
    assert.deepEqual(events,[[id,"slow"],[id,"timeout"]]);
    if(retry)$("hostedRetry").onclick();
    await mounted();
    const stops=[];
    for(let i=0;i<6;i++){
      $("liveNext").onclick();
      stops.push($("player").dataset.world);
      await mounted();
    }
    assert(stops.includes(id),retry?"retry lost creator":"late load lost creator");
  }
});

test("an explicit retry clears a session failure only when the replacement frame loads",async()=>{
  const id=creators.find(a=>!a.mirrorOnly).id;
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin",[id]:"creator"};
  for(const finish of [false,true]){
    const {$,mounted}=shell(id,undefined,false,0,{desktop,touch:{}});
    $("hostedScreen").children[0].events.error();
    $("hostedRetry").onclick();
    const replacement=$("hostedScreen").children[0];
    if(finish)await mounted();
    const stops=[];
    for(let i=0;i<6;i++){
      $("liveNext").onclick();
      if(!finish && i===0)replacement.events.load();
      stops.push($("player").dataset.world);
      await mounted();
    }
    assert.equal(stops.includes(id),finish);
  }
});

test("a failed creator drops out of the remaining automatic trip", async()=>{
  const id=creators[0].id;
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin",[id]:"creator"};
  const {$,mounted,window}=shell(id,undefined,false,0,{desktop,touch:{}});
  const events=[];
  window.TourStats={creatorStatus:(world,status)=>events.push([world,status])};
  $("hostedScreen").children[0].events.error();
  assert.deepEqual(events,[[id,"error"]]);
  for(let i=0;i<6;i++){
    $("liveNext").onclick();
    assert.notEqual($("player").dataset.world,id);
    await mounted();
  }
});

test("retired links cannot open and direct-only worlds remain reachable with Back",async()=>{
  const picks=require("../src/tour-picks.js"),evidence=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const pool=picks[device];
    const extra=ids.find(id=>!picks.arcade.includes(id)&&!pool.includes(id));
    const retired=shell(picks.arcade[0],undefined,device==="touch",undefined,evidence,picks);
    assert(!picks.arcade.includes(retired.$("player").dataset.world));
    for(const manual of [extra]){
      assert(manual);
      const {$,mounted}=shell(manual,undefined,device==="touch",undefined,evidence,picks);
      const current=()=>$("player").dataset.world;
      assert.equal(current(),manual);
      await mounted();
      $("liveNext").onclick();
      assert(pool.includes(current()));
      await mounted();
      $("livePrev").onclick();
      assert.equal(current(),manual);
      const fresh=shell(manual,undefined,device==="touch",undefined,evidence,picks);
      for(let lap=0;lap<2;lap++){
        const seen=new Set();
        for(const _ of pool){
          await fresh.mounted();
          fresh.$("liveNext").onclick();
          const id=fresh.$("player").dataset.world;
          assert(pool.includes(id),"Unexpected "+device+" draw "+id);
          seen.add(id);
        }
        assert.deepEqual(seen,new Set(pool));
      }
    }
  }
});

test("Next visits the complete reviewed shuffle once per lap on each device",async()=>{
  const picks=require("../src/tour-picks.js");
  const passes=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const allowed=new Set(picks[device].filter(id=>ids.includes(id) && passes[device][id]));
    assert(allowed.size>1);
    const tour=shell(undefined,undefined,device==="touch",undefined,passes,picks);
    let previous;
    for(let lap=0;lap<2;lap++){
      const visited=new Set();
      for(let i=0;i<allowed.size;i++){
        const id=tour.$("player").dataset.world;
        assert.notEqual(id,previous,device+" repeated consecutive destination");
        assert(!visited.has(id),device+" repeated "+id+" before completing the lap");
        visited.add(id);
        previous=id;
        await tour.mounted();
        tour.$("liveNext").onclick();
      }
      assert.deepEqual(visited,allowed);
    }
  }
});

test("weekly results restore expired creator routes before a shared link or first draw",async()=>{
  const picks=require("../src/tour-picks.js"), evidence=require("../src/device-passes.js");
  const {hash}=require("../scripts/renew.cjs");
  const later=now+40*86400000;
  for(const touch of [false,true]){
    const device=touch?"touch":"desktop";
    const app=creators.find(a=>a.supplement && picks[device].includes(a.id));
    const state={now:later,data:{version:1,worlds:{[app.id]:{hash:hash(app),[device]:later-86400000}}}};
    for(const opener of [app.id,undefined]){
      const test=shell(opener,undefined,touch,.99999,evidence,picks,state);
      assert(!test.$("player").dataset.world,"do not consume a pin before fresh dates arrive");
      for(let i=0;i<50&&!test.$("player").dataset.world;i++)await tick(5);
      assert.equal(test.$("player").dataset.world,app.id);
      assert.equal(+test.$("playHereCount").textContent,1+pins.filter(id=>picks[device].includes(id)).length);
    }
  }
});


test("a clean creator URL opens the same world as the old hash and keeps Back and Next in-page",async()=>{
  const picks=vm.runInNewContext(require("../scripts/world-export.cjs").publicFiles().get("src/tour-picks.js")+";TourPicks");
  const evidence=require("../src/device-passes.js");
  const id="91d6ec148314", slug="strada";
  for(const phone of [false,true]){
    const fixture=shell({id,slug,path:slug+"/?ref=external"},undefined,phone,0,evidence,picks);
    assert.equal(fixture.$("player").dataset.world,id);
    assert.equal(fixture.location.href,"https://test.example/strada");
    assert.equal(fixture.$("directory").hidden,true);
    await fixture.mounted();
    fixture.$("liveNext").onclick();
    const next=fixture.$("player").dataset.world;
    assert.notEqual(next,id);
    assert.equal(fixture.location.pathname,"/"+(picks.links[next]||require("../play/travel.js").slugs[next]));
    assert.equal(fixture.location.hash,"");
    fixture.$("livePrev").onclick();
    assert.equal(fixture.$("player").dataset.world,id);
    assert.equal(fixture.location.pathname,"/strada");
  }
});

test("both MIT simulators launch by their own URLs on both devices outside Shuffle",()=>{
  const picks=require("../src/tour-picks.js"), evidence=require("../src/device-passes.js");
  for(const [id,slug] of [
    ["86f7bc25fd5c","mit-simulator-rivka-lipkovitz"],
    ["d5c6380281f6","mit-simulator-ayden-soderblom"],
  ]){
    for(const touch of [false,true]){
      const {$,location}=shell({id,slug,path:slug+"/"},undefined,touch,0,evidence,picks);
      assert.equal(location.pathname,"/"+slug);
      assert.equal($("player").dataset.world,id);
      assert(!picks[touch?"touch":"desktop"].includes(id));
    }
  }
});

test("original-only URLs show a single listing without launching a different world",()=>{
  const picks=require("../src/tour-picks.js"), evidence=require("../src/device-passes.js");
  for(const [id,slug] of [["a3e543f8f832","manhattan"],["ee87b199ccab","georgetown-simulator-antnoniooo"]]){
    const {$,location}=shell({id,slug,path:slug+"/"},undefined,false,0,evidence,picks);
    assert.equal(location.pathname,"/"+slug);
    assert.equal($("player").dataset.world,undefined);
    assert.equal($("directory").hidden,false);
    assert.equal($("planet").hidden,true);
    assert.equal($("continueTour").hidden,false);
    assert.equal($("results").innerHTML.match(/data-world=/g).length,1);
    assert($("results").innerHTML.includes('data-world="'+id+'"'));
    assert($("results").innerHTML.includes('rel="noopener noreferrer"'));
    $("query").value="Madrid";
    $("query").oninput();
    assert.equal(location.pathname,"/");
  }
});

test("a listing is ready before an unrelated expired creator review returns",()=>{
  const id="a3e543f8f832", slug="manhattan";
  const picks=require("../src/tour-picks.js"), evidence=require("../src/device-passes.js");
  const expired={now:now+40*86400000,data:{version:1,worlds:{}}};
  const {$,location}=shell({id,slug,path:slug},undefined,false,0,evidence,picks,expired);
  assert.equal(location.pathname,"/manhattan");
  assert.equal($("directory").hidden,false);
  assert($("results").innerHTML.includes('data-world="'+id+'"'));
  assert.equal($("player").dataset.world,undefined);
});
