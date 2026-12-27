"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {publicIP,urlFor,allowed,targets}=require("../scripts/capture.cjs");
test("only public IPv4 resolutions are pinned",()=>{
  for(const ip of ["0.0.0.0","::1","127.1.2.3","169.254.169.254","10.2.1.3","172.22.5.4","192.168.2.3",
    "192.0.2.1","198.18.0.2","203.0.113.99","224.0.0.1","100.64.1.1","255.255.255.255"])assert(!publicIP(ip),ip);
  assert(publicIP("93.184.216.34"));
});
test("only public HTTPS scene and same-origin or approved library resources are accepted",()=>{
  for(const url of ["http://example.com","https://127.0.0.1","https://[::1]","https://user@example.com",
    "https://server.lan","https://metadata.google.internal","https://game.localhost","https://example.com:9000",
    "https://api.github.com","https://sts.amazonaws.com"])assert.throws(()=>urlFor(url),url);
  const url="https://example.com/start";
  const req=(s,nav=false,method="GET",redirect=false)=>allowed({url:()=>s,method:()=>method,
    isNavigationRequest:()=>nav,resourceType:()=>"script",redirectedFrom:()=>redirect},urlFor(url));
  assert(req(url,true));assert(req("https://example.com/game.js"));assert(req("https://cdn.jsdelivr.net/code.js"));
  assert(!req(url,true,"POST"));assert(!req(url,true,"GET",true));assert(!req("https://example.com/form",true));
  assert(!req("https://cdn.jsdelivr.net/other",true));assert(!req("https://other.org/game.js"));
});
test("each reviewed probe or missing cover is scheduled only once",()=>{
  const active={id:"578a079f09ec",url:"https://example.com/"};
  const other={id:"aabbccddeeff",url:"https://second.org/"};
  const c={worlds:[other,active],featured:[]};
  assert.deepEqual(targets(c,[active,other]).map(w=>[w.id,w.missing]),[[active.id,false],[other.id,true]]);
  assert.deepEqual(targets(c,[]).map(w=>w.id),[other.id]);
  assert.throws(()=>targets(c,[{...active,id:"../file"}]));
  assert.throws(()=>targets(c,[{...active,url:other.url}]));
});

// Exercise the same functions sent to the isolated browser on synthetic pixels
// and DOM signals. These fixtures never open a catalog site or read a cookie.
test("blank, low-detail or spinner-only frames produce no cover",async()=>{
  const {thumbnail}=require("../scripts/capture.cjs");
  const {runInNewContext}=require("node:vm");
  const data=new Uint8ClampedArray(480*270*4);
  const tile={
    getContext:()=>({drawImage(){},getImageData:()=>({data})}),
    toDataURL:()=>"data:image/webp;base64,YQ==",
  };
  const encode=runInNewContext("("+thumbnail.toString()+")",{
    document:{createElement:()=>tile},Image:class {async decode(){}}
  });
  assert.equal(await encode(""),null);
  for(let i=0;i<data.length;i++)data[i]=i%255;
  assert.equal(await encode(""),"YQ==");
  data.fill(0,Math.floor(data.length/10));
  assert.equal(await encode(""),null);
});
test("a canvas with a pending menu or loader remains flagged",()=>{
  const {inspect}=require("../scripts/capture.cjs");
  const {runInNewContext}=require("node:vm");
  const body={innerText:"Press ENTER to start"};
  const inspectPage=runInNewContext("("+inspect.toString()+")",{
    window:{},navigator:{},innerWidth:864,innerHeight:486,getComputedStyle:()=>({}),
    document:{body,querySelectorAll:s=>s==="canvas"?[{
      getBoundingClientRect:()=>({width:864,height:486,top:0,left:0,right:864,bottom:486})
    }]:[]},
  });
  assert(inspectPage().canvas && inspectPage().menu);
  body.innerText="Compiling terrain";
  assert(inspectPage().loading);
  body.innerText="WebGPU required";
  assert(inspectPage().blocked);
});

