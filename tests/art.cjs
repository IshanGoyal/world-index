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

// This set is independent of the launch and shuffle policies. In particular,
// the same image must never act as proof of working input.
test("December gameplay captures and creator screenshots decode as 16:9 WebP files",()=>{
  const batch = [
    "03342cb059ee", "037814c6df21", "03bc21bafb21", "054d06aac140", "0a4a02d0e30d",
    "10cac96d6514", "1405f2ede8c3", "14542ff79f15", "1871be7d1f09", "19068000e4eb",
    "194ba9335935", "1c9d90627c10", "1f2f511c6a02", "20a3c262bc3d", "26b628a0a623",
    "271b31f767ed", "2abf13f24137", "2c712eb426d9", "30c6a41b971d", "30d3baf2251b",
    "35b3b6dcfb42", "35e33f9adb11", "36f09e08a4dd", "372c27acf127", "3844fa92409f",
    "3a7c4228219f", "3b6f3c26cabe", "3d8907314057", "3ea94ee0c02b", "418103d2353c",
    "452f0e5b8bbd", "46f4415395a7", "489542439e07", "4c3ccc42438a", "4c761d524cfd",
    "51ed60c45714", "5691341cf20c", "5a503b7083b8", "5b78854f7917", "5c9a8f851425",
    "5e95ea682596", "5fec879de0ab", "63804435f1d7", "66562a41c218", "69e96a1985f8",
    "6a7c2d98bdb2", "6b5ba14a343e", "6c031e09e218", "6c4f82768b4d", "6da11a5d4b26",
    "6e6b107d727c", "71b55df338bc", "72120d1ebec6", "757edc90a387", "768d66bd38d8",
    "77241e1e3221", "776ec4ebb554", "7d22b5252f1c", "7d7d0ddbc003", "7ef36e8a7150",
    "81c55882048f", "84387cc20dfc", "849a5e862768", "84aece4c4e21", "88276ad8ebb4",
    "899763c321b2", "8c3d54583ddd", "8d35c51cfe3f", "929f38fa476a", "93467250f0aa",
    "948b4edcae42", "949c4bf69c9a", "96c247087d84", "9865063bbd0c", "9a81a431311f",
    "9ed33174b730", "a0e8b648f33a", "a3171f949037", "a4696ddf4334", "a549f4bad4f4",
    "a611d2e180de", "a651daac9d49", "a756a9c2e666", "a823bd2c501a", "a89d3d475979",
    "ae258cae30af", "ae373729025a", "b025500c294d", "b24f7f6331e4", "b27eaba52730",
    "b65d54684119", "babd9dab3fa6", "bc91752b9ee5", "bce6ef71780f", "bf9dc4e91984",
    "c69bdd1522f1", "c81cd424aab1", "ca235d36747b", "ce6e641bef85", "d2b37c56b3f0",
    "d3a2c50e598b", "d6199010485a", "d9492cefea67", "d9ab36daffa8", "da564541986e",
    "dc991e438cf8", "debad8e93a29", "e1430a32a099", "e3cc3006f865", "e4b6f8ba5cf7",
    "e62865ac2b9b", "e7d7c2c2d1cb", "e85349608f5d", "ec6f0794fe58", "ef0cb26f7dcc",
    "f500a5a51cf0", "f5ad56ae5f23", "f95c9821338f", "fbd49154a2b5",
  ];
  const all = [...catalog.worlds,...require("../src/hosted-list.js").flatMap(g=>g.supplement?[g.supplement]:[])];
  assert.equal(new Set(batch).size,batch.length);
  for(const id of batch){
    const w=all.find(world=>world.id===id);
    assert(w,"Unknown preview ID "+id);
    const relative=art.path(w,catalog.featured);
    assert.equal(relative,"play/art/"+id+".webp");
    const file=readFileSync(path.resolve(__dirname,"..",relative));
    const format=file.toString("ascii",12,16);
    assert(["VP8 ","VP8X"].includes(format),w.name+" static format");
    const dimensions=format==="VP8X"
      ? [file.readUIntLE(24,3)+1,file.readUIntLE(27,3)+1]
      : [file.readUInt16LE(26)&0x3fff,file.readUInt16LE(28)&0x3fff];
    assert.deepEqual(dimensions,[480,270],w.name);
    if(format==="VP8X")assert.equal(file[20]&2,0,w.name+" animated preview");
  }
});
