"use strict";
const {probe,games,speedPair}=require("./targeted-controls.cjs");
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
function fixture(id,opts={}){
 const game={id,url:games[id]},events=[];
 const b={x:0,y:0,width:810,height:380,left:0,top:0,right:810,bottom:380};
 let now=0,playing=false,mode=false,rev=0,held=false,speed=0,score=0;
 const display=()=>!playing?(["437cab632505","8d4664dc526e","757edc90a387"].includes(id)?"Play":"Starting"):id==="757edc90a387"?mode?"Run":"Walk":mode?"Walk":"Bike";
 const next=n=>{
   events.push(n);if(opts.inert)return;
   if(n==="start"||n==="#start-play-btn"||n==="Enter")playing=true;
   if(n==="#btn-bomb")score++;
   if(n==="#explore-button")playing=true;
   if(n==="#map-button")rev=1;
   if(n==="#map-neyland")rev=2;
   if(n==="#end-route")rev=0;
   if(n.startsWith('#modes button'))mode=n.includes('"0"');
   if(n==="e"||n==="canvas#c"&&playing)mode=true;
   if(n==="canvas#c")playing=true;
   if(["b","v","#touch-use","toggle"].includes(n))mode=!mode;
   if(["q",'button[data-k="whistle"]'].includes(n))mode=true;
   if(["w","touchStart"].includes(n))held=true;
   if(n==="c")rev=(rev+1)%3;
   if(["Space","canvas:visible"].includes(n))score++;
 };
 const node={
   width:b.width,height:b.height,checkVisibility:()=>true,getClientRects:()=>[b],getBoundingClientRect:()=>b,closest:()=>false,
   getContext:()=>({getImageData:(x,y,w)=>{
     const data=new Uint8Array(w*4);
     const fill=y===13?(playing?w:0):mode?Math.max(0,w-speed++*5):0;
     for(let i=0;i<fill;i++) {
       data.set(y===13?[224,40,60,255]:[255,42,60,255],i*4);
     }
     return {data};
   }}),
   contains:o=>o===node,get innerText(){return String(held&&!opts.camera?++speed:0)}
 };
 const doc={
   hasFocus:()=>true,hidden:false,activeElement:node,elementFromPoint:()=>node,
   body:{classList:{contains:()=>rev===1},get innerText(){return opts.form?"Sign in to play":display();}},
   querySelector:selector=>selector.startsWith("#score")?{...node,innerText:String(score>1?100:0)}:null,
   querySelectorAll:selector=>selector.startsWith("input")||selector==="canvas"&&opts.noScene?[]:[node],
 };
 function evaluate(fn,...args){return vm.runInNewContext("("+fn+")(...args)",{document:doc,innerWidth:b.width,innerHeight:b.height,args})}
 function locator(selector,re){
   const visible=()=>{
     if(selector==="#explore-button")return !playing;
     if(selector==="#active-route")return rev===2;
     if(selector==="#map-dialog"||selector==="#map-neyland")return rev===1;
     if(selector.startsWith('#lift button'))return !mode;
     if(selector==="start"||selector==="#start-play-btn"||selector==='button[data-act="play"]')return !playing;
     if(selector==="#hud")return playing;
     if(selector==="#toast.on")return mode;
     if(selector==="toggle")return re.test(display());
     if(selector==="#rotate.show")return false;
     if(selector.includes("/act-"))return selector.includes(mode?"exit":"bike");
     return true;
   };
   return {
     scrollIntoViewIfNeeded:async()=>{},isDisabled:()=>score===2,first(){return this},filter(){return this},isVisible:visible,evaluate:(fn,arg)=>evaluate(fn,selector==="#lift"?{style:{visibility:mode?"hidden":"visible"}}:node,arg),boundingBox:()=>b,
     click:async()=>next(selector==='button[data-act="play"]'?"start":selector),tap:async()=>next(selector==='button[data-act="play"]'?"start":selector),
     textContent:()=>mode?"Fly":"Walk",getAttribute:()=>selector.startsWith('#modes button')?String(selector.includes('"0"')===mode):mode?"exit":"bike",
     innerText:()=>selector==="#route-title"?"Hodges to Neyland":selector==="#route-status"?"Follow Pedestrian Walkway from Hodges · 570 m left":selector==="#bomb-badge"?String(2-score):selector==="#toast.on"?"You whistle. Dubs perks up!":selector==="#view"?["Seguimiento","Conductor","Aérea"][rev]:id==="b025500c294d"?"55 km/h":display()
   };
 }
 const page={mainFrame:()=>opts.top?f:{},
   waitForTimeout:async n=>{now+=n;opts.clock?.tick(n);if(now>55000)throw Error("fixture timeout")},
   keyboard:{down:next,press:next,up:async()=>{held=false}},
   context:()=>({newCDPSession:async()=>({send:async(_,{type})=>next(type),detach:async()=>{}})})
 };
 const f={
   page:()=>page,url:()=>opts.changed&&events.length?game.url+"#changed":game.url,isDetached:()=>false,
   locator,getByRole:()=>locator("start"),getByText:re=>locator("toggle",re),
   frameElement:async()=>({focus:async()=>{},dispose:async()=>{}}),evaluate,
   evaluateHandle:async()=>({evaluate:(fn,arg)=>evaluate(fn,opts.reload&&events.length?{}:doc,arg),dispose:async()=>{}})
 };
 return {game,f,events};
}
test("a valid acceleration follows two readings at rest and requires a second increase",()=>{
 assert.deepEqual(speedPair([0,0,0,1,2]),[1,2]);
 for(const xs of [[1,0,1,2],[0,1,2,3],[0,0,1,1],[0,0,null,1,3],[0,0,0,0],[0,0,5,4]])assert.equal(speedPair(xs),null);
});
const touchOnly=["5691341cf20c","5c6072b4d952","372c27acf127"],either=["36f09e08a4dd","c24c0c2aa014","271b31f767ed","054d06aac140","302c9c35d3fc","757edc90a387","81c55882048f","d800aed5007a"];
for(const id of Object.keys(games))for(const touch of [false,true]) {
 const enabled=either.includes(id)||touch===touchOnly.includes(id);
 test(id+(touch?" touch":" desktop"),async()=>{
   const {f,game,events}=fixture(id),result=await probe(f,game,touch);
   assert.equal(!!result,enabled);
   assert.equal(events.length>0,enabled);
   if(!enabled)return;
   assert(!touch||!events.some(k=>["b","v","Space","w","c","q","Enter","e"].includes(k)));
   for(const key of ["changed","reload","form","noScene","inert","top"]){
     const x=fixture(id,{[key]:true});
     assert.equal(await probe(x.f,x.game,touch),null,key);
     if(key==="form"||key==="top")assert.deepEqual(x.events,[]);
   }
 });
}
test("Paseo camera sequence follows a failed speed check",async t=>{
 t.mock.timers.enable({apis:["Date"]});
 const x=fixture("1475643dfd6a",{camera:true,clock:t.mock.timers});
 assert.ok((await probe(x.f,x.game,false))?.result.includes("cockpit"));
 assert.deepEqual(x.events,["w","c","c","c"]);
});

