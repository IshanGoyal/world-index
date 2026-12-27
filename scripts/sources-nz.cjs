"use strict";
const fs=require("node:fs"),sharp=require("sharp"),https=require("node:https");
const art=require("../play/art.js"),owned=require("../src/hosted-list.js");
const {parseCatalog,urlFor,resolveHost,publicIP}=require("./capture.cjs");
const {unavailable}=require("../src/hosted.js");
const catalog=parseCatalog(fs.readFileSync("data/catalog.js","utf8"));
const worlds=catalog.worlds.filter(w=>!art.path(w,catalog.featured)&& !/^[0-9a-m]/i.test(w.name)&&!owned.some(c=>c.id===w.id)&&!w.contentAdvisory&&!w.unconfirmed&&!w.interstitial&&!w.status&&!unavailable(w.url));
const review=[
 {
  "id": "b24f7f6331e4",
  "url": "https://sg3d.chazrt.com/share.jpg",
  "l": 0,
  "t": 0,
  "w": 334
 },
 {
  "id": "6c031e09e218",
  "url": "https://svrljig-auto-theft.comanjoni.workers.dev/og.jpg",
  "l": 93,
  "t": 94,
  "w": 295
 },
 {
  "id": "a0e8b648f33a",
  "url": "https://eduardocruz.com/_games/recife/og.jpg",
  "l": 110,
  "t": 2,
  "w": 287
 },
 {
  "id": "8d35c51cfe3f",
  "url": "https://dash122.github.io/ski_map/icons/og-image.jpg",
  "l": 100,
  "t": 27,
  "w": 307
 },
 {
  "id": "d9ab36daffa8",
  "url": "https://img.itch.zone/aW1hZ2UvNTQ3ODY0MS8zMzA5Mjk3NC5qcGc=/original/%2BS10xg.jpg",
  "l": 0,
  "t": 0,
  "w": 0
 },
 {
  "id": "1f2f511c6a02",
  "url": "https://sweetroam.com/social.jpg",
  "l": 193,
  "t": 65,
  "w": 282
 },
 {
  "id": "7d7d0ddbc003",
  "url": "https://saltspring.world/salt-spring-world.jpg",
  "l": 51,
  "t": 3,
  "w": 343
 },
 {
  "id": "e7d7c2c2d1cb",
  "url": "https://shibuya.kumodeck.app/og.png",
  "l": 28,
  "t": 37,
  "w": 410
 },
 {
  "id": "a651daac9d49",
  "url": "https://playkolkata.site/og.jpg",
  "l": 238,
  "t": 60,
  "w": 242
 },
 {
  "id": "6c4f82768b4d",
  "url": "https://supersim.raviolelabs.com/supersimulator.jpg",
  "l": 234,
  "t": 22,
  "w": 246
 },
 {
  "id": "e6d305b251ab",
  "url": "https://world-night-ride.pages.dev/assets/og-tp.jpg",
  "l": 224,
  "t": 74,
  "w": 248
 },
 {
  "id": "f59447f383d8",
  "url": "https://tokyodrift.mindblown.ai/thumb.webp",
  "l": 148,
  "t": 111,
  "w": 277
 },
 {
  "id": "4c25ec0d37bc",
  "url": "https://raw.githubusercontent.com/mkturkcan/valdrada/HEAD/docs/assets/figures/sensors.jpg",
  "l": 0,
  "t": 0,
  "w": 0
 },
 {
  "id": "452f0e5b8bbd",
  "url": "https://raw.githubusercontent.com/jsmith0475/Starwright/HEAD/media/shot-launch.jpg",
  "l": 0,
  "w": 0,
  "t": 0
 },
 {
  "id": "452f0e5b8bbd",
  "url": "https://raw.githubusercontent.com/jsmith0475/Starwright/HEAD/media/shot-moon.jpg",
  "l": 0,
  "w": 0,
  "t": 0
 },
 {
  "id": "452f0e5b8bbd",
  "url": "https://raw.githubusercontent.com/jsmith0475/Starwright/HEAD/media/shot-rover.jpg",
  "l": 0,
  "w": 0,
  "t": 0
 },
 {
  "id": "4c25ec0d37bc",
  "url": "https://raw.githubusercontent.com/mkturkcan/valdrada/HEAD/docs/assets/figures/gallery.jpg",
  "l": 0,
  "w": 0,
  "t": 0
 },
 {
  "id": "4d38cde4755d",
  "url": "https://raw.githubusercontent.com/12ants/terminalvelocity/HEAD/docs/sc4.jpg",
  "l": 0,
  "w": 0,
  "t": 0
 }
];
const target=worlds.filter(w=>review.some(x=>x.id===w.id)).filter((w,i)=>i%3===Number(process.argv[2]));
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
 const results=[];
 for(const {id,url,l,t,w:width} of review.filter(x=>x.id===w.id)){
    const u=urlFor(url);
    const site=urlFor(w.url);
    const repo=w.repo&&url.startsWith("https://raw.githubusercontent.com/"+w.repo.slice(19)+"/HEAD/");
    const buf=(await get(url,repo?u:site,max)).data;
    const config={limitInputPixels:18000000,failOn:"error"};
    const meta=await sharp(buf,config).metadata();
    if(!["png","jpeg","gif","webp","heif"].includes(meta.format)||meta.width<460||meta.height<250)continue;
    const scale=Math.min(meta.width/480,meta.height/270);
    const ox=(meta.width-480*scale)/2,oy=(meta.height-270*scale)/2;
    const cuts=[];
    if(width)cuts.push({left:Math.floor(l*scale+ox),top:Math.floor(t*scale+oy),width:Math.floor(width*scale),height:Math.floor(width*scale*9/16)});
    else if(/gallery.jpg|img.itch.zone|sensors.jpg/.test(url)){
      const cols=url.includes("sensors")?2:3,rows=url.includes("itch")?3:2;
      for(const [x,y] of url.includes("sensors")?[[0,0]]:url.includes("itch")?[[0,1],[1,1],[2,1]]:[[0,0],[2,0]]){
        const cw=meta.width/cols,ch=meta.height/rows;
        cuts.push({left:Math.round((x+.04)*cw),top:Math.round((y+.06)*ch),width:Math.round(cw*.92),height:Math.round(ch*.88)});
      }
    }else cuts.push({left:0,top:0,width:meta.width,height:meta.height});
    for(const cut of cuts){
      if(cut.width<400||cut.height<220)continue;
      const raw=await sharp(buf,config).extract(cut).resize(480,270,{position:"centre"}).webp({quality:84}).toBuffer();
      if(raw.length<1900)continue;
      results.push({url,raw});
    }
 }
 console.log("PROBE",w.id,results.length);
 for(const [i,{url,raw}] of results.entries()){
  const key=(i?"ALT"+i:"SRC")+"-"+w.id;
  console.log("CREDIT",key,url);
  const data=raw.toString("base64");for(let k=0;k<data.length;k+=5000)console.log(key,data.slice(k,k+5000));
 }
}
async function worker(){while(target.length){const w=target.shift();try{await scan(w)}catch{console.log("INCOMPLETE",w.id)}}}
Promise.all([worker(),worker(),worker()]).catch(()=>{process.exitCode=1});
