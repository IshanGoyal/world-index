"use strict";
const sharp=require('sharp'),https=require('node:https');
const {urlFor,publicIP,resolveHost}=require('./capture.cjs');
const rows=[["c33678000d11",["https://dev1niscool.github.io/harvard-simulator/research/changes/yard-current.webp"]],["c986afa40a3a",["https://lsusimulator.com/og.jpg"],{"left":496,"top":118,"width":704,"height":396}],["eab63025112e",["https://github.com/user-attachments/assets/9886f9d8-bef0-4be7-8c1c-8cd163e42f3e"]],["48b6991ae2f2",["https://media.githubusercontent.com/media/linranff/GTA_SZ/main/docs/media/readme/street-walk-sunset.jpg","https://media.githubusercontent.com/media/linranff/GTA_SZ/main/docs/media/readme/binhai-night-drive.jpg"]],["f0af66485caf",["https://media.githubusercontent.com/media/anythingeverything556-blip/browser-flight-sim/main/docs/earthwing.gif"]],["437cab632505",[],null,"ShreyanshMisra/umass-simulator"],["4abc585884e2",[],null,"saahilshah178/georgiatech_simulator"],["86f7bc25fd5c",[],null,"rivkalipko/mitsimulator"],["fb658e6dbfd9",[],null,"akashrajeev/messenger-hometown"],["3c42880e6873",[],null,"esemati05/terp-days"],["8937f5d24ac7",[],null,"11thandRagde/forever-to-thee"],["92d817bc7fed",[],null,null,"https://bostonu.vercel.app/"],["d5c6380281f6",[],null,null,"https://mitsimulator.vercel.app/"]], origins=new Map();
const originals=new Set(rows.flatMap(row=>row[1]));
async function get(url,limit,type=''){
  let site;try{site=(originals.has(url)||/^https:\/\/(?:user-attachments|private-user-images)\.githubusercontent\.com\//.test(url))?new URL(url):urlFor(url)}catch{return}
  if(site.protocol!=="https:"||site.username||site.password||site.port)return;
  if(!origins.has(site.hostname))origins.set(site.hostname,resolveHost(site.hostname).catch(()=>null));
  const ip=((await origins.get(site.hostname))||"").split(" ")[2];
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

async function scan([id,links,crop,repo,page]){
 let n=0,candidates=[];
 if(repo){
   let paths=[];
   try {
     const data=await get("https://data.jsdelivr.com/v1/package/gh/"+repo+"@main/flat",1400000);
     const info=JSON.parse(data.toString());
     paths=info.files.filter(f=>f.size<7000000&&f.size>22000&&/^\/[a-zA-Z0-9_\/ .-]+\.(png|jpe?g|webp)$/i.test(f.name)&&!f.name.includes('..')&&/(screen|gameplay|shot|preview|capture|in-game|showcase|trailer|demo|gallery|hero|playtest)/i.test(f.name)).slice(0,4).map(f=>f.name);
   }catch{}
   for(let path of paths)links.push("https://cdn.jsdelivr.net/gh/"+repo+"@main"+encodeURI(path));
 }
 if(page){
   const html=(await get(page,1300000,"html"))?.toString()||"";
   for(let f of html.matchAll(/["']([^"'<> ]{1,200}\.(?:jpg|jpeg|webp|png))(?:\?[^"']*)?["']/gi)){
     let u;try{u=urlFor(new URL(f[1],page).href)}catch{continue}
     if(u.origin!==new URL(page).origin||/(logo|favico|apple-touch|icon-|flag-)/i.test(u.pathname)||!/^\/[a-zA-Z0-9._/%-]+$/.test(u.pathname))continue;
     if(!links.includes(u.href))links.push(u.href);
   }
 }
 console.log("COUNT",id,links.length);
 for(let [i,src] of links.slice(0,4).entries()){
   const type=crop?"creator-crop":"creator-image";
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
