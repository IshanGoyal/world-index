"use strict";
const sharp=require("sharp"),{urlFor}=require("../scripts/capture.cjs");
const rows=require("./final-sources.json");
const parts=Number(process.env.GROUP);
const pull=async(url,opts={})=>fetch(url,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(9500),...opts});
async function card(i,source,ref,site){
 try{
 const url=new URL(ref,site);if(url.protocol!=="https:"||url.username||url.password||url.port||url.search.length>100||!(url.host==="pbs.twimg.com"||site&&url.origin===new URL(site).origin)||!(/\.(png|jpe?g|webp)$/i.test(url.pathname)))return;
 const r=await pull(url);if(!r.ok||!/^image\//.test(r.headers.get("content-type"))||Number(r.headers.get("content-length"))>7800000)return;
 const body=Buffer.from(await r.arrayBuffer());if(body.length>7800000)return;
 const p=sharp(body,{limitInputPixels:30000000}),meta=await p.metadata();if(meta.width<360||meta.height<200)return;
 const data=(await p.resize(480,270,{fit:'cover'}).webp({quality:76}).toBuffer()).toString("base64").match(/.{1,7000}/g);
 console.log("COVER",i,source,url.origin+url.pathname);
 data.forEach((d,j)=>console.log("PHOTO",i,source,j,data.length,d))
 }catch{}
}
async function yc(){
 const base="https://astra-games.ycombinator.com";
 const get=async(name,args)=>{const r=await pull(base+"/mcp/public",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json, text/event-stream"},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})});let s=await r.text();if(s.includes("data: {"))s=s.split("data: ").pop().split("\n")[0];let b=JSON.parse(s).result;return b.structuredContent||JSON.parse(b.content[0].text)};
 let cursor;
 for(let n=0;n<22;n++){
 let b=await get("list_games",{sort:"hot",...(cursor?{cursor}:{})}),games=b.games||b.results||b.items||[];
 if(!n)console.log("FORMAT",Object.keys(b),Object.keys(games[0]||{}));
 for(const g of games){
 const s=JSON.stringify(g);
 if(!/bobsleigh|enfpdev|Jaeil Roh|kestrel sound|crosswind-kestrel|little z[üu]rich|webgpu.*squirrel|vibex.games|endlessroad-alps|wait for me|jumping.spider|rapid tide|NekDenis|Buildwahab/i.test(s))continue;
 const details={};for(const [k,v] of Object.entries(g))if(/^(id|url|slug|title|name|description|maker|author|creator|play_url|game_url|permalink|external_url|project_url|page_url|link|type|kind|source_url|share_url)$/i.test(k))details[k]=v;
 console.log("YC_MATCH",JSON.stringify(details).slice(0,990))
 }
 if(!b.next_cursor||b.next_cursor===cursor)break;cursor=b.next_cursor;
 await new Promise(r=>setTimeout(r,330))
 }
}
(async()=>{
if(parts===0)await yc().catch(e=>console.log("YC_FAIL",e.name));
for(let g of rows.filter(g=>g.i%4===parts)){
 const i=g.i;
 if(g.status)try{
 let t=(await (await pull("https://api.fxtwitter.com/"+g.user+"/status/"+g.status)).json()).tweet;
 if(t?.id===g.status&&t.author.screen_name.toLowerCase()===g.user.toLowerCase()){
 if([9,12,14,15,19].includes(i))console.log("ALT",JSON.stringify({i,author:t.author.screen_name,name:t.author.name,url:t.url,text:t.text.slice(0,570),at:new Date().toISOString(),views:t.views,site:t.author.website?.url}));
 const media=t.media?.all?.[0];let u=media?.thumbnail_url||media?.url;
 if(u)await card(i,"post",u)
 }}catch{}
 try{
 const r=await pull(urlFor(g.url)); if(!r.ok){console.log("ORIGIN",i,r.status);continue}
 const h=(await r.text()).slice(0,620000);
 let hrefs=[...h.matchAll(/https:\/\/(?:x\.com|twitter\.com|github.com|(?:www\.)?ycombinator.com|astra-games.ycombinator.com|www\.vibex\.games)\/[\w.\/-]+/gi)].map(m=>m[0]).slice(0,5);
 const tags=[...h.matchAll(/<meta[^>]+(?:og:image|twitter:image)[^>]*>/ig)].map(m=>m[0].match(/content=["']([^"']+)/)?.[1]).filter(Boolean);
 console.log("ORIGIN",i,JSON.stringify({title:h.match(/<title[^>]*>(.{1,135}?)<\/title>/i)?.[1],hrefs,mentions:h.match(/.{0,33}(?:buildwahab|Jaeil Roh|@_edgarcosta|\bENFPDEV\b|@NekDenis|@sunggatalimbet|creator:|game by|made by|created by).{0,64}/ig)?.slice(0,4),embed:i===42?h.match(/<iframe[^>]+src=["'](https?:\/\/[^?"']+)/i)?.[1]:null}).slice(0,680));
 if(tags[0])await card(i,"site",tags[0],g.url)
 }catch{console.log("ORIGIN",i,"unresolved")}
}
})();