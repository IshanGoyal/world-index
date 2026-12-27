"use strict";
const sharp=require("sharp")
const rows=[["eab63025112e",["https://github.com/user-attachments/assets/9886f9d8-bef0-4be7-8c1c-8cd163e42f3e"]],["48b6991ae2f2",["https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/street-walk-sunset.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/binhai-night-drive.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/futian-axis-day.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/luohu-night.jpg"]],["f0af66485caf",["https://raw.githubusercontent.com/anythingeverything556-blip/browser-flight-sim/HEAD/docs/earthwing.gif"]],["bc91752b9ee5",["https://raw.githubusercontent.com/silasedel/gta/HEAD/docs/v2/plan/feedback_nov17_am/shot_01.webp","https://raw.githubusercontent.com/silasedel/gta/HEAD/docs/v2/plan/feedback_nov17_am/shot_02.webp"]],["1c9d90627c10",["https://raw.githubusercontent.com/Moh4696/cold-smoke/HEAD/docs/ride.jpg","https://raw.githubusercontent.com/Moh4696/cold-smoke/HEAD/docs/ride.jpg"]]];
const raw="https://raw.githubusercontent.com/";
const github="https://github.com/";
const imagePath=/\.(webp|png|jpe?g|gif)(?:$|[?#])/i;
const marker=/(?:shot|gameplay|game-play|cover|preview|scene|social|demo|banner|^og(?:[-_.]|$)|open[-_]?graph|og[-_]?image|screen|thumbnail)/i;
async function get(url,limit){
  if(!url.startsWith(raw)&&!url.startsWith(github+"user-attachments/assets/")&&!url.startsWith("https://api.github.com/repos/"))return;
  try{
    let response=await fetch(url,{redirect:"manual",headers:{"user-agent":"TabTourist/DirectoryPreviewReview"},signal:AbortSignal.timeout(8500)});
    if(response.status===302 && url.startsWith(github+"user-attachments/assets/")){
       const next=new URL(response.headers.get("location"));
       await response.body?.cancel();
       if(next.origin!=="https://user-attachments.githubusercontent.com"||next.username||next.password)return;
       response=await fetch(next,{redirect:"manual",headers:{"user-agent":"TabTourist/DirectoryPreviewReview"},signal:AbortSignal.timeout(8500)});
    }
    if(!response.ok||+response.headers.get("content-length")>limit){await response.body?.cancel();return;}
    const chunks=[];let bytes=0;
    for await(const x of response.body){
      if((bytes+=x.length)>limit)return;
      chunks.push(x);
    }
    return Buffer.concat(chunks);
  }catch{}
}
async function scan([id,links]){
 let n=0,candidates=[];
 for(let [i,src] of links.entries()){
   const type="creator-image";
   let bytes=await get(src,src.endsWith(".gif")?18000000:7500000);if(!bytes)continue;
   if(!(["GIF8","RIFF"].includes(bytes.toString("ascii",0,4)) || bytes[0]===255&&bytes[1]===216 || bytes[0]===137&&bytes[1]===80))continue;
   try{
     const img=sharp(bytes,{limitInputPixels:18000000,pages:1});
     const meta=await img.metadata();
     if(!["jpeg","png","webp","gif"].includes(meta.format)||meta.width<470||meta.height<255||meta.width/meta.height<1.05||meta.width/meta.height>3)continue;
     if(id==="bc91752b9ee5"&&meta.width===2000&&meta.height===1125)img.extract({left:112,top:122,width:1776,height:999});
     if(id==="1c9d90627c10"&&meta.width===1928&&meta.height===1088)img.extract({left:i?0:968,top:i?0:548,width:960,height:540});
     const webp=await img.resize(480,270,{fit:"cover"}).webp({quality:86}).toBuffer();
     if(webp.length<3000||webp.length>100000)continue;
     candidates.push({src,type,w:meta.width,h:meta.height,bytes:webp.length});
     let b64=webp.toString("base64");
     for(let i=0;i<b64.length;i+=5500)console.log((n?"ALT"+n:"SRC")+"-"+id+" "+b64.slice(i,i+5500));
     if(++n===4)break;
   }catch{}
 }
 console.log("FOUND",JSON.stringify({id,readme:true,treeOK:false,count:links.length,candidates}));
}
async function worker(){while(rows.length)await scan(rows.shift())}
Promise.all(Array.from({length:4},worker)).catch(e=>{console.error("scan error");process.exitCode=1})
