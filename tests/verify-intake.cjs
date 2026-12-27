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

test("resubmissions use only the current approval list",()=>{
 const url="https://ride.org/";
 const rider={id:"333333333333",url,hostedUrl:url};
 const input=[approved.hostedUrl,external.url,rider.id].join("\n");
 const {jobs}=plan(input,[listed,external,rider],[approved,rider]);
 assert.deepEqual(jobs.map(x=>x.game.id),[listed.id,external.id,rider.id]);
 assert.deepEqual(jobs.map(x=>!!x.game.known),[true,false,true]);
 const retired=plan(input,[listed,external,rider],[approved]);
 assert.equal(retired.jobs.at(-1).game.lead,true);
});

const {intakeControl,exercise,observe}=require("../scripts/creator-review.cjs");
const route=(id,url)=>({id,url,hostedUrl:url,known:true});
const boston=route("62bf2fd44375","https://acoh64.github.io/Boston-Drive/");
const sunwind=route("a7597db7f759","https://sunwind-cycling-h7k9.tokengremlin.chatgpt.site/");
const castle=route("07e0b6a6285e","https://castle-siege-ochre.vercel.app/");
const dam=route("18ba18bc42fe","https://tomreilly.dev/break-the-dam/");
test("extra controls require the reviewed ID, exact player address and appropriate device",()=>{
 assert.equal(intakeControl(boston,false),"exit-car");
 assert.equal(intakeControl(boston,true),"exit-car");
 assert.equal(intakeControl(sunwind,true),"pedal");
 assert.equal(intakeControl(sunwind,false),undefined);
 for(const game of [boston,sunwind,castle,dam]){
   for(const change of [{id:listed.id},{known:false},{lead:true},{url:game.url+"?x=1"},
       {url:listed.url,hostedUrl:listed.url},{hostedUrl:external.url}]){
     assert.equal(intakeControl({...game,...change},true),undefined);
   }
 }
});

function scene(message=""){
 return {
   evaluate:async()=>({canvas:true,blocked:false}),
   getByText:pattern=>({first:()=>({isVisible:async()=>pattern.test(message),waitFor:async()=>{}})})
 };
}
test("a graphics failure in front of a canvas is still an error",async()=>{
 const error=await observe(scene("The game can't start. No compatible graphics card was found. Reload"));
 assert(error.blocked&&error.loadError);
 assert.equal((await observe(scene("Lap 1"))).blocked,false);
});

test("Boston requires an observable change from Get out to Get in",async()=>{
 for(const mobile of [false,true]){
   let exited=false;
   const actions=[];
   const exit=key=>{actions.push(key);exited=true};
   const point={x:0,y:0,width:10,height:10};
   const button={isVisible:async()=>!exited,waitFor:async()=>{},boundingBox:async()=>point};
   const label={isVisible:async()=>exited,waitFor:async()=>assert(exited)};
   const frame={...scene(),url:()=>boston.url,waitForFunction:async()=>{},
     page:()=>({keyboard:{press:async key=>exit(key)},mouse:{click:async()=>{}},touchscreen:{tap:async()=>exit("tap")}}),
     getByText:pattern=>({first:()=>pattern.test("Get out")?button:pattern.test("Get in")?label:{isVisible:async()=>false}}),
     locator:()=>({first:()=>button})
   };
   assert(await exercise(frame,boston,mobile));
   assert.equal(await exercise(frame,boston,mobile),false);
   assert.deepEqual(actions,[mobile?"tap":"e"]);
 }
});

test("Sunwind starts at rest and releases the pedal even on timeout",async()=>{
 const events=[];
 let speed=4;
 const session={send:async(_,data)=>events.push(data.type),detach:async()=>events.push("detach")};
 const frame={...scene(),url:()=>sunwind.url,
   page:()=>({context:()=>({newCDPSession:async()=>session})}),
   getByText:()=>({first:()=>({waitFor:async()=>{},isVisible:async()=>false,boundingBox:async()=>({x:5,y:5,width:10,height:10})})}),
   locator:()=>({innerText:async()=>speed+" KM/H"}),
   waitForFunction:async()=>{throw Error("timeout")}
 };
 assert.equal(await exercise(frame,sunwind,true),false);
 assert.deepEqual(events,[]);
 speed=0;
 await assert.rejects(exercise(frame,sunwind,true,{},async()=>{throw Error("timeout")}),/timeout/);
 assert.deepEqual(events,["touchStart","touchEnd","detach"]);
 assert(await exercise(frame,sunwind,true,{},async()=>{speed=3}));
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
   assert.deepEqual(seen.filter(([id])=>id===external.id),[[external.id,device==="touch"],[external.id,device==="touch"]]);
   assert.equal(seen.length,4);
   assert.equal(reports.length,3);
   assert.equal(reports.find(r=>r.id===external.id).outcome,"inconclusive");
   assert(!JSON.stringify(reports).match(/private|https:/));
 }
 await assert.rejects(verify(batch,"bogus",[],()=>{}),/desktop or touch/);
});

test("submitted games require a visible in-game change on the same host",async()=>{
 for(const mobile of [false,true])for(const game of [castle,dam]){
   const expected=game===castle?["Begin the siege","Skip the lesson","Sound the horn and begin the night"]:["Crack it"];
   for(const mode of ["ok","changed","unchanged","blocked","form"]){
     const actions=[];
     const done=()=>actions.length===expected.length;
     const labels=()=>done()&&mode!=="unchanged"?(game===castle?"Dusk falls":"Speed of the flood Rebuild the dam"):(game===castle?"Build and mend":"Crack it");
     const frame={
       page:()=>({touchscreen:{tap:async()=>actions.push("tap")},mouse:{click:async()=>actions.push("click")}}),url:()=>done()&&mode==="changed"?external.url:game.url,
       evaluate:async()=>({canvas:true,blocked:mode==="blocked"}),
       getByText:pattern=>({first:()=>({isVisible:async()=>pattern.test(labels()),waitFor:async()=>{}})}),
       getByRole:(role,{name})=>({first:()=>({
         boundingBox:async()=>({x:8,y:8,width:20,height:20}),
         evaluate:async check=>game===dam?mode!=="form":check({tagName:"BUTTON",closest:()=>mode==="form"}),
         waitFor:async()=>{assert.equal(role,"button");assert(name.test(expected[actions.length]))},
         tap:async()=>actions.push("tap"),click:async()=>actions.push("click")
       })})
     };
     assert.equal(await exercise(frame,game,mobile),mode==="ok");
     assert.deepEqual(actions,["blocked","form"].includes(mode)?[]:expected.map(()=>mobile?"tap":"click"));
   }
 }
});
