"use strict";
const {plan,verify}=require("../scripts/verify-intake.cjs");
const {resolveHost,cdns}=require("../scripts/capture.cjs");
const urls=require("../review/roam-intake.json");
const part=Number(process.env.PART);
(async()=>{
 const rules=await Promise.all(cdns.map(resolveHost));
 const queue=urls.map((url,i)=>({url,line:i+1})).filter((_,i)=>i%16===part);
 for(const device of ['desktop','touch']){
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
