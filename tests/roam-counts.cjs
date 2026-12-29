"use strict";
const {lookup,limited}=require("../scripts/x-daily.cjs");
const rows=require("./roam-targets.json");
const pause=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
 let fail=0;
 for(const w of rows){
  if(!w.post)continue;
  let match=false,author=false,likes=null;
  let count=await lookup(w.post,async(u,opts)=>{
   let res=await fetch(u,opts);
   if(res.ok&&Number(res.headers.get("content-length"))<2000000){
    let t=(await res.clone().json()).tweet;
    if(t?.id===w.post.split("/").pop()){
     author=t.author?.screen_name?.toLowerCase()===w.post.split('/')[3].toLowerCase();
     likes=t.likes;
     match=(t.text||"").toLowerCase().includes(w.url.toLowerCase().replace(/^https:\/\/(www\.)?/,'').replace(/\/$/,''));
    }
   }
   return res;
  }).catch(()=>null);
  if(count===limited)break;
  console.log("VIEWS",JSON.stringify([w.i,w.post.split('/').pop(),author,match,count,likes,Date.now()]));
  fail=author?0:fail+1;if(fail>=8)break;await pause(800);
 }
})();
