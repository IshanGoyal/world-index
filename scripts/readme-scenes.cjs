"use strict";
const sharp=require('sharp'),https=require('node:https');
const {urlFor,publicIP,resolveHost}=require('./capture.cjs');
const rows=[["ef0cb26f7dcc",["https://cadde2027.com/share-kadikoy.jpg"],{"left":195,"top":141,"width":800,"height":450}],["30d3baf2251b",["https://game.xbuding.com/hong-kong-simulator.jpg?v=gangta-1"],{"left":498,"top":70,"width":688,"height":387}],["d9492cefea67",["https://kereta-malam-2336.airyoasis16384.chatgpt.site/social/kereta-malam.jpg"],{"left":575,"top":160,"width":704,"height":396}],["6b5ba14a343e",["https://amsterdamschaatsen.com/share.jpg"],{"left":195,"top":189,"width":768,"height":432}],["3d8907314057",["https://gtldn.uk/og.jpg"],{"left":18,"top":68,"width":704,"height":396}],["2abf13f24137",["https://dream.hello.cx/lune-share.jpg"],{"left":465,"top":57,"width":720,"height":405}],["3ea94ee0c02b",["https://groundswell.tinycode.ai/preview.jpg"],{"left":98,"top":184,"width":784,"height":441}],["a549f4bad4f4",["https://cinderwake.io/og-image.jpg"],{"left":230,"top":0,"width":688,"height":387}],["84aece4c4e21",["https://coldtires.com/card.jpg"],{"left":441,"top":154,"width":752,"height":423}],["4c3ccc42438a",["https://docking-mission.pages.dev/img/share/preview.jpg"],{"left":494,"top":176,"width":688,"height":387}],["b5e280361b5d",["https://remix.gg/g/marea/share-card?v=76gebo"],{"left":561,"top":95,"width":544,"height":306}],["b6366e7abcc4",["https://raw.githubusercontent.com/mazarzycki/murcia3d/HEAD/game/public/preview.jpg"],{"left":480,"top":202,"width":720,"height":405}],["20dba7c3101d",["https://raw.githubusercontent.com/SiddhanthKapoor/kanpur-game/HEAD/ui/preview.jpg"],{"left":214,"top":268,"width":640,"height":360}],["eab63025112e",["https://github.com/user-attachments/assets/9886f9d8-bef0-4be7-8c1c-8cd163e42f3e"]],["48b6991ae2f2",["https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/street-walk-sunset.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/binhai-night-drive.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/futian-axis-day.jpg","https://raw.githubusercontent.com/linranff/GTA_SZ/HEAD/docs/media/readme/luohu-night.jpg"]],["f0af66485caf",["https://raw.githubusercontent.com/anythingeverything556-blip/browser-flight-sim/HEAD/docs/earthwing.gif"]],["dc991e438cf8",[],null,"https://hectorvfx.itch.io/monster-climb"],["b5c707cf9a4e",[],null,"https://0xamargheriti.itch.io/avalanche-resort-2027"],["cdf21f3c5179",[],null,"https://ainthropos.itch.io/havoc-city"],["4dd2d9474f20",[],null,"https://psycho-dvrk.itch.io/leviatan"],["2c94c25555b4",[],null,"https://weskergs.itch.io/beat-the-clock"]], origins=new Map();
async function get(url,limit,type=''){
  let site;try{site=urlFor(url)}catch{return}
  if(!origins.has(site.hostname))origins.set(site.hostname,resolveHost(site.hostname));
  const ip=(await origins.get(site.hostname)).split(" ")[2];
  if(!ip||!publicIP(ip))return;
  return new Promise(resolve=>{
    const req=https.get(site,{family:4,agent:false,lookup:(_host,_options,done)=>done(null,ip,4),
      headers:{"User-Agent":"TabTourist-DirectoryReview/1.0 (+https://tabtourist.com/)",Accept:type==="html"?"text/html":"image/webp,image/png,image/jpeg"},
      signal:AbortSignal.timeout(6500)
    },res=>{
      if(res.statusCode>=300&&res.statusCode<400&&site.hostname==="github.com"&&site.pathname.startsWith("/user-attachments/assets/")){
        res.destroy();let next;
        try{next=new URL(res.headers.location)}catch{return resolve()}
        if(!["user-attachments.githubusercontent.com","private-user-images.githubusercontent.com"].includes(next.hostname)||next.protocol!=="https:"||next.username||next.password||next.port)return resolve();
        return resolve(get(next.href,limit,type))
      }
      if(res.statusCode!==200||+res.headers['content-length']>limit){res.destroy();resolve();return}
      const chunks=[];let size=0;
      res.on('error',()=>resolve());
      res.on('data',x=>{
        size+=x.length;
        if(size>limit){res.destroy();resolve();return}
        chunks.push(x);
      });
      res.on('end',()=>resolve(Buffer.concat(chunks)));
    });
    req.on('error',()=>resolve());
  });
}

async function scan([id,links,crop,itch]){
 let n=0,candidates=[];
 if(itch){
   let page=(await get(itch,900000,'html'))?.toString()||"";
   for(let m of page.matchAll(/https:\/\/img\.itch\.zone\/aW1[a-zA-Z0-9_-]{4,120}={0,2}\/(?:original|[0-9]{3,4}x[0-9]*)\/[a-zA-Z0-9%+._-]+\.(?:png|jpg|jpeg|gif|webp)/gi)){
     if(!links.includes(m[0]))links.push(m[0])
   }
   console.log("GALLERY",id,JSON.stringify(links.slice(0,12)));
 }
 for(let [i,src] of links.slice(0,8).entries()){
   const type=itch?"creator-gallery":crop?"creator-crop":"creator-image";
   let bytes=await get(src,src.endsWith(".gif")?23000000:7500000);
   if(!bytes){console.log("unavailable",id,i);continue}
   if(!(["GIF8","RIFF"].includes(bytes.toString("ascii",0,4)) || bytes[0]===255&&bytes[1]===216 || bytes[0]===137&&bytes[1]===80))continue;
   try{
     const img=sharp(bytes,{limitInputPixels:18000000,pages:1});
     const meta=await img.metadata();
     console.log("size",id,i,meta.width,meta.height);
     if(!["jpeg","png","webp","gif"].includes(meta.format)||meta.width<395||meta.height<210||meta.width/meta.height<1.05||meta.width/meta.height>3)continue;
     if(crop)img.extract(crop);
     const webp=await img.resize(480,270,{fit:"cover"}).webp({quality:86}).toBuffer();
     if(webp.length<3000||webp.length>100000)continue;
     candidates.push({src,type,crop,w:meta.width,h:meta.height,bytes:webp.length});
     let b64=webp.toString("base64");
     for(let i=0;i<b64.length;i+=5500)console.log((n?"ALT"+n:"SRC")+"-"+id+" "+b64.slice(i,i+5500));
     if(++n===4)break;
   }catch{}
 }
 console.log("FOUND",JSON.stringify({id,readme:true,treeOK:false,count:links.length,candidates}));
}
async function worker(){while(rows.length)await scan(rows.shift())}
Promise.all(Array.from({length:4},worker)).catch(e=>{console.error("scan error");process.exitCode=1})
