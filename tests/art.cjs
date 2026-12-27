"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {readFileSync, existsSync, readdirSync} = require("node:fs");
const path = require("node:path");
const {runInNewContext} = require("node:vm");
const {lineup} = require("../src/player.js");
const art = require("../play/art.js");
const catalog = runInNewContext(readFileSync(path.join(__dirname,"../data/catalog.js"),"utf8")+";catalog");

test("every playable build has a reviewed cover and all covers resolve locally",()=>{
  const approved=new Set();
  const supplements=require("../src/hosted-list.js").map(g=>g.supplement).filter(Boolean);
  for(const world of [...catalog.worlds,...supplements]) {
    const file=art.path(world,catalog.featured);
    if(!file)continue;
    assert.match(file,new RegExp("^(?:play/art|assets|assets/tour)/"+world.id+"\\.webp$"));
    const absolute=path.resolve(__dirname,"..",file);
    assert(existsSync(absolute),world.name+" is missing its cover");
    assert(!approved.has(absolute),"preview assigned to two different worlds");
    const bytes=readFileSync(absolute);
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length,world.name+" truncated");
    approved.add(absolute);
  }
  for(const game of lineup){
    assert(approved.has(path.resolve(__dirname,"../play/art",game.id+".webp")),game.repo+" has no cover");
  }
  const dir=path.resolve(__dirname,"../play/art");
  for(const file of readdirSync(dir).filter(f=>/^[a-f0-9]{12}\.webp$/.test(f)))assert(approved.has(path.join(dir,file)),file+" is orphaned");
  console.log(approved.size+" covers, "+lineup.length+" playable, "+catalog.worlds.length+" searchable");
});

test("unreviewed games have no stand-in and the bay header stays separate",()=>{
  assert.equal(art.path({id:"000000000000"},[]),"");
  assert.equal(art.path({id:"../bad"},[]),"");
  const banner=readFileSync(path.join(__dirname,"../play/art/bay-evening.webp"));
  assert.equal(banner.toString("ascii",8,12),"WEBP");
  assert(banner.length<100000);
});
