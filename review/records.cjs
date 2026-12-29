const batch=require("./candidates-dec27.json").filter((g,i)=>i%9===Number(process.env.SHARD));
(async()=>{
if(process.env.DEVICE==="desktop") for(const g of batch)try{
 if(![12,19,25].includes(g.i))continue;g.status=({12:"2136938453267066948",19:"2137023434551115813",25:"2137191670772797741"})[g.i];
 let r=await fetch("https://api.fxtwitter.com/"+g.user+"/status/"+g.status,{redirect:"error",credentials:"omit",signal:AbortSignal.timeout(8000)});
 let t=(await r.json()).tweet;if(t.id!==g.status||t.author.screen_name.toLowerCase()!==g.user.toLowerCase())continue;
 console.log("CREDIT",JSON.stringify({i:g.i,author:t.author.screen_name,name:t.author.name,url:t.url,site:t.author.website?.url,text:t.text.slice(0,950),card:t.external?.url,at:new Date().toISOString(),views:t.views,quote:t.quote&&[t.quote.author?.screen_name,t.quote.text?.slice(0,256),t.quote.url],parent:t.replying_to_status,target:t.replying_to}));
}catch{}
for(const g of batch)try{
 if(![0,9,10,11,12,16,28,38,42].includes(g.i))continue;
 const r=await fetch(g.url,{redirect:"manual",signal:AbortSignal.timeout(8500)});
 const h={i:g.i,code:r.status,loc:r.headers.get("location"),policy:r.headers.get("x-frame-options")||r.headers.get("content-security-policy")?.match(/frame-ancestors[^;]+/)?.[0]};
 if(r.ok&&r.headers.get("content-type")?.includes("text/html")){
 const reader=r.body.getReader();let s="";while(s.length<270000){const p=await reader.read();if(p.done)break;s+=Buffer.from(p.value).toString()}reader.cancel().catch(()=>{});
 h.title=s.match(/<title[^>]*>([^<]{1,170})/i)?.[1]?.trim();
 h.tags=[...s.matchAll(/<meta[^>]*(?:name|property)=["'](?:author|description|og:title|twitter:creator)["'][^>]*content=["']([^"']{1,250})/ig)].map(m=>m[1]).slice(0,4);
 h.links=[...s.matchAll(/<a\s[^>]*href=["']([^"']+)["']/gi)].map(m=>m[1]).filter(x=>!/[?&]/.test(x)&&x.length<135).slice(0,18);
 h.credits=[...new Set([...s.matchAll(/https:\/\/(?:[\w-]+\.)?(?:x\.com|github\.com|twitter\.com|linkedin\.com|instagram\.com)\/[\w./-]+/ig)].map(m=>m[0]))].slice(0,6);
 }
 console.log("SITE",JSON.stringify(h))
}catch{console.log("SITE",JSON.stringify({i:g.i,error:true}))}
})();