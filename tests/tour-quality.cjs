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
  // A newly approved frame still needs gameplay evidence.
  for(const id of approved)if(!reviewed.has(id))
    assert(!picks.desktop.includes(id) && !picks.touch.includes(id));
  for(const row of rows)if(!approved.has(row.id)){
    assert(require("../src/hosted.js").unavailable(row.source,Infinity));
    assert(!picks.desktop.includes(row.id) && !picks.touch.includes(row.id));
  }
  assert.equal(reviewed.size,rows.length);
  for(const device of ["desktop","touch"]){
    assert.deepEqual(picks[device],rows.filter(row=>approved.has(row.id) && !row.arcade &&
      !row[device].directOnly && row[device].outcome==="interaction-confirmed" && row[device].route===routes[device][row.id]).map(row=>row.id));
    for(const id of picks[device]){
      const row=rows.find(r=>r.id===id);
      assert(!picks.arcade.includes(id));
      assert.equal(row[device].outcome,"interaction-confirmed");
      for(const change of [{place:0},{craft:0},{agency:0},{originality:0}])
        assert(rate({...row,...change},device,routes).featured);
      for(const change of [{arcade:true},
        {[device]:{outcome:"render-only"}},{[device]:{...row[device],route:"other"}}])
        assert(!rate({...row,...change},device,routes).featured);
    }
  }
  assert.deepEqual(select([]),{desktop:[],touch:[],arcade:[]});
  assert.throws(()=>select([rows[0],rows[0]]));
  assert.throws(()=>select([{...rows[0],source:"different"}]));
});

test("public player receipts retain the previous run and require scene and control evidence",()=>{
  for(const device of ["desktop","touch"]){
    const row=rows.find(r=>r[device].production);
    assert(row);
    const check=row[device];
    const proof=check.production;
    assert.deepEqual(select([row])[device],[row.id]);
    for(const delta of [{colors:4},{canvas:false},{action:""},{response:""},{commit:"missing"},{previous:{}}]){
      const changed={...row,[device]:{...check,production:{...proof,...delta}}};
      assert.throws(()=>select([changed]));
    }
  }
});

test("direct approvals cannot enter shuffle without a new device review",()=>{
  for(const row of rows)for(const device of ["desktop","touch"]){
    const check=row[device];
    if(!check.directOnly)continue;
    assert.equal(check.outcome,"interaction-confirmed");
    assert.equal(routes[device][row.id],"creator");
    assert(!picks[device].includes(row.id));
    const unlocked={...check};
    delete unlocked.directOnly;
    assert.throws(()=>select([{...row,[device]:unlocked}]));
  }
});
