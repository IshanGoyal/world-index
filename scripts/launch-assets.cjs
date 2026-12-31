"use strict";

const {createHash}=require("node:crypto");
const {Script}=require("node:vm");
const assert=require("node:assert/strict");

// Keep the pin player and navigation controller independently addressable for
// deployment checks. The two dataset exports and the runtime are immutable.
// The caller supplies the final mirrored files, including both transfer maps.
const roster=["src/tour-picks.js","src/hosted-list.js","src/device-passes.js"];
const runtime=["play/travel.js","src/creator-mirror.js"];
const directory=["data/catalog.js","src/search.js","src/telemetry.js","src/models.js",
  "src/hosted.js","src/ranking.js","src/places.js","src/globe.js","play/art.js"];
const order=[roster[0],runtime[0],...roster.slice(1),runtime[1],"src/player.js",...directory,"play/play.js"];

// Keep the entire launch roster and every external link in the first response.
// All filter counts must work before the optional search details arrive.
// The separate document contains no routing, eligibility or identity fields.
function splitCatalog(source,files) {
  const prefix="const catalog = ";
  assert(source.startsWith(prefix));
  const end=source.indexOf(";\n");
  const catalog=JSON.parse(source.slice(prefix.length,end));
  const keep=new Set([...require("../src/player.js").lineup,...require("../src/hosted-list.js")].map(w=>w.id));
  const extra={};
  for(const w of catalog.worlds){
    if(keep.has(w.id))continue;
    const fields={};
    for(const key of ["terms","summary","controls","post","creatorPosts","evidence"]){
      if(Object.hasOwn(w,key)){fields[key]=w[key];delete w[key];}
    }
    if(Object.keys(fields).length)extra[w.id]=fields;
  }
  const json=JSON.stringify(extra);
  const key=createHash("sha256").update(json).digest("hex").slice(0,32);
  const path="src/"+key+"/details.json";
  files.set(path,json);
  catalog.details="/"+path;
  // Encode the six fields shared by every world once. Rebuild the same objects
  // synchronously before search, filtering or a direct launch can read them.
  // Optional fields stay on each row, so absent properties remain absent.
  const {worlds,...metadata}=catalog;
  const rows=worlds.map(({id,name,url,maker,place,modes,...rest})=>{
    assert([id,name,url,maker,place,modes].every(value=>value!==undefined));
    return [id,name,url,maker,place,modes,rest];
  });
  const unpack="([id,name,url,maker,place,modes,rest])=>({id,name,url,maker,place,modes,...rest})";
  // Preserve any build-generated transfer tables appended after the catalog.
  return prefix+"{..."+JSON.stringify(metadata)+",worlds:"+JSON.stringify(rows)+".map("+unpack+")}"+source.slice(end);
}

function assets(read){
  const files=new Map();
  function bundle(name,parts){
    const source=parts.map(p=>p==="data/catalog.js"?splitCatalog(read("data/play-catalog.js"),files):read(p)).join("\n;\n");
    new Script(source,{filename:name+".js"});
    const hash=createHash("sha256").update(source).digest("hex").slice(0,32);
    const path="src/"+hash+"/"+name+".js";
    files.set(path,source);
    return path;
  }
  const paths=[bundle("roster",roster),bundle("runtime",runtime),"src/player.js",
    bundle("directory",directory),"play/play.js"];
  function render(html){
    const tags=[...html.matchAll(/<script src="\/?([^"]+)" defer[^>]*><\/script>/g)];
    assert.deepEqual(tags.map(m=>m[1]),order,"Update the launch export for the new dependency order");
    const first=tags[0].index, last=tags.at(-1).index+tags.at(-1)[0].length;
    assert.equal(html.slice(first,last),tags.map(t=>t[0]).join("\n  "));
    const prefix=tags[0][0].startsWith('<script src="/')?"/":"";
    const scripts=paths.map(p=>'<script src="'+prefix+p+'" defer fetchpriority="high"'+
      (p==="src/player.js"?" data-launch":"")+'></script>');
    return html.slice(0,first)+scripts.join("\n  ")+html.slice(last);
  }
  return {files,render};
}

module.exports={assets};
