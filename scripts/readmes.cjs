"use strict";
const {publicCatalog,retired}=require("./world-export.cjs");
const {worlds}=require("./world-links.cjs").worldLinks(publicCatalog(),retired);
const views=require("../data/x-views.json"), models=require("../src/models.js");
const out=(tag,item)=>console.log(tag,JSON.stringify(item).replaceAll("::","--"));
const queue=worlds.filter(w=>/^https:\/\/github.com\/[\w.-]+\/[\w.-]+\/?$/.test(w.repo)&&(!models.label(w)||!views[w.id]||!w.summary));
async function check(w){
 const repo=w.repo.replace(/\/$/,"").split("/").slice(-2).join("/");
 for(const name of ["README.md","readme.md"]){
  try{
   let u="https://raw.githubusercontent.com/"+repo+"/HEAD/"+name;
   const r=await fetch(u,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(8500)});
   if(!r.ok)continue;if(Number(r.headers.get("content-length"))>800000)break;
   const body=(await r.text()).slice(0,200000);
   const lines=body.split(/\n/).filter(t=>/(?:gpt[- ]?\d|astra|claude|gemini|sonnet|fable|opus|codex|https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/)/i.test(t)&&!/(?:key|password|secret|bearer|token)[\s\-_:=]/i.test(t)).slice(0,8).map(t=>t.trim().slice(0,290));
   const links=[...new Set(body.match(/https:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+/gi)||[])].slice(0,12);
   out("SOURCE",{id:w.id,repo,name,lines,links});return;
  }catch{}
 }
 out("UNREAD",{id:w.id});
}
(async()=>{for(const w of queue){await check(w);await new Promise(r=>setTimeout(r,260))}})();
