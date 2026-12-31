"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const {Script}=require("node:vm");
const {assets}=require("../scripts/launch-assets.cjs");
const {playerCatalog}=require("../scripts/player-catalog.cjs");
const {pages}=require("../scripts/link-cards.cjs");
const {routes}=require("../vercel.json");
const slim=playerCatalog(readFileSync("data/catalog.js","utf8"));
const read=p=>p==="data/play-catalog.js"?slim:readFileSync(p,"utf8");

test("all launch templates retain early selection and at most five script requests",()=>{
  const {files,render}=assets(read);
  const templates=pages().filter(p=>p.file==="index.html" || (p.file.endsWith("/index.html")&&p.file!=="play/index.html"));
  const {publicCatalog,retired}=require("../scripts/world-export.cjs");
  const {worlds}=require("../scripts/world-links.cjs").worldLinks(publicCatalog(),retired);
  assert.equal(templates.length,worlds.length+1);
  const compiled=new Set();
  for(const {html,file} of templates){
    const result=render(html);
    const tags=[...result.matchAll(/<script src="\/?([^"]+)" defer[^>]*><\/script>/g)];
    assert.equal(tags.length,5,file);
    assert.equal(tags[2][1],"src/player.js");
    assert.match(tags[2][0],/ data-launch>/);
    assert.equal(tags[4][1],"play/play.js");
    const parts=tags.map(([,path])=>files.get(path)??read(path));
    assert.match(parts[0],/const TourPicks =/);
    assert.match(parts[0],/const DevicePasses =/);
    assert.match(parts[0],/const HostedList =/);
    assert.match(parts[1],/const Travel =/);
    assert.match(parts[1],/const CreatorMirror =/);
    assert(parts[3].startsWith("const catalog = "));
    assert.match(parts[3],/const WorldRanking =/);
    assert.match(parts[3],/const WorldGlobe =/);
    const signature=tags.map(m=>m[1]).join(",");
    if(!compiled.has(signature)){
      new Script(parts.join("\n;\n"));
      compiled.add(signature);
    }
    assert.throws(()=>render(html.replace("src/models.js","src/new-models.js")));
  }
});

test("the final mirror metadata determines runtime cache identity, without caching mutable URLs",()=>{
  const original=assets(read),later=assets(p=>read(p)+(p==="play/travel.js"?"\nconst PinTransfers={};":""));
  const headers=path=>Object.assign({},...routes.filter(r=>new RegExp("^"+r.src+"$").test("/"+path)).map(r=>r.headers));
  for(const [path,source] of original.files) {
    assert(path.includes(createHash("sha256").update(source).digest("hex").slice(0,32)));
    assert.equal(later.files.has(path),!path.endsWith("/runtime.js"));
    assert.match(headers(path)["Cache-Control"],/immutable/);
  }
  for(const path of ["","src/player.js","src/runtime.js","play/play.js","src/123/roster.js","api/renewals"])
    assert(!headers(path)["Cache-Control"]);
});

test("retired games have no live route, directory entry, pass or shared launch",()=>{
  const {publicFiles,retired}=require("../scripts/world-export.cjs");
  const files=publicFiles();
  const deployed=[...files.values()].join("\n");
  for(const id of retired)assert(!deployed.includes(id),id);
  const picks=require("../src/tour-picks.js");
  for(const id of [...picks.desktop,...picks.touch])assert(deployed.includes(id));
});

// Run the shipped initializer, then copy the result out of the test realm.
function initialCatalog(source){
  return JSON.parse(new Script(source+";JSON.stringify(catalog)").runInNewContext());
}

test("List search works before optional catalog details arrive",()=>{
  const {files}=assets(read);
  const code=[...files].find(([path])=>path.endsWith("/directory.js"))[1];
  const {worlds}=initialCatalog(code.slice(0,code.indexOf(";\n")));
  assert(worlds.every(w=>w.modes?.length));
  const search=require("../play/travel.js").search(worlds,require("../src/search.js"));
  for(const name of ["Under the Street","Downhill SF"]){
    const results=search(name);
    assert(results.some(w=>w.name===name),name);
    assert(results.length<worlds.length);
  }
  assert(search("boat").length>0);
});

test("the initial catalog keeps every playable world intact and defers only optional fields",()=>{
  const {files}=assets(read);
  const js=[...files].find(([path])=>path.endsWith("/directory.js"))[1];
  const before=JSON.parse(slim.slice("const catalog = ".length,-2));
  const first=js.slice(0,js.indexOf(";\n"));
  // Include the unpacking code in the byte budget and check the actual objects
  // the bundled player receives, including each optional property's presence.
  const initial=initialCatalog(first);
  assert(Buffer.byteLength(first)<Buffer.byteLength(slim)*0.6);
  assert.match(initial.details,/^\/src\/[0-9a-f]{32}\/details\.json$/);
  const extra=JSON.parse(files.get(initial.details.slice(1)));
  const ids=new Set([...require("../src/player.js").lineup,...require("../src/hosted-list.js")].map(w=>w.id));
  assert(Object.keys(extra).length>100);
  for(const row of initial.worlds){
    if(ids.has(row.id))assert.equal(extra[row.id],undefined);
    for(const key of ["place","country","center","imageSource","multi","model","modes","added","license"])assert(!Object.hasOwn(extra[row.id]||{},key));
    for(const key of Object.keys(extra[row.id]||{})){
      assert(!["id","name","url","maker","repo","phone","status","interstitial","unconfirmed","contentAdvisory"].includes(key));
    }
    Object.assign(row,extra[row.id]);
  }
  delete initial.details;
  assert.deepEqual(initial,before);
});
