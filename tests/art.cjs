"use strict";
const assert = require("node:assert/strict");
const {test} = require("node:test");
const {readFileSync, existsSync, readdirSync} = require("node:fs");
const {createHash} = require("node:crypto");
const path = require("node:path");
const {runInNewContext} = require("node:vm");
const {lineup} = require("../src/player.js");
const art = require("../play/art.js");
const catalog = runInNewContext(readFileSync(path.join(__dirname,"../data/catalog.js"),"utf8")+";catalog");

test("every pinned build has a cover and all reviewed covers are local and distinct",()=>{
  const approved=new Set();
  const images=new Map();
  const creators=require("../src/hosted-list.js");
  const hosted=new Set(creators.map(g=>g.id));
  const worlds=[...catalog.worlds,...creators.map(g=>g.supplement).filter(Boolean)];
  let hostedCovers=0;
  for(const world of worlds) {
    const file=art.path(world,catalog.featured);
    if(!file)continue;
    assert.match(file,new RegExp("^(?:play/art|assets|assets/tour)/"+world.id+"\\.webp$"));
    const absolute=path.resolve(__dirname,"..",file);
    assert(existsSync(absolute),world.name+" is missing its cover");
    assert(!approved.has(absolute),"preview assigned to two different worlds");
    const bytes=readFileSync(absolute);
    assert.equal(bytes.toString("ascii",0,4),"RIFF");
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length,world.name+" truncated");
    const digest=createHash("sha256").update(bytes).digest("hex");
    assert(!images.has(digest),world.name+" reuses the cover for "+images.get(digest));
    images.set(digest,world.name);
    approved.add(absolute);
    if(hosted.has(world.id))hostedCovers++;
  }
  const picks=require("../src/tour-picks.js");
  for(const id of new Set([...picks.desktop,...picks.touch])){
    const world=worlds.find(w=>w.id===id);
    assert(world,"Missing tour world "+id);
    const cover=art.path(world,catalog.featured);
    assert(cover && approved.has(path.resolve(__dirname,"..",cover)),
      world.name+" cannot enter the automatic rotation without a reviewed gameplay image");
  }
  for(const game of lineup){
    assert(approved.has(path.resolve(__dirname,"../play/art",game.id+".webp")),game.repo+" has no cover");
  }
  const dir=path.resolve(__dirname,"../play/art");
  for(const file of readdirSync(dir).filter(f=>/^[a-f0-9]{12}\.webp$/.test(f)))assert(approved.has(path.join(dir,file)),file+" is orphaned");
  console.log(approved.size+" covers in "+worlds.length+" listings, "+lineup.length+" pinned and "+hostedCovers+"/"+hosted.size+" creator-hosted covers");
});

test("reviewed scenes match the selected 480 × 270 thumbnails",()=>{
  const scenes=[
    ["5f7cef06cb26","d9edcdb1ccf4f6ffb3ed764cd95f05fdc831b36e1732927af791496f776f7923"],
    ["acc26c5ac5f7","819d868529b371a4ded80442c18d22fdf44f207007a3cf813a4cfeb14cf8ddbc"],
  ];
  for (const [id,digest] of scenes) {
    const bytes=readFileSync(path.resolve(__dirname,"../play/art/"+id+".webp"));
    assert.equal(bytes.toString("ascii",12,16),"VP8 ");
    assert.equal(bytes.readUInt16LE(26)&0x3fff,480);
    assert.equal(bytes.readUInt16LE(28)&0x3fff,270);
    assert.equal(createHash("sha256").update(bytes).digest("hex"),digest);
  }
});

test("unreviewed games have no stand-in and the bay header stays separate",()=>{
  assert.equal(art.path({id:"000000000000"},[]),"");
  assert.equal(art.path({id:"../bad"},[]),"");
  const banner=readFileSync(path.join(__dirname,"../play/art/bay-evening.webp"));
  assert.equal(banner.toString("ascii",8,12),"WEBP");
  assert(banner.length<100000);
});
