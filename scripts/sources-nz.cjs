"use strict";
const fs=require("node:fs"),sharp=require("sharp"),https=require("node:https");
const art=require("../play/art.js"),owned=require("../src/hosted-list.js");
const {parseCatalog,urlFor,resolveHost,publicIP}=require("./capture.cjs");
const {unavailable}=require("../src/hosted.js");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const worlds=catalog.worlds.filter(w=>!art.path(w,catalog.featured)&& !/^[0-9a-m]/i.test(w.name)&&!owned.some(c=>c.id===w.id)&&!w.contentAdvisory&&!w.unconfirmed&&!w.interstitial&&!w.status&&!unavailable(w.url));
const target=worlds.filter((w,i)=>i%3===Number(process.argv[2]));
const max=7500000;
function allowed(url,site){
 const h=url.hostname;
 return url.origin===site.origin ||
  (site.hostname.endsWith(".itch.io")&&h==="img.itch.zone") ||
  (site.hostname==="playgama.com"&&h.endsWith(".playgama.com")) ||
  (site.hostname.replace(/^www\./,"")===h.replace(/^www\./,"")) ||
  (site.hostname.endsWith(".chatgpt.site")&&["cdn.oaistatic.com","cdn.openai.com"].includes(h));
}
async function get(url,site,cap,hop=0){
 let u=urlFor(url);
 if(!allowed(u,site)||hop>2)throw Error();
 const ip=(await resolveHost(u.hostname)).split(" ")[2];if(!ip||!publicIP(ip))throw Error();
 return await new Promise((resolve,reject)=>{
   const req=https.get(u,{agent:false,family:4,lookup:(_h,_opt,done)=>done(null,ip,4),signal:AbortSignal.timeout(7800),headers:{"User-Agent":"TabTourist-PreviewReview/1.0 (+https://tabtourist.com/)","Accept":"text/html,image/webp,image/png,image/jpeg,image/gif,*/*;q=0.3","Accept-Encoding":"identity"}},res=>{
     res.on("error",reject);
     if(res.statusCode>=300&&res.statusCode<400&&res.headers.location){
      res.destroy();try{const next=new URL(res.headers.location,u);get(next.href,site,cap,hop+1).then(resolve,reject)}catch{reject(Error())}return;
     }
     if(res.statusCode!==200||Number(res.headers["content-length"])>cap||res.headers["content-encoding"]&&!/identity/i.test(res.headers["content-encoding"])){res.destroy();reject(Error());return}
     const data=[];let n=0;
     res.on("data",b=>{n+=b.length;if(n>cap){res.destroy();reject(Error());return}data.push(b)});
     res.on("end",()=>resolve({data:Buffer.concat(data),url:u.href}));
   });
   req.on("error",reject);
 });
}
async function scan(w){
 const site=urlFor(w.url);
 const paths=new Map();
 function candidate(path,score=0){
   if(!path)return;
   try{
    const u=urlFor(new URL(path.replaceAll("&amp;","&").trim(),site).href);
    if(!allowed(u,site)||u.href.length>370||u.href===site.href||u.hash||/logo|favicon|avatar|icon[-._]|user-profile|\.svg$/i.test(u.pathname))return;
    for(const k of u.searchParams.keys())if(!["v","ver","w","h","width","height","quality","q","format","s","auto","fm","fit"].includes(k))return;
    paths.set(u.href,Math.max(score,paths.get(u.href)||0));
   }catch{}
 }
 const md=(await get(site.href,site,2500000)).data.toString();
 for(const tag of md.matchAll(/<(meta|a|img|link|source)\b[^>]{0,2500}>/gi)){
   const values={};for(const pair of tag[0].matchAll(/\b([a-zA-Z0-9:-]+)\s*=\s*(["'])(.*?)\2/g))values[pair[1].toLowerCase()]=pair[3];
   const lab=values.name||values.property||values.itemprop||"";
   if(/^(?:og:image(?::(?:url|secure_url))?|twitter:image(?::src)?|image)$/i.test(lab))candidate(values.content,50);
   if(values.rel==="image_src")candidate(values.href,45);
   const src=values["data-src"]||values.src||values.href;
   if(!src)continue;
   if(site.hostname.endsWith(".itch.io")&&src.includes("img.itch.zone")&&tag[1].toLowerCase()==="a"&&src.includes("/original/"))candidate(src,150);
   if(site.hostname.endsWith(".itch.io")&&src.includes("img.itch.zone")&&src.includes("/315x250%23/"))continue;
   if(site.hostname.endsWith(".itch.io")&&src.includes("img.itch.zone")&&tag[0].includes("screenshot"))candidate(src,80);
   if(/screenshot|screencap|game[-_ ]?(?:play|scene|screen|view)|demo[-_]|in[-_ ]game|scene[-_]|thumbnail|preview|capture|快照|截图/i.test(tag[0]))candidate(src,90);
 }
 for(const m of md.matchAll(/"(?:screenshot|screenshots|thumbnailUrl|ogImage|coverImageUrl)"\s*:\s*"([^"]{1,350})"/gi))candidate(m[1],78);
 const results=[];
 for(const [url] of [...paths].sort((a,b)=>b[1]-a[1]).slice(0,7)){
  if(results.length>=3)break;
  try{
   const buf=(await get(url,site,max)).data;

   if(!(buf.toString("hex",0,3)==="ffd8ff"||buf.toString("hex",0,8)==="89504e470d0a1a0a"||buf.toString("ascii",0,4)==="RIFF"||buf.toString("ascii",0,3)==="GIF"||buf.toString("ascii",4,8)==="ftyp"))continue;
   const config={limitInputPixels:18000000,failOn:"error"};
   const meta=await sharp(buf,config).metadata();
   if(!["png","jpeg","gif","webp","heif"].includes(meta.format)||meta.width<460||meta.height<250||meta.width<meta.height*1.08||meta.width>meta.height*2.55)continue;
   if(meta.pages>1&&meta.pages<=80)config.page=Math.floor(meta.pages/2);
   const raw=await sharp(buf,config).rotate().flatten({background:"#121722"}).resize(480,270,{position:"centre"}).webp({quality:83}).toBuffer();
   if(raw.length<1900||results.some(d=>d.raw.equals(raw)))continue;
   results.push({url,raw});
  }catch{}
 }
 console.log("PROBE",w.id,md.length,0,paths.size,results.length);
 for(const [i,{url,raw}] of results.entries()){
  const key=(i?"ALT"+i:"SRC")+"-"+w.id;
  console.log("CREDIT",key,url);
  const data=raw.toString("base64");for(let k=0;k<data.length;k+=5000)console.log(key,data.slice(k,k+5000));
 }
}
async function worker(){while(target.length){const w=target.shift();try{await scan(w)}catch{console.log("INCOMPLETE",w.id)}}}
Promise.all([worker(),worker(),worker()]).catch(()=>{process.exitCode=1});
