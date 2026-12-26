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
