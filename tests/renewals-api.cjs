"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {project}=require("../api/renewals.js");
const {hash,roster}=require("../scripts/renew.cjs");
const {create,extend,validity,approvals}=require("../src/hosted.js");
const {worlds}=require("../scripts/live-worlds.cjs").inputs();
const picks=require("../src/tour-picks.js");
const a=approvals.find(g=>g.proof.provider==="X" && g.supplement && picks.desktop.includes(g.id));
const day=86400000,at=validity(a).expires, h=hash(a);
const state=entry=>({version:1,lastRun:"42",worlds:{[a.id]:{hash:h,...entry}}});

test("only current approved identities and profiles can receive a newer date",()=>{
 const scope=roster([a],{desktop:[a.id],touch:[]});
 const old=state({desktop:at-day});
 const newer=state({desktop:at,touch:at});
 assert.deepEqual(project([newer,old],at,scope).worlds[a.id],{hash:h,desktop:at});
 assert.deepEqual(project([newer],at,new Map()).worlds,{});
 assert.deepEqual(project([newer],at+31*day,scope).worlds,{});
 assert.deepEqual(project([state({hash:hash({...a,url:"https://changed.test"}),desktop:at})],at,scope).worlds,{});
 assert.throws(()=>project([state({desktop:at+1})],at,scope));
 assert.throws(()=>project([state({desktop:at,url:"https://example.com"})],at,scope));
});

test("an expired supplement can only return to its exact device and it expires again",async t=>{
 let now=at, touch=false;
 t.mock.method(Date,"now",()=>now);
 const stub={addEventListener(){}};
 Object.assign(global,{location:{hostname:"tabtourist.com"},window:stub,document:{...stub,getElementById:()=>({...stub})}});
 t.after(()=>{delete global.location;delete global.window;delete global.document;});
 const index=worlds.slice();
 extend(index,now,true);
 const ui=create(new Map(index.map(w=>[w.id,w])),[],{touch:()=>touch});
 assert(!ui.has(a.id));
 await ui.renew(state({desktop:at+1}));
 assert(!ui.has(a.id),"future check");
 await ui.renew(state({hash:hash({...a,controls:"Different controls"}),desktop:at}));
 assert(!ui.has(a.id),"mismatched review");
 await ui.renew(state({desktop:at}));
 assert(ui.has(a.id));
 touch=true;
 assert(!ui.has(a.id));
 touch=false;
 await ui.renew(state({desktop:at-day}));
 now=at+31*day-1;
 assert(ui.has(a.id));
 now++;
 assert(!ui.has(a.id));
});

test("the release snapshot never changes a delivery or extends an unreviewed device",()=>{
 const snapshot=require("../review/renewals.json");
 const allowed=roster();
 for(const [id,row] of Object.entries(snapshot.worlds)){
   const g=allowed.get(id);
   assert(g && g.hash===row.hash);
   for(const d of ["desktop","touch"])if(row[d])assert(g[d]);
 }
});

test("a transient upstream failure preserves confirmed dates only until actual expiry",async t=>{
 let now=Math.max(...Object.values(require("../review/renewals.json").worlds).flatMap(g=>[g.touch||0,g.desktop||0]))+2*86400000;
 const confirmed=now-86400000;
 t.mock.method(Date,"now",()=>now);
 let requests=0;
 t.mock.method(global,"fetch",async(url,options)=>{
   assert(url.startsWith("https://raw.githubusercontent.com/IshanGoyal/world-index/tour-health/renewals.json?v="));
   assert.equal(options.redirect,"error");
   requests++;
   if(requests>1)throw Error("offline");
   return new Response(JSON.stringify(state({desktop:confirmed})));
 });
 const endpoint=require("../api/renewals.js");
 const [first,second]=await Promise.all([endpoint.read(),endpoint.read()]);
 assert.equal(requests,1);
 assert.equal(first.worlds[a.id].desktop,confirmed);
 assert.deepEqual(first,second);
 now+=3600001;
 assert.equal((await endpoint.read()).worlds[a.id].desktop,confirmed);
 assert.equal(requests,2);
 now+=32*86400000;
 assert(!(await endpoint.read()).worlds[a.id]);
 assert.equal(requests,3);
});
