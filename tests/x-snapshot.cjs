"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {summarize}=require("../scripts/x-snapshot.cjs");
const pid="2113177383658561721";
const post_url="https://x.com/mrdoob/status/"+pid;
const rows=[{world_id:"a",post_url},{world_id:"b",post_url:""}];
const now=Date.UTC(2026,11,27,20);
const sample=(hours,views)=>({...rows[0],observed_at:new Date(now-hours*3600000).toISOString(),views});
const result=(...obs)=>summarize(rows,{[pid]:100},obs,now);
test("untimed Grok totals never become 24 hour counts",()=>{
  assert.equal(result().a.total,100);
  assert.equal(result(sample(0,160)).a.day,null);
  assert.equal(result().b,undefined);
});
test("X view changes need the same post one day apart",()=>{
  assert.equal(result(sample(0,155),sample(24,101)).a.day,54);
  assert.equal(result(sample(24,0),sample(0,0)).a.day,0);
  for(const old of [sample(1,10),sample(48,10),sample(24,170),sample(24,-1),
    {...sample(24,50),post_url:post_url+"1"},{...sample(24,50),world_id:"b"}]){
    assert.equal(result(sample(0,155),old).a.day,null);
  }
  assert.equal(result(sample(60,50),sample(36,70)).a.day,null);
});
