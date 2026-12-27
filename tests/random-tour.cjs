"use strict";

// Run the shipped router and player shell together, offline. The DOM below
// deliberately cannot execute frame scripts or contact creator sites.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const {readFileSync} = require("node:fs");
const {setTimeout:tick} = require("node:timers/promises");
const {deck,link,address,mixer,starters,highlights} = require("../play/travel.js");
const {approvals,validity,extend,unavailable} = require("../src/hosted.js");
const {lineup} = require("../src/player.js");
const now = Math.max(...approvals.map(a=>validity(a).checked));
const pins = lineup.filter(g=>!g.disabled).map(g=>g.id);
const creators = approvals.filter(a=>validity(a).expires>now && !unavailable(a.hostedUrl,now));
const ids = [...pins,...creators.map(a=>a.id)];

// The clock in shell() uses the newest review. Live eligibility still expires
// independently, even if no further release has been made.
test("at least 100 distinct playable destinations at review time",()=>{
  const launches=new Set(creators.map(a=>new URL(a.hostedUrl).href));
  assert.equal(launches.size,creators.length,"duplicate creator destination");
  assert.equal(new Set(ids).size,ids.length,"duplicate shuffle identity");
  assert(ids.length >= 100,"the release must include at least 100 in-page destinations");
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

test("first five come from a varied, device-reviewed pool, even with a repeated first stop",()=>{
  const approvals=require("../src/device-passes.js");
  const worlds=require("../scripts/live-worlds.cjs").inputs().worlds.slice();
  extend(worlds,now);
  const byId=new Map(worlds.map(w=>[w.id,w]));
  assert.equal(new Set(highlights).size,highlights.length);
  for(const id of highlights){
    assert(ids.includes(id) && byId.has(id),"stale highlight "+id);
    assert(approvals.desktop[id] || approvals.touch[id],"unreviewed highlight "+id);
    assert.notEqual(id,"d732d04c8f02");
  }
  for(const device of ["desktop","touch"]){
    const roster=ids.filter(id=>Object.hasOwn(approvals[device],id) && starters[device].includes(id));
    const eligible=highlights.filter(id=>roster.includes(id));
    assert(eligible.length>=10);
    const mix=mixer(byId,{pins,startersForDevice:()=>starters[device]});
    let seed=915781;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
    const used=new Set(),sets=new Map(),routes=new Map();
    for(let i=0;i<3600;i++){
      const trip=deck(()=>roster,random,undefined,mix.next);
      const first=mix.opener(roster,random());
      assert(starters[device].includes(first));
      trip.arrive(first,"start");
      const stops=[first];
      while(stops.length<5){
        const id=trip.peek();
        assert.equal(trip.peek(),id);
        trip.arrive(id,"next");
        stops.push(id);
      }
      assert.equal(new Set(stops).size,5);
      for(const id of stops){
        assert(eligible.includes(id),device+" ineligible opening "+id);
        used.add(id);
      }
      const rows=stops.map(id=>byId.get(id));
      assert(stops.slice(0,3).some(id=>["5c0c18eb5431","fadf3be5590b","91d6ec148314","a7597db7f759",
        "9da46753e5fd","a16ee7a62ec1","6c67e2ca5074","d968ef881ffb","3541ecddd2fd","ea7dbffeecda"].includes(id)),
        "no explorable destination in three stops");
      for(const field of [w=>w.modes[0],w=>w.place,w=>w.maker])
        assert.equal(new Set(rows.map(field)).size,5,device+" repeated activity, place or creator");
      if(!sets.has(first))sets.set(first,new Set());
      sets.get(first).add(stops.slice(1).sort().join(","));
      if(!routes.has(first))routes.set(first,new Set());
      routes.get(first).add(stops.join(","));
    }
    const combinations=new Set([...sets].flatMap(([id,options])=>
      [...options].map(rest=>[id,...rest.split(",")].sort().join(",")))).size;
    console.log(device,"distinct first-five sets",combinations);
    assert(combinations>=150,"first five feel repetitive");
    assert.deepEqual(used,new Set(eligible));
    assert.equal(sets.size,starters[device].length);
    // Test both membership and ordering. Same-creator and same-activity
    // exclusions limit how many unordered groups a smaller pool supports.
    for(const [id,options] of sets){
      assert(options.size>=20,"too few distinct sets for "+id);
      assert(routes.get(id).size>=100,"too few different routes for "+id);
    }
  }
});

test("seeded full tours vary activity and geography without saving repeated activities for the end",()=>{
  const worlds=JSON.parse(source("data/catalog.js").split("const catalog = ")[1].trim().replace(/;$/,"")).worlds;
  extend(worlds,now);
  const byId=new Map(worlds.map(w=>[w.id,w]));
  function simulate(roster, mode){
    let seed=3968719;
    const draw=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
    const mix=mode==="uniform" ? null : mixer(byId,{pins,canPrime:()=>mode==="desktop"});
    const stats={same:0,firstSame:0,lastSame:0,country:0,preparable:0};
    for(let lap=0;lap<128;lap++){
      const trip=deck(()=>roster,draw,()=>ids,mix?.next);
      const path=new Set();
      let prior;
      for(let i=0; i<roster.length; i++){
        const id=i ? trip.peek() : mix ? mix.opener(roster,draw()) : roster[Math.floor(draw()*roster.length)];
        const w=byId.get(id);
        path.add(id);
        trip.arrive(id,i?"next":"start");
        if(prior && prior.modes[0]===w.modes[0]){
          stats.same++;
          if(i<5)stats.firstSame++;
          if(i>=roster.length-5)stats.lastSame++;
        }
        if(w.country && w.country===prior?.country)stats.country++;
        if(i && i<5 && pins.includes(id))stats.preparable++;
        prior=w;
      }
      assert.deepEqual(path,new Set(roster));
    }
    return stats;
  }
  for(const [roster,mode] of [[ids,"desktop"],[touchPool,"touch"]]){
    const base=simulate(roster,"uniform"), result=simulate(roster,mode);
    assert(result.same<base.same/2);
    assert(result.firstSame<base.firstSame);
    assert(result.lastSame<base.lastSame);
    assert(result.country<base.country);
    if(mode==="desktop")assert(result.preparable>base.preparable);
  }
});

function shell(opener,storage,coarse=false,sample,evidence,picks={desktop:ids,touch:touchPool}){
  const profile=typeof coarse==="object"?coarse:null;
  const location=new URL("https://test.example/"+(opener?"#world="+opener:opener===null?"":"#play"));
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
  const models=[...source("index.html").matchAll(/<button role="menuitemradio"[^>]*value="(\w*)">([^<]+)/g)]
    .map(([,value,textContent])=>({...node(),value,textContent}));
  $("modelMenu").querySelectorAll=()=>models;
  const document={...node(),getElementById:$,body:node(),head:node(),
    createElement(){return {...node(),contentWindow:{},contentDocument:{body:node(),createElement:node}};},
    querySelectorAll:sel=>sel==="[data-scope]"?[{...node(),dataset:{scope:"live"}}]:[],querySelector:()=>node()};
  document.activeElement=document.body;
  const window={...node(),navigator:{webdriver:true},matchMedia:q=>({matches:coarse && q==="(pointer: coarse)"})};
  const requests=[];
  if(profile){
    Object.assign(window.navigator,{hardwareConcurrency:profile.memory,deviceMemory:profile.memory,
      connection:{saveData:!!profile.saveData,effectiveType:profile.network}});
    window.matchMedia=query=>({matches:query.includes(profile.device==="touch"?"pointer: coarse":"pointer: fine")});
  }
  const primary=window.matchMedia("(pointer: coarse)");
  const media=window.matchMedia;
  primary.addEventListener=(event,callback)=>{if(event==="change")primary.changed=callback;};
  window.matchMedia=q=>q==="(pointer: coarse)"?primary:media(q);
  window.localStorage=storage;
  const history={replaceState(_state,_title,value){location.href=new URL(value,location).href;}};
  const html="<html><head></head><body>Test world</body></html>";
  const data=new TextEncoder().encode(html).buffer;
  const fixture=(list)=>Object.fromEntries(list.map(id=>[id,pins.includes(id)?"pin":"creator"]));
  // Full-roster stress tests deliberately visit every frame. Separate release
  // tests below exercise the shipped scorecard and device lists together.
  const context=vm.createContext({WorldGlobe:{create:()=>({update(){},close(){}})},TourPicks:picks,DevicePasses:evidence??{desktop:fixture(ids),touch:fixture(touchPool)},Image:class {decode(){return new Promise(()=>{});}},document,window,history,location,URL,URLSearchParams,performance,
    matchMedia:window.matchMedia,crypto,Blob,AbortController,TextDecoder,btoa,unescape,
    Date:class extends Date {static now(){return now;}},
    ...(profile ? {Math:Object.assign(Object.create(Math),{random:profile.random})} : {}),
    fetch:async(_url,{signal})=>{
      if(profile)await new Promise(finish=>requests.push({finish,signal}));
      return {ok:true,arrayBuffer:async()=>data};
    },
    setTimeout:()=>0,clearTimeout(){},setInterval(){},
  });
  if(sample!==undefined)context.Math=Object.assign(Object.create(Math),{random:()=>sample});
  for(const file of ["src/models.js","src/ranking.js","src/player.js","play/travel.js","data/catalog.js","src/search.js","play/art.js","src/hosted-list.js","src/hosted.js"]){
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
  return {$,key,mounted,location,requests,primary};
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

test("pins and creator openings remain reachable on touch, with NEFU deferred at the low end of the draw",()=>{
  const {$}=shell(undefined,undefined,true,0);
  const campus="d732d04c8f02";
  const preferred=touchPool;
  const active=touchPool.filter(id=>id!==campus && preferred.includes(id));
  const first=active[0] ?? touchPool[0];
  assert.equal($("player").dataset.world,first);
  const seen=new Set();
  for(let i=0;i<5;i++){
    const id=$("player").dataset.world;
    assert(touchPool.includes(id) && !seen.has(id));
    assert.notEqual(id,campus);
    seen.add(id);
    $("liveNext").onclick();
  }
  assert.equal($("player").dataset.world,campus,"zero draw can reach NEFU after five");
  const last=shell(undefined,undefined,true,0.999999);
  assert.equal(last.$("player").dataset.world,active.at(-1) ?? touchPool.at(-1));
  assert.equal(shell(creators.at(-1).id,undefined,true,0).$("player").dataset.world,creators.at(-1).id);
});

test("fresh home visits cycle through all fixture openings and keep explicit links intact",()=>{
  const values=new Map(), store={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  const harbin=lineup.find(g=>g.credit==="harbin").id;
  const openers=ids;
  const opens=openers.map(()=>shell(undefined,store).$("player").dataset.world);
  assert.deepEqual(new Set(opens),new Set(openers));
  assert.equal(shell(harbin,store).$("player").dataset.world,harbin);
  assert.notEqual(shell(undefined,store).$("player").dataset.world,opens.at(-1));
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
    assert.equal($("hostedTitle").textContent,creators.find(c=>c.id===id).name);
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
  query("Koenji Station");
  assert.match(html,/Kōenji Station/);
  const original=writes;
  query("Koenji Station ");
  assert.equal(writes,original);
  assert.equal($("ghost").firstElementChild.textContent,"Koenji Station ");
  query("Tokyo");
  assert(writes>original);
});

test("home shows one list and combines search with model and license filters",()=>{
  const {$}=shell(null);
  assert.equal($("directory").hidden,false);
  assert.equal($("player").dataset.world,undefined);
  assert.match($("results").innerHTML,/Swingverse/);
  $("query").value="bogotwn";
  $("query").oninput();
  assert.match($("results").innerHTML,/Bogotown/);
  $("source").onclick();
  assert.match($("results").innerHTML,/Bogotown/);
  assert.doesNotMatch($("results").innerHTML,/Claude|Open source/);
  assert.match($("results").innerHTML,/Julián Núñez/);
  $("model").onclick();
  assert.equal($("modelMenu").hidden,false);
  const choices=$("modelMenu").querySelectorAll("button");
  choices.find(item=>item.value==="gemini").onclick();
  assert.equal($("modelLabel").textContent,"Gemini");
  assert.equal($("modelMenu").hidden,true);
  assert.match($("results").innerHTML,/No matching/);
  $("model").onclick();
  choices[0].onclick();
  assert.equal($("modelLabel").textContent,"All models");
  assert.match($("results").innerHTML,/Bogotown/);
  $("trending").onclick();
  assert.doesNotMatch($("results").innerHTML,/Bogotown|all-time/i);
  $("views").onclick();
  assert.match($("results").innerHTML,/Bogotown/);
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
  const profiles=await require("./matrix-replay.cjs")({shell,pins,ids,touchPool},Number(process.env.MATRIX_REPLAYS||1000));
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
const touchPool=pins.concat(creators.filter(a=>(a.supplement||catalog.find(w=>w.id===a.id)).phone==="touch").map(a=>a.id));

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
  const tour=shell(undefined,store,true);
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

test("touch random originals skip unverified and desktop entries",()=>{
  const picks=require("../src/tour-picks.js");
  const {$}=shell(pins[0],undefined,true,undefined,require("../src/device-passes.js"),picks);
  const allowed=new Set([...catalog,...creators].filter(w=>picks.touch.includes(w.id)).map(w=>new URL(w.url).href));
  const link=$("randomOriginal"), count=+$("randomCount").textContent, seen=new Set();
  assert(count>0 && count<=allowed.size);
  for(let i=0;i<count;i++){
    $("leave").onclick();
    assert(allowed.has(link.href) && !seen.has(link.href));
    seen.add(link.href);
    link.events.click({type:"click"});
    $("close").onclick();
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

test("a failed creator drops out of the remaining automatic trip", async()=>{
  const id=creators[0].id;
  const desktop={[pins[0]]:"pin",[pins[1]]:"pin",[id]:"creator"};
  const {$,mounted}=shell(id,undefined,false,0,{desktop,touch:{}});
  $("hostedScreen").children[0].events.error();
  for(let i=0;i<6;i++){
    $("liveNext").onclick();
    assert.notEqual($("player").dataset.world,id);
    await mounted();
  }
});

test("shipping tour keeps Arcade and direct-only choices out of Next and restores them on Back",async()=>{
  const picks=require("../src/tour-picks.js"),evidence=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const pool=picks[device];
    const extra=ids.find(id=>!picks.arcade.includes(id)&&!pool.includes(id));
    for(const manual of [extra,picks.arcade[0]]){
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
