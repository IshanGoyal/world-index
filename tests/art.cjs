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
  for(const world of catalog.worlds) {
    const file=art.path(world,catalog.featured);
    if(!file)continue;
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

test("every current playable has a unique, lightweight illustrated cover",()=>{
  const hosted=require("../src/hosted-list.js");
  const used=new Set();
  for(const game of [...lineup,...hosted]){
    const file=art.postcard(game.id);
    assert(file && !used.has(file),game.name+" needs a cover");
    used.add(file);
    const bytes=readFileSync(path.resolve(__dirname,"..",file));
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
    if(file.startsWith("play/art/postcard-"))assert(bytes.length<48000);
  }
  const banner=readFileSync(path.join(__dirname,"../play/art/bay-evening.webp"));
  assert.equal(banner.toString("ascii",8,12),"WEBP");
  assert(banner.length<100000);
  assert.equal(art.postcard("../bad"),"");
});
