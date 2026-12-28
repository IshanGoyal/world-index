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
  "src/hosted.js","src/ranking.js","src/places.js","src/globe.js"];
const order=[roster[0],runtime[0],...roster.slice(1),runtime[1],"src/player.js",...directory,"play/play.js"];

// Keep the entire launch roster and every external link in the first response.
// Only descriptive fields for non-player listings can arrive after startup.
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
    for(const key of ["terms","place","country","multi","model","summary","controls","modes","center","added","license","imageSource","post","evidence"]){
      if(Object.hasOwn(w,key)){fields[key]=w[key];delete w[key];}
    }
    if(Object.keys(fields).length)extra[w.id]=fields;
  }
  const json=JSON.stringify(extra);
  const key=createHash("sha256").update(json).digest("hex").slice(0,32);
  const path="src/"+key+"/details.json";
  files.set(path,json);
  catalog.details="/"+path;
  // Preserve any build-generated transfer tables appended after the catalog.
  return prefix+JSON.stringify(catalog)+source.slice(end);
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
