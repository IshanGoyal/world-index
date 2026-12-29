"use strict";
const fs=require("node:fs"),{urlFor}=require("../scripts/capture.cjs");
const user="CCvysvwubwi",id="2137552480514998388";
async function get(author,post) {
 if(!/^\w{1,15}$/.test(author)||!/^\d{16,20}$/.test(post))return;
 const r=await fetch("https://api.fxtwitter.com/"+author+"/status/"+post,{redirect:"error",signal:AbortSignal.timeout(15000),credentials:"omit"});
 if(!r.ok){console.log("POST_RESPONSE",r.status);return}
 const t=(await r.json()).tweet;
 if(t?.id!==post||t.author.screen_name.toLowerCase()!==author.toLowerCase())return;
 return t;
}
(async()=>{
 const t=await get(user,id);
 if(!t)return;
 const rows=[t];
 if(t.replying_to?.toLowerCase()===user.toLowerCase()&&t.replying_to_status)rows.push(await get(user,t.replying_to_status));
 if(t.quote?.author?.screen_name)rows.push(t.quote);
 const links=new Set();
 for(const item of rows.filter(Boolean)){
  console.log("POST_DATA",JSON.stringify({author:item.author.screen_name,name:item.author.name,url:item.url,text:item.text.slice(0,1800),at:new Date().toISOString(),views:item.views,likes:item.likes,website:item.author.website?.url,reply:item.replying_to,replyTo:item.replying_to_status,card:item.external?.url||item.article?.url}));
  if(item.author.screen_name.toLowerCase()!==user.toLowerCase())continue;
  for(const a of item.text.match(/https:\/\/[^\s<>"']+/g)||[]){
   try {
    const u=urlFor(a.replace(/[.,，。)）!！]+$/g,""));
    if(/(^|\.)(?:t\.co|x\.com|twitter\.com|youtube\.com|youtu\.be|github\.com|tabtourist\.com)$/.test(u.hostname)||[...u.searchParams.keys()].some(k=>!/^(lang|v|utm_source|utm_medium|utm_campaign|ref|game|id)$/.test(k)))continue;
    if(links.size<3)links.add(u.href);
   }catch{}
  }
 }
 if(links.size)fs.writeFileSync("review/launch.txt",[...links].join("\n"));
})().catch(e=>{console.error("POST_CHECK",e.name);process.exitCode=1});