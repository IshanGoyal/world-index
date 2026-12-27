"use strict";
const WorldRanking = {
  create(){
    let data={}, last="", nextRead=0, pending=false;
    const count=(w,mode)=>data[w.id]?.[mode==="day"?"day":"total"]??null;
    function sort(rows,mode,searching){
      rows.sort((a,b)=>{
        const x=count(a,mode),y=count(b,mode);
        if((x==null)!==(y==null))return x==null?1:-1;
        return (y-x) || (searching?0:a.name.localeCompare(b.name));
      });
    }
    async function refresh(update){
      if(typeof window.fetch!=="function" || pending)return;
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
        for(const row of Object.values(result)){
          if(row.day!=null && (!row.at || now-row.at>=24.5*3600000))row.day=null;
        }
        const signature=JSON.stringify(result);
        if(signature===last || !Object.keys(result).length)return;
        data=result;
        last=signature;
        update();
      }finally{pending=false;}
    }
    function note(mode){
      return mode==="day"?"Change in X post views over 24 hours":"X post views";
    }
    function description(w,mode){
      const row=data[w.id];
      if(count(w,mode)==null)return "No X measurement available";
      return note(mode)+" · "+(row.at?new Date(row.at).toLocaleString():"Grok export");
    }
    return {count,sort,refresh,note,description};
  }
};
