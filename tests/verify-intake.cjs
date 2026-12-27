"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {plan,verify,outcome}=require("../scripts/verify-intake.cjs");
const listed={id:"111111111111",url:"https://creator.org/launch"};
const approved={...listed,hostedUrl:"https://play.creator.org/?track=frost"};
const external={id:"222222222222",url:"https://street.org/"};
const parse=s=>plan(s,[listed,external],[approved]);

test("pasted submissions preserve every destination and exclude social posts",()=>{
 const batch=parse([
   "world adder", "- Colonnade by @someone (11,102 likes) - "+listed.url+" | https://X.com/someone/status/100",
   "- Road by @demo - https://STREET.org | https://twitter.com/demo/status/101",
   "https://play.creator.org/?track=frost",listed.id,"https://play.creator.org/?track=other",
   "https://newgame.org/#one https://newgame.org/#two"
 ].join("\r\n"));
 assert.equal(batch.posts,2);
 assert.equal(batch.duplicates,2);
 assert.equal(batch.jobs.length,5);
 const [alias,site,other,...unknown]=batch.jobs;
 assert.equal(alias.game.id,listed.id);
 assert.equal(alias.game.url,approved.hostedUrl);
 assert.deepEqual(alias.lines,[2,4,5]);
 assert(alias.game.known);
 assert.equal(site.game.id,external.id);
 assert.equal(other.game.url,"https://play.creator.org/?track=other");
 for(const {game} of [site,other,...unknown]){
   assert(!game.known);
   assert(game.lead);
   assert.match(game.id,/^[a-f0-9]{12}$/);
 }
});

test("existing covered, hosted and already listed games are checked again",()=>{
 const {jobs}=plan("https://iron-maw.vercel.app/?track=frost\nhttps://gutstomper.vercel.app/\na7597db7f759");
 assert.deepEqual(jobs.map(x=>x.game.id),["145484a1d89a","a9c104c7cdf0","a7597db7f759"]);
 assert(jobs.every(x=>x.game.known));
});

test("unsafe, missing and oversized inputs fail explicitly before any scan",()=>{
 for(const invalid of ["missing","http://host.org","https://x.com/author/status/123",
     "https://127.0.0.1/","https://[::1]/","https://example.org:9000",
     "https://a:b@host.org/","https://tabtourist.com/","https://cdn.jsdelivr.net/a.js"]){
   assert.throws(()=>parse(external.url+"\n"+invalid),/line 2/);
 }
 assert.throws(()=>parse(""),/No submitted/);
 assert.throws(()=>parse("a".repeat(32769)),/32 KiB/);
 const links=Array.from({length:25},(_,i)=>"https://sample.org/"+i);
 assert.equal(parse(links.slice(1).join("\n")).jobs.length,24);
 assert.throws(()=>parse(links.join("\n")),/Split submissions/);
});

test("redirects, HTTP failures, frame refusal and ambiguous timeouts remain distinct",()=>{
 const denied={http:200,policy:true,refused:true,state:"no-document"};
 assert.equal(outcome(denied),"frame-policy");
 assert.equal(outcome({...denied,http:302}),"redirect");
 for(const http of [402,403,404,502])assert.equal(outcome({...denied,http}),"http-error");
 assert.equal(outcome({...denied,refused:false}),"inconclusive");
 assert.equal(outcome({...denied,policy:false}),"inconclusive");
 assert.equal(outcome({timedOut:true}),"timeout");
 assert.equal(outcome({state:"dns"}),"dns");
 const scene={http:200,document:80,state:"scene",policy:true};
 assert.equal(outcome(scene),"scene-only");
 assert.equal(outcome({...scene,input:"confirmed"}),"control-confirmed");
 assert.equal(outcome({...scene,input:"confirmed",state:"changed"}),"changed");
 assert.equal(outcome({...scene,input:"confirmed",incomplete:true}),"inconclusive");
});

test("each profile emits one sanitized result per destination even after an exception",async()=>{
 const batch=parse([listed.url,listed.id,external.url,"https://sample.org/a?private=yes"].join("\n"));
 for(const device of ["desktop","touch"]){
   const seen=[],reports=[];
   await verify(batch,device,[],row=>reports.push(row),async(game,touch,rules,blank,r)=>{
     seen.push([game.id,touch]);
     if(game.id===external.id)throw Error("private failure");
     Object.assign(r,{http:200,document:50,state:"scene"});
   });
   assert.deepEqual(seen,batch.jobs.map(({game})=>[game.id,device==="touch"]));
   assert.equal(reports.length,3);
   assert.equal(reports.find(r=>r.id===external.id).outcome,"inconclusive");
   assert(!JSON.stringify(reports).match(/private|https:/));
 }
 await assert.rejects(verify(batch,"bogus",[],()=>{}),/desktop or touch/);
});
