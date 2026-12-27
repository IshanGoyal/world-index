"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {encode,select,rate,games}=require("../scripts/tour-quality.cjs");
const rows=require("../review/tour-quality.json");
const routes=require("../src/device-passes.js");
const picks=require("../src/tour-picks.js");
test("the public tour matches the scores, technical checks and delivery routes",()=>{
  assert.equal(encode(select(rows)),fs.readFileSync(require.resolve("../src/tour-picks.js"),"utf8"));
  const approved=new Set(games.map(w=>w.id));
  const reviewed=new Set(rows.map(w=>w.id));
  // Fresh intake can launch directly while awaiting an editorial score.
  for(const id of approved)if(!reviewed.has(id))
    assert(!picks.desktop.includes(id) && !picks.touch.includes(id));
  for(const row of rows)if(!approved.has(row.id)){
    assert(require("../src/hosted.js").unavailable(row.source,Infinity));
    assert(!picks.desktop.includes(row.id) && !picks.touch.includes(row.id));
  }
  assert.equal(reviewed.size,rows.length);
  for(const device of ["desktop","touch"]){
    for(const id of picks[device]){
      const row=rows.find(r=>r.id===id);
      assert(!picks.arcade.includes(id));
      assert.equal(row[device].outcome,"interaction-confirmed");
      assert(row[device].score>=80);
      for(const change of [{arcade:true},{place:3},{craft:3},{agency:2},{originality:2},
        {[device]:{outcome:"render-only"}},{[device]:{...row[device],route:"other"}}])
        assert(!rate({...row,...change},device,routes).featured);
    }
  }
  assert.deepEqual(select([]),{desktop:[],touch:[],arcade:[]});
  assert.throws(()=>select([rows[0],rows[0]]));
  assert.throws(()=>select([{...rows[0],source:"different"}]));
});