test("city-camera requires repeatable changes in the rendered scene",()=>{
  const {response}=require("./city-camera.cjs");

  function sample(label,which,jitter=0){
    return {label,pixels:Array.from({length:64*48},(_,i)=>((i*37%181)+(which?43:0)+jitter))};
  }
  const a=sample("Chase",false),b=sample("Cockpit",true),c=sample("Chase",false,1),d=sample("Chase",false,4);
  assert.equal(response(a,c,b,d),12);
  assert.equal(response(a,c,b,b),0);
  assert.equal(response(a,a,{...a,label:"Cockpit"},a),0);
  assert.equal(response(a,a,{...b,label:"Chase"},a),0);
  assert.equal(response(a,a,{...b,pixels:b.pixels.map(()=>10)},a),0);
  assert.equal(response(a,a,{...b,pixels:b.pixels.map((v,i)=>i<900?v:a.pixels[i])},a),0);
  assert.equal(response(a,c,b,{...b,label:"Chase"}),0);
  assert.equal(response({...b,label:"Chase"},c,b,d),0);
});

test("scene-zoom requires repeatable changes in the rendered scene",()=>{
  const {analyze}=require("./scene-zoom.cjs");
  const {image}=require("./scene-controls.cjs").helpers;

  let seed=41;
  const tex=Uint8Array.from({length:320*320},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24));
  function shot(scale,shift=0,mask=false) {
   const b=Uint8Array.from({length:192*144},(_,i)=>{
      let x=i%192,y=Math.floor(i/192);
      const sc=mask&&(x<50||x>142||y<56||y>98)?1:scale;
      const u=(x-96)/sc+140+shift,v=(y-72)/sc+140;
      const p=Math.floor(u)+320*Math.floor(v);
      const fx=u%1,fy=v%1;
      const t=n=>(tex[n]*4+tex[n+1]+tex[n-1]+tex[n+320]+tex[n-320])/8;
      const blend=n=>t(n)*(1-fx)+t(n+1)*fx;
      return Math.round(blend(p)*(1-fy)+blend(p+320)*fy);
   });
   const a=image(b);
   return [a,a];
  }
  const a=shot(1),b=shot(1.10),c=shot(.92),d=shot(1,7),e=shot(1.10,0,true);

  assert(analyze(a,b,a,b,a));
  assert(analyze(a,c,a,c,a));
  for(const f of [[a,a,a,a,a],[a,b,a,a,a],[a,b,b,b,a],[a,b,a,c,a],[a,d,a,d,a],[a,e,a,e,a],[a,b,a,b,b],[a,b,a,[b[0],c[0]],a]])assert.equal(analyze(...f),null);
});
