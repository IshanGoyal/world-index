"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),crypto=require("node:crypto"),path=require("path");
const from=p=>fs.readFileSync("../"+p,"utf8"),base=p=>JSON.parse(from(p)),paths=[];
const write=(p,s)=>{fs.writeFileSync(p,s);if(!fs.existsSync("../"+p)||from(p)!==s)paths.push(p)};
const compact=a=>"[\n"+a.map(r=>"  "+JSON.stringify(r)).join(",\n")+"\n]\n",pretty=o=>JSON.stringify(o,null,2)+"\n";
const date="2026-12-29",profiles=require("./review-input.json"),list=require("./quality-input.json"),counts=require("./readings.json");
const cat=from("data/catalog.js"),worlds=JSON.parse(cat.split("const catalog = ")[1].trim().slice(0,-1)).worlds;
const apps=require("../src/hosted-list.js"),prior=require("../src/tour-picks.js"),{subject,generate}=require("../scripts/hosted.cjs");
const {fingerprint}=require("../scripts/eligibility.cjs"),cards=base("review/tour-quality.json"),proofs=base("review/embedded-controls.json"),checks=base("data/interaction-checks.json"),audit=base("docs/mirror-audit.json"),views=base("data/x-views.json");
const devices=["desktop","touch"],updated=new Map(),tests=[],x=require("./src/ranking.js"),table=[],seen=new Set();let text=cat,frame=from("review/eligibility.json"),art=from("play/art.js"),sourced=[];
let added=0,rank=0,metrics=0,first=0;
let rows=worlds.filter(w=>w.evidence.kind==="directory");assert.equal(rows.length,465);
const ext=require("./terradata.json"),extra=ext.map(w=>w.row),n=extra.length;
const idx=text.indexOf('\n  ],\n  "featured"');assert(idx>0);
text=text.slice(0,idx)+",\n"+extra.map(r=>"    "+JSON.stringify(r)).join(",\n")+text.slice(idx);
frame=frame.replace('  "frames": {\n','  "frames": {\n'+ext.map(({row:w,grade})=>'    "' +w.id+'": '+JSON.stringify([fingerprint(w),grade,date])+',').join('\n')+'\n');
for(const w of rows.concat(extra)){
 const {id,name,url,maker,post,repo}=w,review=list[id],reading=counts[id],pair=profiles[id]||{},enabled=devices.filter(d=>pair[d]);
 assert(review&&review.desktop&&review.touch,id);
 let day=null;
 if(post&&reading&&reading.author&&reading.post===post.split("/").at(-1)&&Number.isSafeInteger(reading.total)&&reading.total>0){
   let r={post:reading.post,at:reading.at,total:reading.total,day:null};metrics++;
   assert(!views[id]);views[id]=r;
   if(x.firstDay(r)){day=r.total;first++}
 }
 const csv=x=>{const s=x==null?"":String(x);return '"'+(/^[=@+\-\t\r]/.test(s)?"'":"")+s.replaceAll('"','""')+'"'};
 if(w.evidence.kind==='directory')table.push([id,name,url,...devices.map(d=>pair[d]?"verified":review[d].status),post,views[id]?.total,views[id]?reading.likes:null,day,views[id]?new Date(reading.at).toISOString():"",...devices.map(d=>"https://github.com/IshanGoyal/world-index/actions/runs/"+review[d].run+"/job/"+review[d].job)].map(csv).join(","));
 if(!enabled.length)continue;
 const old=JSON.stringify(w),oldprint=fingerprint(w);
 assert(!apps.some(a=>a.id===id||a.url===url));
 assert(!w.contentAdvisory && maker!=="Creator unlisted");
 const creator=pair[enabled[0]].creator;
 assert(w.sources.includes(creator)&&(creator!==w.evidence.url||w.repo===creator));
 if(pair.touch)w.phone="touch";w.controls=pair[enabled[0]].proof.controls;
 assert(text.includes(old));text=text.replace(old,()=>JSON.stringify(w));
 const prev=frame;frame=frame.replace(new RegExp('"'+id+'":\\s*\\["'+oldprint+'",[^\\]]+\\]'),'"'+id+'": '+JSON.stringify([fingerprint(w),"Graphics observed",date]));assert(frame.includes('"'+id+'": '+JSON.stringify([fingerprint(w),"Graphics observed",date])));
 const rec=proofs.worlds[id]={subject:subject(w),creator,checked:date};
 let card={id,name,place:null,craft:null,agency:null,originality:null,arcade:false,source:url};
 for(const d of devices){
    let r=pair[d];
    if(!r){card[d]={run:review[d].run,outcome:"unverified",score:null};continue}
    assert(r.id===id && r.device===d && !r.error && !r.directOnly && !r.block && !r.guard && r.colors>4 && r.ms>0 && r.job && r.run && r.proof && r.creator===creator);
    rec[d]={run:r.run,job:r.job,ms:r.ms,colors:r.colors,...r.proof,checked:date,review:"Manual review of the visible state before and after input",automatedOutcome:"canvas"};
    card[d]={run:r.run,outcome:"interaction-confirmed",route:"creator",ms:r.ms,score:null};
 }
 cards.push(card);checks.push({id,source:url,checked:date,devices:enabled});
 const one=rec[enabled[0]],entry={id,name,maker,url,hostedUrl:url,repo:repo||null,checked:date,controls:one.controls,creatorSource:creator,proof:{kind:"interaction",value:enabled.length,unit:"device profiles",provider:"Tab Tourist",source:"https://github.com/IshanGoyal/world-index/actions/runs/"+one.run+"/job/"+one.job,date,window:"In-page controls"}};
 if(rec.touch)entry.touchControls=rec.touch.controls;
 apps.push(entry);if(!audit.pendingReview.includes(id))audit.pendingReview.push(id);
 tests.push('    ["'+id+'",'+JSON.stringify(enabled)+'],');
 if(fs.existsSync("play/art/"+id+".webp")){
   sourced.push("- "+name+" by "+maker+" (["+id+"](art/"+id+".webp)). Frame from the [reviewed launch]("+url+").");
   art=art.replace("  ]);\n  function path",'    "'+id+'",\n  ]);\n  function path');
 }
 added++;
}
write("review/roam-controls-20261229.csv","world_id,name,launch,desktop,touch,creator_post,x_views,x_likes,x_views_24h,observed_utc,desktop_review,touch_review\n"+table.join("\n")+"\n");
const geo=require("./src/places.js").groups(worlds.concat(extra));
write("data/catalog.js",text);write("review/eligibility.json",frame);write("data/x-views.json",JSON.stringify(views));
write("play/art.js",art);write("play/README.md",from("play/README.md").replace('## December 29 submissions','## December 29 submissions\n\n'+sourced.join("\n")));
write("review/tour-quality.json",compact(cards));write("review/embedded-controls.json",pretty(proofs));write("data/interaction-checks.json",compact(checks));
let hosted=generate(apps);write("src/hosted-list.js",hosted);
audit.hostedListBlob=crypto.createHash("sha1").update("blob "+Buffer.byteLength(hosted)+"\0").update(hosted).digest("hex");
write("docs/mirror-audit.json",pretty(audit));
write("src/device-passes.js",require("./scripts/qualify.cjs").encode(base("data/device-checks.json"),checks));
const q=require("./scripts/tour-quality.cjs"),p=q.select(cards);write("src/tour-picks.js",q.encode(p));
for(const device of devices)assert.deepEqual(p[device].slice().sort(),prior[device].concat(Object.keys(profiles).filter(id=>profiles[id]?.[device])).sort());
assert.deepEqual(p.arcade,prior.arcade);
for(const a of apps)require("./scripts/hosted.cjs").checkEntry(a);
const both=p.touch.filter(id=>p.desktop.includes(id)),uniq=new Set(p.touch.concat(p.desktop)).size;
write("tests/index.cjs",from("tests/index.cjs")
.replace('["mumbai",10]','["tokyo",11]').replace('latest.length, 473','latest.length, '+(473+n)).replace('repo: 214,','repo: '+(214+n)+',').replace('summary.total, 1004','summary.total, '+(1004+n))
.replace('geo.places.length, 470','geo.places.length, '+geo.places.length)
.replace('geo.unmapped.length, 218','geo.unmapped.length, '+geo.unmapped.length)
.replace('218 unmapped',geo.unmapped.length+' unmapped')
.replace('786 of 1004 worlds mapped across 470 places',(1004+n-geo.unmapped.length)+' of '+(1004+n)+' worlds mapped across '+geo.places.length+' places')
.replace("phone: 218,","phone: "+worlds.concat(extra).filter(w=>w.phone).length+",").replace('    ["171fc73a56d6",[]],','    ["171fc73a56d6",[]],\n'+tests.join("\n")));
write("README.md",from("README.md").replace("lists 1,001 worlds","lists "+(1001+n).toLocaleString("en-US")+" worlds").replace("536 listings",(536+n)+" listings").replace("93 desktop worlds and 88 touch worlds, 104 distinct",p.desktop.length+" desktop worlds and "+p.touch.length+" touch worlds, "+uniq+" distinct"));
let note="The [Roam Here review](../review/roam-controls-20261229.csv) covers all 465 additions on desktop and emulated touch. We admitted 20 destinations after reviewing the creator source and a visible response to input on at least one device. The review contains "+metrics+" measured post totals. Blank fields mean the count or comparison was unavailable at the observation time. A total qualifies as first-day growth only when the post was created within the previous 24 hours.";
note+="\n\nThe [TerraBlocks review](../review/terrablocks-20261229.csv) matched 504 of 701 listings by launch URL or project. We added "+n+" new launches with creator repositories and a visible document in both profiles. Of these, "+(added-20)+" passed review for the device shuffle. The other "+(197-n)+" unmatched listings remain under review.";
write("docs/creator-review.md",from("docs/creator-review.md").replace("## December 29 intake","## December 29 intake\n\n"+note));
console.log({added,metrics,first,both:both.length,desktop:p.desktop.length,touch:p.touch.length,uniq,images:sourced.length,paths});fs.writeFileSync("send.json",JSON.stringify(paths));
