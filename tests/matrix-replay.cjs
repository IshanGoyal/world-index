"use strict";

// Replay the real shell, deck, prefetch decisions and message validation
// without contacting hosts. This measures correctness, not browser latency.
const assert=require("node:assert/strict");
const {setImmediate:tick}=require("node:timers/promises");

module.exports=async function replay({shell,pins,ids,touchPool},count=1000){
  assert(Number.isSafeInteger(count) && count>=4*ids.length && count<=100000);
  const profiles=[
    {device:"desktop",memory:8,network:"4g"},
    {device:"desktop",memory:2,network:"3g"},
    {device:"touch",memory:4,network:"4g"},
    {device:"touch",memory:2,network:"4g",saveData:true}
  ];
  const summaries=[];
  for(const [index,profile] of profiles.entries()){
    let seed=0xface2026+index;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
    const { $,key,mounted,requests }=shell(ids[index],undefined,{...profile,random});
    const current=()=>$("player").dataset.world;
    const pin=()=>pins.includes(current());
    const destinations=new Set();
    const turns=Math.floor(count/4)+Number(index<count%4);
    let previous,overlaps=0,lateEvents=0,aborted=0;
    for(let i=0;i<turns;i++){
      const from=current();
      if(profile.device==="touch")$("liveNext").onclick();
      else assert(key());
      const id=current();
      assert(ids.includes(id) && id!==from);
      destinations.add(id);
      if(previous){
        // A canceled renderer reporting readiness, or an old creator
        // boundary still dispatching focus, must not hijack the next stop.
        previous("next");
        previous("ready");
        lateEvents++;
        assert.equal(current(),id);
        previous=null;
      }
      // Interrupt in-flight launches in bursts, then settle the final
      // destination. Deferred requests resolve newest first, abort or not.
      if(random()<.45 && i+1<turns) {overlaps++;continue;}
      await tick();
      for(const {finish,signal} of requests.splice(0).reverse()) {
        if(signal.aborted)aborted++;
        finish();
      }
      previous=await mounted();
      await tick();
      assert.equal(current(),id,"late response replaced the active stop");
      assert.equal($("screen").children.length,Number(pin()));
      assert.equal($("hostedScreen").children.length,Number(!pin()));
      if(profile.saveData || profile.network==="3g")
        assert.equal(requests.length,0,"speculative download on a restricted profile");
    }
    assert.deepEqual(destinations,new Set(profile.device==="touch"?touchPool:ids));
    assert(overlaps>0 && lateEvents>0);
    summaries.push({...profile,turns,overlaps,lateEvents,aborted,destinations:destinations.size});
  }
  return summaries;
};
