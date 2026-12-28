"use strict";
// Metadata inbox only. Never fetch a discovered destination, follow redirects,
// use credentials, grant player access, or count an index entry as a game pass.
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const project=path.resolve(__dirname,"..");
const {urlFor,parseCatalog,cdns}=require(path.join(project,"scripts/capture.cjs"));
const hosted=require(path.join(project,"src/hosted-list.js"));
const inbox=require("../review/candidates-dec27.json");
const inventory=parseCatalog(fs.readFileSync(path.join(project,"data/catalog.js"),"utf8")).worlds;
const roam="https://raw.githubusercontent.com/ivo/roamhere/main/worlds.json";
const cities="https://raw.githubusercontent.com/zz85/slop-cities/HEAD/README.md";
const catalogSource="https://github.com/ivo/roamhere/blob/main/worlds.json";
const citySource="https://github.com/zz85/slop-cities";
const github=/^https:\/\/github\.com\/[a-z\d][a-z\d-]{0,38}\/[\w.-]{1,100}$/i;
const tweet=/^https:\/\/x\.com\/\w{1,15}\/status\/[1-9]\d{12,19}$/i;
const urlKey=s=>s?.toLowerCase().replace(/^https:\/\/www\./,"https://").replace(/[?#].*$/,"").replace(/\/(?:index\.html?)?$/,"");
const fingerprint=s=>createHash("sha256").update(s).digest("hex").slice(0,12);
const label=(s,max=110)=>typeof s==="string"&&s.length<=max&&!/[\p{Cc}\p{Cf}<>]/u.test(s)&&!/(?:https?:\/\/|@[\w.-]+\.\w+)/i.test(s)?s.trim():"";
const unsuitable=/(?:\b(?:NSFW|adult|explicit|violent|violence|blood|gore|nude|nudity|porn|sex|drugs|casino|gambling|slot machine|airdrop|token sale|crypto|blockchain|NFT|sign in|log in|login|signup|download only|requires account)\b|18\+)/i;
const exploratory=/\b(?:walk(?:ing|able)?|cycle|cycling|bike|bicycle|fly|flying|drive|driving|free[- ]?roam|open[- ]?world|explor\w*|town|metropolis|island|city|village|flight|ocean|mountain|landscape|tour|world|campus)\b/i;
function launch(raw) {
  if(typeof raw!=="string"||raw.length>450||!/^https:\/\/[a-z\d.-]+(?:\/[\w.@~/-]*)?$/i.test(raw)||/\/\.{1,2}(?:\/|$)/.test(raw))return null;
  try{
    const u=urlFor(raw),h=u.hostname;
    if(!h.split(".").every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p)&&!p.startsWith("xn--")))return null;
    if(cdns.includes(h)||/(^|\.)(?:x\.com|t\.co|twitter\.com|facebook\.com|instagram\.com|tiktok\.com|discord\.(?:com|gg)|youtube\.com|youtu\.be|drive\.google\.com|docs\.google\.com|bit\.ly|tinyurl\.com|raw\.githack\.com|gitlab\.com|tabtourist\.com|world-index(?:-[\w-]+)?\.vercel\.app|roamhere\.org|localhost|onion|intranet|example|example\.(?:com|org|net)|nip\.io|sslip\.io|localtest\.me|ngrok(?:-free)?\.(?:app|io)|trycloudflare\.com|internal|corp|home|test|lan|invalid|arpa)$/i.test(h))return null;
    if(u.pathname.includes("//")||/\/(?:auth|api|callback|admin|login|login\.php|private|token|password|account|redirect|secret|download|oauth|logout|sign[-_]?in)(?:\/|$)|\.(?:zip|dmg|apk|tar|gz|exe|msi|pkg|pdf|mov|mp[34]|png|jpe?g|glb|gif|js|json|wasm|webp)$/i.test(u.pathname))return null;
    if(/(?:^|\.)itch\.io$/.test(h)&&!/^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+\/?$/.test(u.href))return null;
    return u.href;
  }catch{return null;}
}
function social(links){
  return (Array.isArray(links)?links:[]).map(x=>x?.url).find(x=>typeof x==="string"&&tweet.test(x))||null;
}
function coords(center){
  const a=center?.lat,b=center?.lon;
  return Number.isFinite(a)&&Math.abs(a)<=90&&Number.isFinite(b)&&Math.abs(b)<=180?[a,b]:null;
}
function fromRoam(rows){
  if(!Array.isArray(rows))throw Error("invalid index");
  return rows.flatMap(w=>{
    if(!w||!/^[-\w]{1,160}$/.test(w.id)||!w.checked||!/^\d{4}-\d\d-\d\d$/.test(w.checked)||
        !Number.isFinite(Date.parse(w.checked))||!coords(w.center)||!label(w.place)||!label(w.summary,330))return [];
    const links=Array.isArray(w.links)?w.links:[];
    const repo=[w.source?.url,...links.filter(x=>/ on GitHub$/i.test(x?.title||"")).map(x=>x.url)].find(s=>typeof s==="string"&&github.test(s));
    const authors=(Array.isArray(w.makers)?w.makers:[]).map(m=>label(m?.name)).filter(Boolean);
    const maker=authors[0]||repo?.split("/")[3];
    const tags=Array.isArray(w.tags)?w.tags.filter(t=>/^(walk|bike|drive|transit|boat|fly|missions|history|multiplayer)$/.test(t)):[];
    if(!tags.length&&!exploratory.test(w.summary))return [];
    return [{name:w.name,maker,place:w.place,description:w.summary,url:w.play,repo,post:social(links),tags,
      country:Array.isArray(w.country)?w.country.filter(c=>/^[A-Z]{2}$/.test(c)).join(", "):"",
      center:coords(w.center),source:catalogSource,sourceId:w.id,sourceChecked:w.checked,kind:label(w.kind),touch:null}];
  });
}
function fromCities(text){
  const rows=[];
  for(const line of text.split("\n")){
    const name=line.match(/^- \*\*([^*]{1,140})\*\*/)?.[1];
    const url=line.match(/\[Play\]\((https:\/\/[^ )]+)\)/)?.[1];
    const repo=line.match(/\[Source\]\((https:\/\/github\.com\/[^ )]+)\)/)?.[1];
    const post=line.match(/\[Tweet\]\((https:\/\/x\.com\/[^ )]+)\)/)?.[1];
    const maker=line.match(/- by \[([^\]]+)\]/)?.[1]||repo?.split("/")[3];
    const description=label(line.split(/- by \[[^\]]+\]\([^)]+\)\.\s*/)[1],330);
    if(!name||!url||!maker||(!repo&&!post))continue;
    const place=name.split(",")[0];
    rows.push({name,place,url,repo,post,maker,description:description||"Explore "+place+" in the browser.",
      source:citySource,tags:["city"],kind:"city",touch:null});
  }
  return rows;
}
function fromGithub(response){
  if(!Array.isArray(response.items))throw Error("invalid GitHub response");
  const items=[];
  for(const r of response.items){
    if(r.private!==false||r.archived!==false||r.disabled||r.fork||r.visibility!=="public"||
       !github.test(r.html_url)||r.html_url!=="https://github.com/"+r.full_name||
       r.full_name!==r.owner?.login+"/"+r.name||!r.homepage||!Number.isSafeInteger(r.stargazers_count)||r.stargazers_count<0)continue;
    const description=label(r.description,330);
    if(!exploratory.test(description)||/\b(?:tutorial|starter|template|examples?|framework|library|portfolio|infrastructure|clone|remake|recreation|SDK|engine for|collection of|curated|assets)\b/i.test(description))continue;
    items.push({name:r.name,maker:r.owner.login,description,url:r.homepage,repo:r.html_url,source:r.html_url,
      stars:r.stargazers_count,tags:Array.isArray(r.topics)?r.topics.filter(t=>/^[a-z0-9-]{1,35}$/.test(t)).slice(0,10):[],touch:null});
  }
  return items;
}
function fromItch(html,source){
  const items=[];
  for(const m of html.matchAll(/<a\b([^>]{1,1100})>([^<]{1,180})<\/a>/gi)){
    if(!/\bclass=["'][^"']*\bgame_link\b/i.test(m[1]))continue;
    const url=m[1].match(/\bhref=["'](https:\/\/([a-z0-9-]+)\.itch\.io\/[a-z0-9-]+)\/?["']/i);
    if(!url)continue;
    const name=m[2].replace(/&amp;/g,"&").replace(/&#0?39;|&apos;/g,"'");
    items.push({name,maker:url[2],url:url[1],description:"HTML5 exploration listing on itch.io.",source,
      tags:["exploration","3d"],kind:"itch-listing",touch:null});
  }
  return items;
}

function select(groups,{limit=300,existing=[...inventory,...hosted,...inbox]}={}){
  if(!Number.isSafeInteger(limit)||limit<1||limit>500)throw Error("Use an integer limit of 1–500");
  const rejected={invalid:0,screened:0,existing:0,duplicate:0,overLimit:0};
  const old=new Set(existing.flatMap(w=>[w.id,urlKey(w.url),urlKey(w.hostedUrl),urlKey(w.repo),urlKey(w.post)]).filter(Boolean));
  const unique=new Set(),pool=[];
  for(const group of groups){
    let accepted=0;
    for(const w of group.rows){
      const url=launch(w.url),name=label(w.name),maker=label(w.maker),place=label(w.place),description=label(w.description,330);
      const repo=github.test(w.repo)?w.repo:null,post=tweet.test(w.post)?w.post:null;
      if(!url||!name||!maker||!description||/^(?:uncredited|unknown|tbd|n\/a|anonymous|[-.]+)$/i.test(maker)){
        rejected.invalid++;continue;
      }
      if(unsuitable.test([name,description,url].join(" "))){rejected.screened++;continue;}
      const id=fingerprint(url),keys=[id,urlKey(url),urlKey(repo),urlKey(post)].filter(Boolean);
      if(keys.some(k=>old.has(k))){rejected.existing++;continue;}
      if(keys.some(k=>unique.has(k))){rejected.duplicate++;continue;}
      for(const k of keys)unique.add(k);
      const source=w.source,center=w.center||null,tags=w.tags;
      const candidate={id,name,maker,place,country:w.country||"",url,repo,post,source,
        ...(w.sourceId?{sourceId:w.sourceId,sourceChecked:w.sourceChecked}:{}),
        ...(Number.isInteger(w.stars)?{stars:w.stars}:{}),
        sources:[...new Set([repo,post,source].filter(Boolean))],center,description,summary:description,tags,touch:null,lead:true};
      // Prioritize reviewed destinations with several ways to explore.
      // Discovery priority is separate from the tour's random order.
      const priority=Number(!!center)*30+Number(!!w.sourceChecked)*15+Number(!!repo)*8+
        Number(!!post)*3+tags.filter(t=>/^(walk|drive|fly|bike|boat|transit)$/.test(t)).length*5+
        Number(tags.includes("walk"))*5-Number(tags.includes("multiplayer"))*8;
      pool.push({candidate,priority});
      accepted++;
    }
    group.accepted=accepted;
  }
  pool.sort((a,b)=>b.priority-a.priority||String(b.candidate.sourceChecked||"").localeCompare(a.candidate.sourceChecked||"")||
    a.candidate.id.localeCompare(b.candidate.id));
  rejected.overLimit=Math.max(0,pool.length-limit);
  return {candidates:pool.slice(0,limit).map(p=>p.candidate),rejected};
}
function feeds(){
  const list=[
    {key:"roamhere",url:roam,parse:s=>fromRoam(JSON.parse(s))},
    {key:"slop-cities",url:cities,parse:fromCities}
  ];
  for(const topic of ["threejs-game","webgl-game","browser-game"]){
    const query="topic:"+topic+" archived:false fork:false stars:>=25";
    const url="https://api.github.com/search/repositories?sort=updated&per_page=100&q="+encodeURIComponent(query);
    list.push({key:"github-"+topic,url,parse:s=>fromGithub(JSON.parse(s))});
  }
  for(const tag of ["exploration","open-world","walking-simulator"]){
    const url="https://itch.io/games/html5/tag-3d/tag-"+tag;
    list.push({key:"itch-"+tag,url,parse:s=>fromItch(s,url)});
  }
  return list;
}
// Every origin and path here is fixed by feeds(), never by an inbound URL.
// Bounded HTTPS metadata requests only. Never read tokens or user cookies.
async function readFeed(feed){
  const r=await fetch(feed.url,{method:"GET",credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",
    headers:{"User-Agent":"TabTourist-Public-Index/1.0",Accept:feed.key.startsWith("github-")?"application/vnd.github+json":"*/*"},
    signal:AbortSignal.timeout(12000)});
  if(r.status!==200||!r.body)throw Error("HTTP "+r.status);
  const chunks=[];let size=0;
  for await(const chunk of r.body){
    if((size+=chunk.length)>5*1024*1024)throw Error("Oversize feed");
    chunks.push(chunk);
  }
  if(!size)throw Error("Empty response");
  return new TextDecoder("utf-8",{fatal:true}).decode(Buffer.concat(chunks));
}
async function discover({limit=300,verify=false,offline=false,roamRows=null,cityReadme=null}={}){
  if(verify!==false)throw Error("Discovery does not contact game hosts. Use a separate sandboxed device audit.");
  if(offline&&!roamRows&&!cityReadme){
    const sources=[{key:"review",mode:"snapshot",status:"ok",rows:inbox}];
    const {candidates,rejected}=select(sources,{limit,existing:[...inventory,...hosted]});
    return {candidates,rejected,verified:false};
  }
  const groups=[];
  for(const feed of feeds()){
    const local=feed.key==="roamhere"&&roamRows!==null||feed.key==="slop-cities"&&cityReadme!==null;
    if(offline&&!local)continue;
    let rows=[],status="ok",reason;
    try{
      if(local&&feed.key==="roamhere")rows=fromRoam(roamRows);
      else if(local)rows=fromCities(cityReadme);
      else rows=feed.parse(await readFeed(feed));
      if(!rows.length){status="empty";reason="No attributable matches or format changed";}
    }catch(e){
      status="failed";reason=typeof e.message==="string"&&/^(HTTP \d{3}|Oversize feed|Empty response)$/.test(e.message)?e.message:"Unavailable or invalid feed";
    }
    groups.push({key:feed.key,source:feed.url,mode:local?"snapshot":"remote",status,reason,rows});
  }
  const result=select(groups,{limit,existing:[...inventory,...hosted,...inbox]});
  const sources=groups.map(({rows,...rest})=>({...rest,parsed:rows.length}));
  if(!groups.some(g=>g.status==="ok")||!result.candidates.length)throw Object.assign(Error("No fresh candidates. Check feeds and response formats."),{sources});
  return {...result,sources,verified:false};
}
if(require.main===module){
  const args=process.argv.slice(2),count=args.find(s=>s.startsWith("--limit="));
  discover({limit:count?Number(count.split("=")[1]):300,offline:args.includes("--offline")})
    .then(report=>process.stdout.write(JSON.stringify(report,null,2)+"\n"))
    .catch(e=>{console.error(e.message,JSON.stringify(e.sources||[]));process.exitCode=1;});
}
module.exports={discover,select,launch,fromRoam,fromCities,fromGithub,fromItch};
