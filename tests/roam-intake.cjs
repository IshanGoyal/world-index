"use strict";
const {plan,verify}=require("../scripts/verify-intake.cjs");
const {resolveHost,cdns}=require("../scripts/capture.cjs");
const urls=require("../review/roam-intake.json");
const part=Number(process.env.PART);
(async()=>{
 const rules=await Promise.all(cdns.map(resolveHost));
 const pending=[[63,"desktop"],[63,"touch"],[143,"desktop"],[290,"desktop"],[290,"touch"],[294,"desktop"],[294,"touch"],[420,"desktop"],[420,"touch"],[505,"desktop"],[505,"touch"],[563,"desktop"],[577,"desktop"],[577,"touch"],[595,"desktop"],[635,"desktop"],[650,"desktop"],[650,"touch"],[651,"desktop"],[651,"touch"]].filter((_,i)=>i%5===part);
 for(const device of ['desktop','touch']){
  const queue=pending.filter(([n,p])=>p===device).map(([line])=>({url:urls[line-1],line}));
  for(let pos=0;pos<queue.length;pos+=24){
    const jobs=[];
    for(const {url,line} of queue.slice(pos,pos+24)){
      try{
        let entry=plan(url).jobs[0];
        if(!entry)throw Error("unsupported");
        jobs.push({...entry,lines:[line]});
      }catch{console.log("RI",JSON.stringify({device,lines:[line],outcome:"unsupported"}))}
    }
    await verify({jobs},device,rules,r=>console.log("RI",JSON.stringify(r)));
  }
 }
})().catch(()=>{console.error("Intake failed");process.exitCode=1});
