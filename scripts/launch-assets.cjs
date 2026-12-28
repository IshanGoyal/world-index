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

function assets(read){
  const files=new Map();
  function bundle(name,parts){
    const source=parts.map(p=>read(p==="data/catalog.js"?"data/play-catalog.js":p)).join("\n;\n");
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
