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
  fresh(row,now){
    const end=row.dayAt??row.at;
    return Number.isSafeInteger(row.at) && row.at<=now && Number.isSafeInteger(end) &&
      end>0 && end<=row.at && now-end<24.5*3600000;
  },
  prepare(rows,now=Date.now()){
    for(const row of Object.values(rows)){
      if(!this.fresh(row,now) || !Number.isSafeInteger(row.total) || row.total<0){
        row.day=null;
      }else if(row.day==null){
        row.day=this.firstDay(row)?row.total:null;
      }else if(!Number.isSafeInteger(row.day) || row.day<0 || row.day>row.total){
        row.day=null;
      }
    }
    return rows;
  },
  create(){
    let data={}, last="", nextRead=0, pending=false, loaded=false;
    let activity,reading=false,retryAt=0;
    const validActivity=()=>activity && Date.now()-activity.at<3*3600000;
    async function refreshActivity(update){
      if(activity && !validActivity()){activity=undefined;update();}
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
          if(!Number.isSafeInteger(at) || at<=0 || at>Date.now()+60000 || Date.now()-at>=3*3600000 || !counts ||
            typeof counts!=="object" || Array.isArray(counts) ||
            Object.entries(counts).some(([id,n])=>!/^[a-f0-9]{12}$/.test(id) || !Number.isSafeInteger(n) || n<0))continue;
          if(activity && activity.at>=at)return;
          activity=snapshot;
          update();
          return;
        }
      }finally{reading=false;}
    }
    function count(w,mode){
      if(mode==="opens")return validActivity() ? activity.counts[w.id]??0 : null;
      const row=data[w.id];
      if(mode!=="day")return row?.total??null;
      return row?.day!=null && WorldRanking.fresh(row,Date.now()) ? row.day : null;
    }
    function sort(rows,mode,searching){
      rows.sort((a,b)=>{
        const x=count(a,mode),y=count(b,mode);
        if((x==null)!==(y==null))return x==null?1:-1;
        // Keep unranked lifetime totals together below every measured gain,
        // including zero. Never use a lifetime count as a daily score.
        if(mode==="day" && x==null){
          const diff=(count(b,"total")??-1)-(count(a,"total")??-1);
          if(diff)return diff;
        }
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
      if(now<nextRead){
        // Readings may expire before the next scheduled network refresh.
        if(Object.values(data).some(r=>r.day!=null && !WorldRanking.fresh(r,now))){
          last=JSON.stringify(WorldRanking.prepare(data,now));
          update();
        }
        return;
      }
      pending=true;
      try{
        // Reopening List or returning to the tab during an outage shouldn't
        // retry both the endpoint and its fallback on every gesture.
        if(live)nextRead=now+15000;
        // The bundled snapshot covers static development and first load during
        // an outage. Never replace a live reading with the older bundled file.
        const paths=live?["/api/x-views"]:["/data/x-views.json"];
        if(live && !Object.keys(data).length)paths.push("/data/x-views.json");
        let result=data;
        for(const path of paths){
          try{
            const response=await fetch(path,{cache:"no-store",signal:globalThis.AbortSignal?.timeout?.(6000)});
            if(!response.ok)continue;
            const rows=await response.json();
            if(!rows || typeof rows!=="object" || Array.isArray(rows) || !Object.keys(rows).length ||
              Object.values(rows).some(r=>!Number.isSafeInteger(r?.total) || r.total<0))continue;
            // A fallback snapshot may be older than the last good bot reading.
            for(const [id,old] of Object.entries(data)){
              const row=rows[id];
              if(!row || row.post!==old.post)continue;
              if(row.at<old.at)rows[id]=old;
              else if(row.post && row.day==null && old.day!=null && old.day<=row.total &&
                row.total>=old.total && WorldRanking.fresh(old,now) && !WorldRanking.firstDay(row)){
                // A newer total can arrive between two daily comparisons.
                // Keep the original window end so it still expires on time.
                row.day=old.day;
                row.dayAt=old.dayAt??old.at;
              }
            }
            result=rows;
            if(path==="/api/x-views")nextRead=now+120000;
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
    function note(mode,rows=[]){
      if(mode==="opens"){
        if(!validActivity())return "Tab Tourist opens unavailable";
        const end=new Date(activity.at);
        return "Opens on Tab Tourist · 24h to "+end.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"})+
          ", "+end.toISOString().slice(11,16)+" UTC";
      }

      if(mode!=="day")return "X post views";
      const latest=rows.reduce((at,w)=>count(w,"day")==null?at:Math.max(at,data[w.id].dayAt??data[w.id].at),0);
      if(!latest)return "New X views over 24h";
      return "New X views over 24h · updated "+new Date(latest).toLocaleString(undefined,{
        month:"short",day:"numeric",hour:"numeric",minute:"2-digit"
      });
    }
    function description(w,mode){
      if(mode==="opens")return note(mode);
      const row=data[w.id];
      if(count(w,mode)==null)return mode==="day"?"No 24h X measurement available":"No X measurement available";
      const at=mode==="day"?(row.dayAt??row.at):row.at;
      const label=mode==="day"
        ? (WorldRanking.firstDay({...row,at})?"X views since publication · measured":"New X views in the 24h ending")
        : "X post views · measured";
      return at?label+" "+new Date(at).toLocaleString():"X post views · Grok export";
    }
    return {count,sort,refresh,refreshActivity,note,description,ready:()=>loaded};
  }
};
if(typeof module!=="undefined" && module.exports)module.exports=WorldRanking;
