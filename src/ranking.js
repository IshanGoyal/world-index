"use strict";
const WorldRanking = {
  create(){
    let data={}, last="";
    const count=(w,mode)=>data[w.id]?.[mode==="day"?"day":"total"]??null;
    function sort(rows,mode,searching){
      rows.sort((a,b)=>{
        const x=count(a,mode),y=count(b,mode);
        if((x==null)!==(y==null))return x==null?1:-1;
        return (y-x) || (searching?0:a.name.localeCompare(b.name));
      });
    }
    async function refresh(update){
      if(typeof window.fetch!=="function")return;
      try{
        const response=await fetch("/data/x-views.json",{cache:"no-store"});
        if(!response.ok)return;
        const body=await response.text();
        if(body===last)return;
        const parsed=JSON.parse(body);
        if(!parsed || typeof parsed!=="object")return;
        data=parsed;
        last=body;
        update();
      }catch{}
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
