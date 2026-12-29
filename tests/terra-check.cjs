const {plan,verify}=require("../scripts/verify-intake.cjs"),{cdns,resolveHost}=require("../scripts/capture.cjs");
const {DEVICE,SHARDS,SHARD}=process.env;
const queue=require("./terra-targets.json").map((url,i)=>({url,i})).filter(w=>w.i%Number(SHARDS)===Number(SHARD));
(async()=>{
const rules=await Promise.all(cdns.map(resolveHost));
while(queue.length){
 const list=queue.splice(0,23),batch=plan(list.map(w=>w.url).join("\n"));
 await verify(batch,DEVICE,rules,r=>{for(let n of r.lines)console.log("TT_RESULT",JSON.stringify({...r,i:list[n-1].i}))});
}
})();
