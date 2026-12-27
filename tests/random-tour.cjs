"use strict";

// Run the shipped router and player shell together, offline. The DOM below
// deliberately cannot execute frame scripts or contact creator sites.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {readFileSync} = require("node:fs");
const {setTimeout:tick} = require("node:timers/promises");
const {deck,link,address} = require("../play/travel.js");
const {approvals,validity} = require("../src/hosted.js");
const {lineup} = require("../src/player.js");
const now = Math.max(...approvals.map(a=>validity(a).checked));
const pins = lineup.filter(g=>!g.disabled).map(g=>g.id);
const creators = approvals.filter(a=>validity(a).expires>now);
const ids = [...pins,...creators.map(a=>a.id)];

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
  for(const id of path.slice(-100).reverse()){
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
function shell(opener,storage,profile){
  const location=new URL("https://test.example/"+(opener?"#world="+opener:""));
  function node(){
    return {
      value:"",removeAttribute(k){delete this[k];},firstElementChild:{},lastElementChild:{},dataset:{},children:[],events:{},classList:{toggle(){},add(){},remove(){}},
      setAttribute(k,v){this[k]=v;},getAttribute(k){return this[k];},
      addEventListener(k,fn){this.events[k]=fn;},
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
  const document={...node(),getElementById:$,body:node(),head:node(),
    createElement(){return {...node(),contentWindow:{},contentDocument:{body:node(),createElement:node}};},
    querySelectorAll:sel=>sel==="[data-scope]"?[{...node(),dataset:{scope:"live"}}]:[],querySelector:()=>node()};
  document.activeElement=document.body;
  const window={...node(),navigator:{webdriver:true},matchMedia:()=>({matches:false})};
  const requests=[];
  if(profile){
    Object.assign(window.navigator,{hardwareConcurrency:profile.memory,deviceMemory:profile.memory,
      connection:{saveData:!!profile.saveData,effectiveType:profile.network}});
    window.matchMedia=query=>({matches:query.includes(profile.device==="touch"?"pointer: coarse":"pointer: fine")});
  }
  window.localStorage=storage;
  const history={replaceState(_state,_title,value){location.href=value;}};
  const html="<html><head></head><body>Test world</body></html>";
  const data=new TextEncoder().encode(html).buffer;
  const context=vm.createContext({Image:class {decode(){return new Promise(()=>{});}},document,window,history,location,URL,URLSearchParams,performance,
    matchMedia:window.matchMedia,crypto,Blob,AbortController,TextDecoder,btoa,unescape,
    Date:class extends Date {static now(){return now;}},
    ...(profile ? {Math:Object.assign(Object.create(Math),{random:profile.random})} : {}),
    fetch:async(_url,{signal})=>{
      if(profile)await new Promise(finish=>requests.push({finish,signal}));
      return {ok:true,arrayBuffer:async()=>data};
    },
    setTimeout:()=>0,clearTimeout(){},setInterval(){},
  });
  for(const file of ["src/player.js","play/travel.js","data/catalog.js","src/search.js","play/art.js","src/hosted-list.js","src/hosted.js"]){
    vm.runInContext(source(file),context,{filename:file});
  }
  vm.runInContext('for(const pin of LiveTour.lineup)pin.files=[["test","a4355fd2b36c97da9b4647bb0046744bb92f2520"],["fixture","a4355fd2b36c97da9b4647bb0046744bb92f2520"]]',context);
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
  return {$,key,mounted,location,requests};
}

for(const [mode,first] of [["keyboard",pins[0]],["touch",creators[0].id],["frame",pins[1]]]){
  test(mode+" traverses two complete laps and retraces the last 30 stops",async()=>{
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

test("fresh home visits exhaust the approved opener pool and keep explicit links intact",()=>{
  const values=new Map(), store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const harbin=lineup.find(g=>g.credit==="harbin").id;
  const openers=ids.filter(id=>id!==harbin);
  const opens=openers.map(()=>shell(undefined,store).$("player").dataset.world);
  assert.deepEqual(new Set(opens),new Set(openers));
  assert.equal(shell(harbin,store).$("player").dataset.world,harbin);
  assert.notEqual(shell(undefined,store).$("player").dataset.world,opens.at(-1));
  assert.equal(shell(opens[1],store).$("player").dataset.world,opens[1]);
});

test("outbound picks cycle across the catalog only on demand",()=>{
  const {$}=shell(creators[0].id);
  const link=$("randomOriginal"), seen=new Set(), count=+$("randomCount").textContent;
  assert(count>50);
  assert(link.hidden);
  for(let i=0;i<count;i++){
    $("leave").onclick();
    assert.match(link.href,/^https:\/\//);
    assert(!seen.has(link.href));
    seen.add(link.href);
    link.events.click({type:"click"});
    $("close").onclick();
  }
  assert.equal($("player").dataset.world,creators[0].id);
});


test("rapid switching survives reordered downloads, stale frames, low memory and slow connections",async()=>{
  const profiles=await require("./matrix-replay.cjs")({shell,pins,ids},Number(process.env.MATRIX_REPLAYS||1000));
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
