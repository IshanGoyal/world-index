"use strict";
const fs=require("node:fs"),sharp=require("sharp");
const art=require("../play/art.js"),owned=require("../src/hosted-list.js");
const {parseCatalog}=require("./capture.cjs");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const worlds=catalog.worlds.filter(w=>!art.path(w,catalog.featured)&& !/^[0-9a-m]/i.test(w.name)&&!owned.some(c=>c.id===w.id)&&/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(w.repo||""));
const target=worlds.filter((w,i)=>i%2===Number(process.argv[2]));
const domains=new Set(["api.github.com","raw.githubusercontent.com","github.com","user-images.githubusercontent.com","private-user-images.githubusercontent.com","objects.githubusercontent.com"]);
const MAX=8000000;
async function get(url,cap,hop=0){
 const u=new URL(url);
 if(u.protocol!=="https:"||u.username||u.password||u.port||!domains.has(u.hostname)||hop>3)throw Error();
 if(u.hostname==="github.com"&&!/^\/user-attachments\/assets\/[0-9a-f-]+$/.test(u.pathname))throw Error();
 const res=await fetch(u,{redirect:"manual",signal:AbortSignal.timeout(9000),headers:{"user-agent":"TabTouristReview/1.0 (+https://tabtourist.com)"}});
 if(res.status>=300&&res.status<400){await res.body?.cancel();return get(res.headers.get("location"),cap,hop+1)}
 if(!res.ok || +res.headers.get("content-length")>cap){await res.body?.cancel();throw Error()}
 const data=[];let n=0;
 for await(const chunk of res.body){n+=chunk.length;if(n>cap)throw Error();data.push(chunk)}
 return Buffer.concat(data);
}
const valid=/\.(?:webp|png|jpe?g|gif|avif)$/i;
async function scan(w){
 const repo=w.repo.slice(19),origin="https://raw.githubusercontent.com/"+repo+"/HEAD/";
 const paths=new Map();
 function candidate(path,score=0){
  try{
   path=path.replaceAll("&amp;","&").trim();
   if(path.includes("?")||path.includes("#")||path.length>350)return;
   if(path.startsWith(w.repo+"/"))path=path.replace(w.repo+"/","https://raw.githubusercontent.com/"+repo+"/").replace(/\/(blob|raw)\//,"/");
   const u=new URL(path.replace(/^\/(?!\/)/,""),origin);
   if(!domains.has(u.hostname)||u.protocol!=="https:"||u.port||u.username||u.password)return;
   const allowed=(u.hostname==="raw.githubusercontent.com"&&u.pathname.toLowerCase().startsWith("/"+repo.toLowerCase()+"/")&&valid.test(u.pathname))||
    (u.hostname==="user-images.githubusercontent.com"&&valid.test(u.pathname))||
    (u.hostname==="github.com"&&/^\/user-attachments\/assets\/[0-9a-f-]+$/.test(u.pathname));
   if(!allowed|| /(?:icon|logo|badge|favicon|avatar|sponsor|profile|license|sprite|button|diagram|build-status|controls|texture)/i.test(u.pathname))return;
   const weight=score+(/gameplay|screenshot|screen-shot|in-game|preview|screencap|capture|快照|截图|demonstration/.test(path.toLowerCase())?30:0);
   paths.set(u.href,Math.max(weight,paths.get(u.href)||0));
  }catch{}
 }
 let md="",tree=[];
 try{md=(await get(origin+"README.md",240000)).toString()}catch{}
 if(!md)try{md=(await get(origin+"readme.md",240000)).toString()}catch{}
 for(const m of md.matchAll(/!\[[^\]]*\]\(\s*<?([^>\n)]+)>?\s*\)|<(?:img|source)\s+[^>]*?(?:src|srcset)=["']([^"']+)["']|^ *\[[^\]]+\]:\s*(\S+)/gim)){
  candidate((m[1]||m[2]||m[3]).split(' "')[0],60);
 }
 try{tree=JSON.parse(await get("https://api.github.com/repos/"+repo+"/git/trees/HEAD?recursive=1",2000000)).tree||[]}catch{}
 for(const f of tree){
  if(f.type!=="blob"||!valid.test(f.path)||f.size<18000||f.size>MAX||/(?:node_modules|vendor|private|credentials|\/tiles\/|\/models\/)/i.test(f.path))continue;
  if(/(screen|gameplay|preview|screens|截[图屏]|readme|splash|demo|teaser|social|open[-_]?graph|(?:^|[/_-])og(?:\W|_)|thumbnail|(?:^|\/)shot|cover|banner|capture|in[-_]game|showcase|game[-_]view|hero|poster|\/docs\/images\/)/i.test(f.path))candidate(f.path,15);
 }
 const results=[];
 for(const [url] of [...paths].sort((a,b)=>b[1]-a[1]).slice(0,8)){
  if(results.length>=3)break;
  try{
   const buf=await get(url,MAX);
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
 console.log("PROBE",w.id,md.length,tree.length,paths.size,results.length);
 for(const [i,{url,raw}] of results.entries()){
  const key=(i?"ALT"+i:"SRC")+"-"+w.id;
  console.log("CREDIT",key,url);
  const data=raw.toString("base64");for(let k=0;k<data.length;k+=5000)console.log(key,data.slice(k,k+5000));
 }
}
async function worker(){while(target.length)await scan(target.shift())}
Promise.all([worker(),worker(),worker()]).catch(()=>{process.exitCode=1});
