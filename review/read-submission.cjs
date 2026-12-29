"use strict";
const fs=require("node:fs"),{urlFor}=require("../scripts/capture.cjs");
const sources=[["M00000000net","2137091342950125634"],["AsobiLabWorks","2137505087778120138"],["amatsusae54","2137483754432258426"],["ep6cikD1Wd53952","2137203694420766735"],["alexmichael","2137231732944392269"],["givros","2137261596833665385"],["rami__maalouf","2137232249569280350"],["pvargasx","2137701737121362165"],["ironcarbs","2137837840578830344"]];
async function get(author,post) {
 if(!/^\w{1,15}$/.test(author)||!/^\d{16,20}$/.test(post))return;
 const r=await fetch("https://api.fxtwitter.com/"+author+"/status/"+post,{redirect:"error",signal:AbortSignal.timeout(15000),credentials:"omit"});
 if(!r.ok){console.log("POST_RESPONSE",r.status);return}
 const t=(await r.json()).tweet;
 if(t?.id!==post||t.author.screen_name.toLowerCase()!==author.toLowerCase())return;
 return t;
}
(async()=>{
 const links=new Set();for(const [user,id] of sources){
 const t=await get(user,id).catch(()=>null);
 if(!t)continue;
 const rows=[t];
 if(t.replying_to?.toLowerCase()===user.toLowerCase()&&t.replying_to_status)rows.push(await get(user,t.replying_to_status).catch(()=>null));
 if(t.quote?.author?.screen_name)rows.push(t.quote);
 for(const item of rows.filter(Boolean)){
  console.log("POST_DATA",JSON.stringify({author:item.author.screen_name,name:item.author.name,url:item.url,text:item.text.slice(0,1800),at:new Date().toISOString(),views:item.views,likes:item.likes,website:item.author.website?.url,reply:item.replying_to,replyTo:item.replying_to_status,card:item.external?.url||item.article?.url}));
  if(item.author.screen_name.toLowerCase()!==user.toLowerCase())continue;
  for(const a of (item.text+" "+(item.external?.url||"")).match(/https:\/\/[^\s<>"']+/g)||[]){
   try {
    const u=urlFor(a.replace(/[.,，。)）!！]+$/g,""));
    if(/(^|\.)(?:t\.co|x\.com|twitter\.com|youtube\.com|youtu\.be|github\.com|tabtourist\.com)$/.test(u.hostname)||[...u.searchParams.keys()].some(k=>!/^(lang|v|utm_source|utm_medium|utm_campaign|ref|game|id)$/.test(k)))continue;
    if(!["https://citywalk-shinjuku.pipedmyrrh32.chatgpt.site/","https://ykobashi.github.io/asobilab-mocks/rain-or-shine/","https://pita-koori.pages.dev/","https://okayama-sim.pages.dev/","https://kowloon-shift.friendlydisco2048.chatgpt.site/","https://givros-studio.fr/le-hameau-du-lac-d-orsa/","https://race.opencitystreets.com/","",""].includes(u.href)&&links.size<10){links.add(u.href);console.log("LAUNCH",u.origin+u.pathname);} 
   }catch{}
  }
 }
 const media=t.media?.all?.[0]||t.media?.videos?.[0]||t.media?.photos?.[0], thumb=media?.thumbnail_url||media?.url;
 console.log("POST_MEDIA",JSON.stringify({id,kind:media?.type,credit:t.author.name,description:t.author.description?.slice(0,300),thumb:thumb?.startsWith("https://pbs.twimg.com/")?thumb:undefined}));
 if(process.env.DEVICE==="desktop"&&thumb?.startsWith("https://pbs.twimg.com/"))try{
  const res=await fetch(thumb,{redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!res.ok||!/^image\//.test(res.headers.get('content-type'))||Number(res.headers.get('content-length'))>6500000)continue;
  const pic=Buffer.from(await res.arrayBuffer());if(pic.length>6500000)continue;
  const cover=await require("sharp")(pic,{limitInputPixels:25000000}).resize(480,270,{fit:"cover"}).webp({quality:78}).toBuffer();
  const pieces=cover.toString("base64").match(/.{1,6300}/g);
  pieces.forEach((s,i)=>console.log("CARD",id,i,pieces.length,s));
 }catch(e){console.log("CARD_FAIL",e.name)}
 }
 if(links.size)fs.writeFileSync("review/launch.txt",[...links].join("\n"));
})().catch(e=>{console.error("POST_CHECK",e.name);process.exitCode=1});
