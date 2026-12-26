"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {publicIP,urlFor,allowed,targets}=require("../scripts/capture.cjs");
test("only public IPv4 resolutions are pinned",()=>{
  for(const ip of ["0.0.0.0","::1","127.1.2.3","169.254.169.254","10.2.1.3","172.22.5.4","192.168.2.3",
    "192.0.2.1","198.18.0.2","203.0.113.99","224.0.0.1","100.64.1.1","255.255.255.255"])assert(!publicIP(ip),ip);
  assert(publicIP("93.184.216.34"));
});
test("only public HTTPS scene and same-origin or approved library resources are accepted",()=>{
  for(const url of ["http://example.com","https://127.0.0.1","https://[::1]","https://user@example.com",
    "https://server.lan","https://metadata.google.internal","https://game.localhost","https://example.com:9000",
    "https://api.github.com","https://sts.amazonaws.com"])assert.throws(()=>urlFor(url),url);
  const url="https://example.com/start";
  const req=(s,nav=false,method="GET",redirect=false)=>allowed({url:()=>s,method:()=>method,
    isNavigationRequest:()=>nav,resourceType:()=>"script",redirectedFrom:()=>redirect},urlFor(url));
  assert(req(url,true));assert(req("https://example.com/game.js"));assert(req("https://cdn.jsdelivr.net/code.js"));
  assert(!req(url,true,"POST"));assert(!req(url,true,"GET",true));assert(!req("https://example.com/form",true));
  assert(!req("https://cdn.jsdelivr.net/other",true));assert(!req("https://other.org/game.js"));
});
test("each reviewed probe or missing cover is scheduled only once",()=>{
  const active={id:"578a079f09ec",url:"https://example.com/"};
  const other={id:"aabbccddeeff",url:"https://second.org/"};
  const c={worlds:[other,active],featured:[]};
  assert.deepEqual(targets(c,[active,other]).map(w=>[w.id,w.missing]),[[active.id,false],[other.id,true]]);
  assert.deepEqual(targets(c,[]).map(w=>w.id),[other.id]);
  assert.throws(()=>targets(c,[{...active,id:"../file"}]));
  assert.throws(()=>targets(c,[{...active,url:other.url}]));
});
