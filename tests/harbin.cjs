"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const vm = require("node:vm");
const { harbin, lineup } = require("../src/player.js");
const { install, variant, original, replay } = require("../scripts/harbin.cjs");
const plan = require("../scripts/harbin.json");

test("Harbin precomputation is bound to the approved source and two exact planting sequences", () => {
  const game=lineup.find(g=>g.credit==="harbin");
  assert.equal(original,game.files[0][1]);
  assert.equal(original,harbin.original);
  assert.match(harbin.variant,/^[0-9a-f]{40}$/);
  assert.notEqual(original,harbin.variant);
  assert.throws(()=>variant(Buffer.from("unverified")));
  const partial="function t3(n,e,t,i,s={}){}const n3=Math.PI/180;";
  assert.equal(install(partial,"unused"),partial);
  assert.equal(createHash("sha256").update(JSON.stringify(plan)).digest("hex"),
    "fd9e666db015a775faebc54a0267aa22d8ea113adbda4b9d43ea5a55fea98f53");
  for(const [name,count] of [["standard",9019],["high",31437]]){
    assert.equal(plan[name].count,count);
    assert.equal(Buffer.from(plan[name].bits,"base64").length,Math.ceil(count/8));
  }
});

// Synthetic geometry only. Production and CI never evaluate game code here.
function simulate(params={},settings={quality:"standard",density:.62}) {
  const calls=[], meshes=[], circles=[];
  const mini={bits:"BQ==",hash:-2139125446,count:3,...params};
  const run=vm.runInNewContext("("+replay.toString()+")",{
    tourPlan:{standard:mini, high:mini},atob,
    tourPlant(n,e,t,i,s,query){
      const root=query?"prepared":"native";
      calls.push(root);
      n.add(root);
      i.addCircle(1,2,3,"tree");
      if(query){
        query(0,3,2);
        query(1,5,-6);
        query(2,-9,1);
      }
      return {root};
    },
  });
  run({add:v=>meshes.push(v)},null,null,{addCircle:(...args)=>circles.push(args)},settings);
  assert.deepEqual(circles,[[1,2,3,"tree"]]);
  return {calls,meshes};
}

test("Harbin attaches only the verified scene and commits each collider once", () => {
  for (const settings of [{quality:"standard",density:.62},{quality:"high",density:1}])
    assert.deepEqual(simulate({},settings),{calls:["prepared"],meshes:["prepared"]});
});

test("Harbin recovers from changed layouts, missing bits, decoder errors and unknown presets", () => {
  for(const params of [{hash:0},{bits:"AA=="},{count:2},{count:4},{bits:"!"}])
    assert.deepEqual(simulate(params).meshes,["native"]);
  assert.deepEqual(simulate({},{quality:"high",density:.8}),{calls:["native"],meshes:["native"]});
});
