"use strict";
const WorldRanking = {
  // The window ends at the reading, just like the collector's paired delta.
  // For a post created inside that window its starting count was necessarily
  // zero. X Snowflake IDs encode creation time in the high bits, never views.
  firstDay(row){
    if(typeof row.post!=="string" || !/^\d{14,19}$/.test(row.post))return false;
    const published=Number(BigInt(row.post)>>22n)+1288834974657;
    return published<=row.at && row.at-published<86400000;
  },
  prepare(rows,now=Date.now()){
    for(const row of Object.values(rows)){
      if(!Number.isSafeInteger(row.at) || row.at<=0 || row.at>now || now-row.at>=24.5*3600000){
        row.day=null;
      }else if(row.day==null && Number.isSafeInteger(row.total) && row.total>=0 && this.firstDay(row)){
        row.day=row.total;
      }
    }
    return rows;
  },
  create(){
    let data={}, last="", nextRead=0, pending=false, loaded=false;
    let activity,reading=false,retryAt=0;
    async function refreshActivity(update){
      if(typeof window.fetch!=="function" || reading || Date.now()<retryAt)return;
      reading=true;
      const live=location.hostname==="tabtourist.com" || location.hostname.endsWith(".vercel.app");
      const paths=live?["/api/trending"]:[];
      if(!activity || !live)paths.push("/data/trending.json");
      try{
        retryAt=Date.now()+300000;
        for(const path of paths){
          let snapshot;
          try{
            const response=await fetch(path,{cache:"no-store",signal:globalThis.AbortSignal?.timeout?.(8000)});
            if(!response.ok)continue;
            snapshot=await response.json();
          }catch{continue;}
          const {at,counts}=snapshot||{};
          if(!Number.isSafeInteger(at) || at<=0 || at>Date.now()+60000 || !counts ||
            typeof counts!=="object" || Array.isArray(counts) ||
            Object.entries(counts).some(([id,n])=>!/^[a-f0-9]{12}$/.test(id) || !Number.isSafeInteger(n) || n<0))continue;
          if(activity && activity.at>=at)return;
          activity=snapshot;
          update();
          return;
        }
      }finally{reading=false;}
    }
    const count=(w,mode)=>mode==="opens" ? (activity ? activity.counts[w.id]??0 : null) : data[w.id]?.[mode==="day"?"day":"total"]??null;
    function sort(rows,mode,searching){
      rows.sort((a,b)=>{
        const x=count(a,mode),y=count(b,mode);
        if((x==null)!==(y==null))return x==null?1:-1;
        return (y-x) || (searching?0:a.name.localeCompare(b.name));
      });
    }
    async function refresh(update){
      if(typeof window.fetch!=="function"){
        if(!loaded){loaded=true;update();}
        return;
      }
      if(pending)return;
      const now=Date.now();
      const live=location.hostname==="tabtourist.com" || location.hostname.endsWith(".vercel.app");
      if(now<nextRead)return;
      pending=true;
      try{
        // The bundled snapshot covers static development and first load during
        // an outage. Never replace a live reading with the older bundled file.
        const paths=live?["/api/x-views"]:["/data/x-views.json"];
        if(live && !last)paths.push("/data/x-views.json");
        let result=data;
        for(const path of paths){
          try{
            const response=await fetch(path,{cache:"no-store",signal:globalThis.AbortSignal?.timeout?.(6000)});
            if(!response.ok)continue;
            const rows=await response.json();
            if(!rows || typeof rows!=="object" || Array.isArray(rows) || !Object.keys(rows).length)continue;
            result=rows;
            if(path==="/api/x-views")nextRead=now+300000;
            break;
          }catch{}
        }
        WorldRanking.prepare(result,Date.now());
        const signature=JSON.stringify(result);
        if(signature===last)return;
        loaded=true;
        data=result;
        last=signature;
        update();
      }finally{pending=false;}
    }
    function note(mode,rows){
      if(mode==="opens"){
        if(!activity)return "Open counts unavailable";
        const end=new Date(activity.at);
        return "Opens · 24h to "+end.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})+
          ", "+end.toISOString().slice(11,16)+" UTC";
      }

      if(mode!=="day")return "X post views";
      if(!rows.length)return "New X views over 24h";
      const latest=rows.reduce((at,w)=>Math.max(at,data[w.id].at),0);
      return "Updated "+new Date(latest).toLocaleString(undefined,{
        month:"short",day:"numeric",hour:"numeric",minute:"2-digit"
      });
    }
    function description(w,mode){
      if(mode==="opens")return note(mode);
      const row=data[w.id];
      if(count(w,mode)==null)return "No X measurement available";
      const label=mode==="day"
        ? (WorldRanking.firstDay(row)?"X views since publication · measured":"New X views in the 24h ending")
        : "X post views · measured";
      return row.at?label+" "+new Date(row.at).toLocaleString():"X post views · Grok export";
    }
    return {count,sort,refresh,refreshActivity,note,description,ready:()=>loaded};
  }
};
if(typeof module!=="undefined" && module.exports)module.exports=WorldRanking;
