"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs");
const read=path=>fs.readFileSync(require.resolve("../"+path),"utf8");
const {reviewed,encode}=require("../scripts/qualify.cjs");
const {readCreatorSignals}=require("./creator-contract.cjs");
const games=[...require("../src/player.js").lineup.filter(g=>!g.disabled),...require("../src/hosted-list.js")];

test("SDK accepts genuine lifecycle sequences once, in either control/scene order",()=>{
  for(const order of [["scenePainted","controlsBound"],["controlsBound","scenePainted"]]){
    const marks=[],root={};
    const scope=vm.createContext({window:{},document:{documentElement:{
      setAttribute:(k,v)=>{root[k]=v;},getAttribute:k=>root[k]}},
      performance:{mark:name=>marks.push({name,startTime:marks.length+1}),
      getEntriesByName:name=>marks.filter(mark=>mark.name===name),now:()=>10}});
    vm.runInContext(read("src/creator-sdk.js"),scope);
    const api=scope.window.TabTourist;
    const check=()=>vm.runInContext("("+readCreatorSignals+")()",scope);
    assert.equal(api.interactive(),false);
    assert.equal(check(),null);
    assert(api[order[0]]());assert(!api[order[0]]());
    assert(!api.interactive());assert(!check().valid);
    assert(api[order[1]]());assert(api.interactive());assert(!api.interactive());
    assert.equal(check().interactive,3);
    assert.equal(marks.length,3);
  }
});

test("qualification requires a complete run, nonblank scene and observable interaction",()=>{
  const sample=games.map(g=>({device:"desktop",id:g.id,action:"direct",outcome:"interaction-confirmed",
    colors:50,responseMs:500,nonblankMs:700,playerMs:100,documentMs:120,input:"confirmed"}));
  assert.throws(()=>reviewed(sample.slice(1),"desktop"));
  assert.throws(()=>reviewed(sample.map(()=>sample[0]),"desktop"));
  assert.throws(()=>reviewed(sample,"touch"));
  assert.equal(reviewed(sample,"desktop")[0].result,"confirmed");
  for(const delta of [{colors:0},{input:"sent-only"},{responseMs:0},{nonblankMs:null},{playerMs:null},{outcome:"timeout"},{action:"Tab"}]){
    assert.notEqual(reviewed([{...sample[0],...delta},...sample.slice(1)],"desktop")[0].result,"confirmed");
  }
});

test("approved builds match the checked-in report and the actual delivery route",()=>{
  const report=require("../data/device-checks.json");
  const checks=require("../data/interaction-checks.json");
  assert.equal(encode(report,checks),read("src/device-passes.js"));
  const local=new Set();
  const scope=vm.createContext({CreatorMirror:{has:id=>local.has(id)}});
  const travel=vm.runInContext(read("play/travel.js")+"\nTravel",scope);
  assert(!travel.qualified(games[0].id,false));
  vm.runInContext(read("src/device-passes.js"),scope);
  const approvals=require("../src/device-passes.js");
  for(const device of ["desktop","touch"]){
    const mobile=device==="touch";
    assert(Object.keys(approvals[device]).length);
    for(const g of games){
      const route=approvals[device][g.id];
      local.delete(g.id);
      assert.equal(travel.qualified(g.id,mobile),route==="creator"||route==="pin");
      local.add(g.id);
      assert.equal(travel.qualified(g.id,mobile),route==="mirror");
      if(route && report[device].find(r=>r.id===g.id)?.result!=="confirmed"){
        assert.equal(route,"creator");
        const receipt=checks.find(r=>r.id===g.id);
        assert.equal(receipt.source,g.hostedUrl);
        assert.equal(receipt.checked,g.checked);
        assert(receipt.devices.includes(device));
      }
    }
    assert(!travel.qualified("constructor",mobile));
  }
});

test("touch admission is specific to the probe, tested route and exact bytes",()=>{
  const {id,sha256:source}=require("../data/creator-mirrors.json").find(r=>r.name==="Presort");
  const check=delta=>{
    const entry={id,source,delivery:"mirror",result:"confirmed",touchGameplay:true,...delta};
    const approvals=vm.runInNewContext(encode({desktop:[],touch:[entry]})+"\nDevicePasses");
    return approvals.touch[id];
  };
  assert.equal(check({}),"mirror");
  for(const change of [{touchGameplay:false},{result:"render-only"},{source:"old"},{delivery:"creator"}])
    assert.equal(check(change),undefined);
});

test("independent gameplay checks bind to the reviewed device, host and date",()=>{
  const {starters}=require("../play/travel.js");
  const approvals=require("../src/device-passes.js");
  const rows=require("../data/interaction-checks.json");
  const record=rows.find(r=>r.devices.length===2 && approvals.desktop[r.id]==='creator' && approvals.touch[r.id]==='creator');
  const verify=delta=>vm.runInNewContext(encode({desktop:[],touch:[]},[{...record,...delta}])+"\nDevicePasses");
  for(const device of ["desktop","touch"]){
    for(const id of starters[device]) assert(approvals[device][id]);
    assert.equal(verify({})[device][record.id],"creator");
    for(const delta of [{source:"old"},{checked:"old"},{devices:[]},{devices:device}])
      assert(!verify(delta)[device][record.id]);
  }
  assert(!verify({devices:["desktop"]}).touch[record.id]);
  const mirror=require("../data/creator-mirrors.json")[0];
  const g=games.find(x=>x.id===mirror.id);
  assert(!verify({id:g.id,checked:g.checked,source:g.hostedUrl}).desktop[g.id]);
});

test("a phone recheck needs the reviewed creator route, control response and visible scene",()=>{
  const {touch}=require("../data/device-checks.json");
  const rows=touch.filter(row=>row.recheck);
  const select=row=>vm.runInNewContext(encode({desktop:[],touch:[row]})+"\nDevicePasses").touch[row.id];
  for(const row of rows) {
    assert.equal(select(row),"creator",row.id);
    assert.equal(select({...row,source:"old"}),undefined);
    assert.equal(select({...row,delivery:"mirror"}),undefined);
    assert.equal(select({...row,touchGameplay:false}),undefined);
    for(const delta of [{input:"sent-only"},{colors:4},{orientation:"unknown"}])
      assert.equal(select({...row,recheck:{...row.recheck,...delta}}),undefined);
  }
});