test("a manual sweep caps each worker at 20 and only revisits illustrated IDs on the probe list",()=>{
  const {pageOf}=require("../scripts/capture.cjs");
  const listed = {id:"578a079f09ec",url:"https://example.com/one"};
  const skipped = {id:"5c0c18eb5431",url:"https://example.com/two"};
  const worlds = [skipped,listed,...Array.from({length:300},(_,i)=>({
    id:i.toString(16).padStart(12,"0"),url:"https://example.com/"+i
  }))];
  const all = targets({worlds,featured:[]},[listed]);
  assert.equal(all.length,301);
  assert.equal(all[0].id,listed.id);
  assert(!all.some(w=>w.id===skipped.id));
  const seen=[];
  for(const wave of [0,1]) for(let batch=0;batch<12;batch++){
    const page = pageOf(all,batch,12,wave);
    assert(page.length<=20);
    seen.push(...page.map(w=>w.id));
  }
  assert.deepEqual(seen.sort(),all.map(w=>w.id).sort());
  for(const invalid of [-1,NaN,1.5,Infinity]) assert.throws(()=>pageOf(all,0,12,invalid));
  assert.throws(()=>pageOf(all,0,13,0));
});

test("hold multilingual splash states, logins, false graphics success and launch selectors",()=>{
  const {inspect}=require("../scripts/capture.cjs");
  const {runInNewContext}=require("node:vm");
  const bounds=()=>({width:864,height:486,top:0,left:0,right:864,bottom:486});
  const body={innerText:""}, node={getBoundingClientRect:bounds, getAttribute:()=>null};
  let element="";
  const read=runInNewContext("("+inspect.toString()+")",{
    window:{},navigator:{gpu:{}},innerWidth:864,innerHeight:486,
    getComputedStyle:el=>el.style||{},
    document:{body,querySelectorAll:s=>s==="canvas"?[{getBoundingClientRect:bounds}]:s.split(",").includes(element)?[node]:[]}
  });
  const rejected={
    loading:["Planting 105,000 trees","Adding street life","52%","100 %","52,3 %","28.1 / 44.4 MB","Building the campus",
      "Laying houses, driveways & yards","Mapping the sidewalk footprints","Starting WebGPU",
      "Wird geladen","Chargement de la scène","Cargando","Carregando a cidade","正在加载","読み込み中","Загрузка"],
    menu:["Press Space", "Enter to begin", "Click to walk in", "Hit any key", "Press Enter to launch",
      "Pick a district", "Choose your character", "Level select", "New game", "Play alone", "Begin expedition",
      "Enter the 6","Quick play","Losspielen","Bắt đầu","Начать игру","スタート","开始游戏"],
    account:["Enter your name","Create account","Password","Nickname","Log in","Sign up","Mot de passe","Contraseña","登录"],
    loadError:["WebGPU did not start","Unable to start", "WebGL initialization failed", "Failed to load textures", "The graphics of this browser are switched off.",
      "Hardware acceleration", "Fehler beim Laden","Falha ao carregar","加载失败"]
  };
  for(const [state,labels] of Object.entries(rejected))for(const label of labels) {
    body.innerText=label;
    const sample=read();
    assert(sample.canvas && sample[state],state+" expected for "+label);
    if(["account","loadError"].includes(state))assert(sample.blocked);
  }
  body.innerText="Drive · 22 km/h · 4 laps";
  for(const [name,flag] of [["progress","loading"],['[role="progressbar"]',"loading"],['input[type="password"]',"account"],
    ['input[type="email"]',"account"],["form input:not([type=\"hidden\"])","blocked"],[".level-select","menu"],["dialog[open]","menu"]]){
    element=name;
    assert(read()[flag],flag+" expected for "+name);
  }
  element="button";node.innerText="Start racing";
  assert(read().menu);
  node.style={opacity:"0"};
  const play=read();
  assert(play.canvas && !play.menu && !play.loading && !play.blocked);
});
