"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const fs = require("node:fs");
const {delta,parseCatalog} = require("../scripts/capture-delta.cjs");
const catalog = parseCatalog(fs.readFileSync(require.resolve("../data/catalog.js"),"utf8"));
const entry = (id,url) => ({id,url});
const set = (...worlds) => ({worlds,featured:[]});

test("an unchanged catalog schedules zero requests including unillustrated worlds",()=>{
  assert.deepEqual(delta(catalog, { ...catalog, worlds:catalog.worlds.slice().reverse() }),[]);
});
test("new unillustrated and changed URLs receive a review, even when an old cover exists",()=>{
  const first = entry("cccccccccccc","https://one.example/app");
  const old = entry("578a079f09ec","https://two.example/");
  const changed = {...old,url:"https://two.example/#play"};
  const added = entry("eeeeeeeeeeee","https://three.example/");
  const gone = entry("111111111111","https://four.example/");
  const before = set(first,old,gone);
  const after = set({...first,name:"Renamed"},changed,added);
  assert.deepEqual(delta(before,after),[
    {...changed,probe:false,missing:false,refresh:true},
    {...added,probe:false,missing:true,refresh:false},
  ]);
  assert.deepEqual(delta(set(),set(old)),[]);
  assert.deepEqual(delta(set(old),set({...old,url:"https://two.example"})),[]);
});
test("reject executable, ambiguous or malformed catalog snapshots",()=>{
  for(const source of [
    'const catalog = { "worlds":[], "featured":[] }; throw Error();',
    'const catalog = {"worlds":[]};',
    'const catalog = {"worlds":[{"id":"../arbitrary"}],"featured":[]};',
    'const catalog = {"worlds":[{"id":"abcdef123456"},{"id":"abcdef123456"}],"featured":[]};'
  ]) assert.throws(()=>parseCatalog(source));
});

test("a large intake is covered exactly once in bounded batches",()=>{
  const {batches}=require("../scripts/capture-delta.cjs");
  const list=Array.from({length:170},(_,i)=>i);
  const groups=batches(list);
  assert.equal(groups.length,9);
  assert(groups.every(g=>g.length<=20));
  assert.deepEqual(groups.flat(),list);
  assert.deepEqual(batches([]),[]);
});

test("weekly review rotates through every age of missing image and skips ineligible titles",()=>{
  const {retry}=require("../scripts/capture-delta.cjs");
  const latest="2026-12-27";
  const worlds=Array.from({length:85},(_,i)=>({id:i.toString().padStart(12,"0"),added:i%2?latest:"2026-10-01",url:"https://example.com/"+i}));
  const data={latest,featured:[],worlds:[...worlds,{...worlds[0],id:"578a079f09ec"},
    {id:"held",added:latest,status:"paused"},
    {id:"r",added:latest,contentAdvisory:"Violence"}]};
  const visits=[0,1,2].map(w=>retry(data,w));
  assert(visits.every(v=>v.length===32 && v.every(x=>x.slow)));
  assert.deepEqual([...new Set(visits.flat().map(w=>w.id))],worlds.map(w=>w.id));
  assert.deepEqual(retry({...data,worlds:[]},0),[]);
});

test("discovery deduplicates projects and keeps new leads outside the active player",()=>{
  const {select}=require("../scripts/discover.cjs");
  const {rotate,sample}=require("../scripts/creator-review.cjs");
  const r={homepage:"https://sample-world.pages.dev/play/",html_url:"https://github.com/sample/play",stargazers_count:41};
  const rows=select([r,r,{...r,homepage:"https://127.0.0.1/"},{...r,stargazers_count:5}],[]);
  assert.equal(rows.length,1);
  assert.equal(select([r],[{url:r.homepage.slice(0,-1)}]).length,0);
  assert.equal(select([r],[{repo:r.html_url}]).length,0);
  assert.deepEqual(rotate(["a","b","c"],2,1),["c","a"]);
  assert.deepEqual(rotate([],3,2),[]);
  const batch=sample({observations:[],suggestions:rows},0);
  assert(batch.length<=13);
  assert.equal(batch.at(-1).lead,true);
  assert(!batch.at(-1).known);
  assert.equal(new Set(batch.map(w=>w.id)).size,batch.length);
});

test("weekly discovery flags expiring reviews without extending them",()=>{
  const {expiring,manualExpiries}=require("../scripts/discover.cjs");
  const id=require("../src/tour-picks.js").desktop[0];
  const review={id,checked:"2026-12-26",proof:{date:"2026-12-26",provider:"X",source:"post"}};
  assert.equal(expiring([review],Date.parse("2026-12-27"))[0].deadline,"2027-01-03T00:00:00.000Z");
  assert.equal(expiring([review],Date.parse("2027-01-04")).length,1);
  assert.equal(expiring([review],Date.parse("2026-12-01")).length,0);
  const manual={...review,id:"sample"};
  assert.equal(expiring([manual],Date.parse("2026-12-27")).length,0);
  assert.equal(manualExpiries([manual],Date.parse("2026-12-27"))[0].deadline,"2027-01-03T00:00:00.000Z");
});

test("all listings are inventoried, including failures and held sites",async()=>{
  const {collection,review,classify}=require("../scripts/collection.cjs");
  const rows=collection(Date.UTC(2026,11,27,19));
  assert(rows.length>=catalog.worlds.length);
  assert.equal(new Set(rows.map(w=>w.id)).size,rows.length);
  assert(rows.every(w=>!(w.touch||w.desktop) || w.route==="in-page"));
  assert(rows.filter(w=>w.route==="paused").every(w=>!w.desktop && !w.touch));
  for(const w of rows.filter(w=>require("../src/hosted.js").unavailable(w.url,Date.UTC(2026,11,27,19)))){
    assert.equal(w.route,"paused");
  }
  const fixtures=[200,302,404,503,403].map((status,i)=>({url:"https://example.org/"+i,status}));
  const checked=await review(fixtures,async url=>classify(fixtures[Number(new URL(url).pathname.slice(1))].status));
  assert.deepEqual(checked.map(w=>w.link),["responded","redirect","missing","review","restricted"]);
});
