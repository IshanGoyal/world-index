"use strict";

const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {runInNewContext}=require("node:vm");
const {home,candidates}=require("../scripts/opening-hint.cjs");
const {playerCatalog}=require("../scripts/player-catalog.cjs");
const {deck}=require("../play/travel.js");
const slim=playerCatalog(readFileSync("data/catalog.js","utf8"));
const rows=candidates(slim);
const html=home(readFileSync("index.html","utf8"),slim);
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const now=Math.max(...rows.filter(r=>r.origin).map(r=>r.checked));

function run({touch=false,hidden=false,location={},nav={},time=now,saved=null,sample=0,globe=false}={}) {
  const links=[],writes=[];
  const openerKey="tab-tourist.shuffle.v1."+(touch?"touch":"desktop");
  const window={navigator:nav,matchMedia:()=>({matches:touch}),
    localStorage:{getItem:k=>k===openerKey?saved:null,setItem:(...args)=>writes.push(args)}};
  const document={hidden,head:{append:el=>links.push(el)},createElement:type=>({type})};
  const hint=runInNewContext(script+"\nTourOpening;",{location:{origin:"https://tabtourist.com",pathname:"/",hash:"#play",...location},
    window,document,Date:{now:()=>time},Math:Object.assign(Object.create(Math),{random:()=>sample})});
  if(location.hash==="")assert.equal(hint,undefined,"the globe must not draw a world");
  assert.deepEqual(writes,[]);
  if(globe)assert.deepEqual(links.shift(),{type:"link",rel:"preload",as:"image",href:"/assets/continents.svg"});
  assert.equal(links.length,Number(!!hint?.link));
  if(hint)assert.equal(hint.sample,sample);
  if(hint?.link){
    assert.equal(hint.sample,sample);
    assert.equal(links[0].type,"link");
    assert.equal(links[0].rel,"preconnect");
    assert.equal(links[0].crossOrigin,"anonymous");
    assert.equal(links[0].href,hint.link.href);
  }
  return hint?.link?.href;
}

test("only the homepage preloads the globe, without predicting a trip",()=>{
  for(const pathname of ["/","/index.html"]){
    for(const touch of [true,false])run({location:{pathname,hash:""},globe:true,touch});
  }
  for(const location of [{hash:"",pathname:"/night-patrol"},{hash:"",protocol:"file:"},{hash:"#directory"},{hash:"#open=abc"}]){
    assert.equal(run({location}),undefined);
  }
});

test("the direct tour predicts exactly one reviewed origin in draw order without consuming the draw",()=>{
  assert.match(html,/url\("\/play\/art\/bay-evening.webp"\)/);
  assert(!html.includes('href="play/play.css"'));
  assert(rows.length>=5);
  assert(rows.some(r=>r.origin) && rows.some(r=>!r.origin));
  for(const row of rows)for(const device of ["desktop","touch"]){
    if(row[device])assert(require("../src/tour-picks.js")[device].includes(row.id));
  }
  for(const touch of [false,true]){
    const pool=rows.filter(r=>touch?r.touch:r.desktop);
    let saved=null;
    const observed=new Set();
    const storage={getItem:()=>saved,setItem:(key,value)=>{saved=value;}};
    const trip=deck(()=>pool.map(g=>g.id),Math.random,undefined,{storage,device:()=>touch?"touch":"desktop"});
    for(let i=0;i<pool.length;i++){
      const sample=(i+.5)/pool.length;
      const expected=pool.find(g=>g.id===trip.peek(sample));
      const url=run({touch,saved,sample});
      assert.equal(url,expected.origin);
      observed.add(url);
      trip.arrive(expected.id,"next");
    }
    assert.equal(observed.size,new Set(pool.map(r=>r.origin)).size);
  }
});

test("skip early connections on direct links, privacy signals, constrained networks and stale reviews",()=>{
  for(const location of [{origin:"https://preview.example.com"},{pathname:"/night-patrol"},
      {hash:"#world=123"},{hash:"#play&world=123"},{hash:"#new"},{hash:"#index"}])assert.equal(run({location}),undefined);
  for(const nav of [{webdriver:true},{doNotTrack:"1"},{globalPrivacyControl:true},{onLine:false},
      {connection:{saveData:true}},{connection:{effectiveType:"3g"}}])assert.equal(run({nav}),undefined);
  assert.equal(run({hidden:true}),undefined);
  assert.equal(run({time:Math.max(...rows.filter(r=>r.origin).map(r=>r.expires))}),undefined);
  assert.equal(run({time:Math.min(...rows.filter(r=>r.origin).map(r=>r.checked))-1}),undefined);
  assert.equal(run({saved:'{"last":"https://forged.example","seen":["https://forged.example"]}'}),rows[0].origin);
});
