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

test("creator previews match the exact listing, maker and published artwork credit",()=>{
  const credits=readFileSync(path.join(__dirname,"../play/README.md"),"utf8").split("\n");
  for(const [id,title,maker,source] of [
    ["ef09d5ea20bb","Downhill SF","Higgsfield AI","https://downhill-sf.pages.dev/preview.jpg"],
    ["849a5e862768","Next Stop, Lah!","Zayne Zhang","github.com/zeyu2001/busdriver.sg/blob/main/public/card.jpg"],
    ["010f1151ce71","Tel Aviv, Alive","Tamir","tlv-alive-d26qt.spiritt.app/a/still.c5532718/wide.webp"],
    ["949c4bf69c9a","Second Melbourne","Bryce Adams and Oomba","second.melbourne/assets/second-melbourne-yarra.jpg"],
    ["a3e543f8f832","Manhattan","Blendi","cdn.patch.gg/media/levels/fb/8c/"]
  ]){
    const world=catalog.worlds.find(w=>w.id===id);
    assert.equal(world.name,title);
    assert.equal(world.maker,maker);
    assert.equal(art.path(world,catalog.featured),"play/art/"+id+".webp");
    const credit=credits.find(line=>line.startsWith("- ["+title+"]") && line.includes(source));
    assert(credit && credit.replace(/\[([^\]]+)\]\([^)]+\)/g,"$1").includes("by "+maker),title);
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
test("December gameplay captures and published screenshots are stored as 16:9 WebP files",()=>{
  const batch = [
    "0136931156ce", "03342cb059ee", "037814c6df21", "03bc21bafb21", "0477278b746a",
    "054d06aac140", "07066da3db99", "0a4a02d0e30d", "0c1a0c087bab", "0edb36d819f1",
    "10cac96d6514", "1405f2ede8c3", "14542ff79f15", "1475643dfd6a", "180ed8a25da3",
    "1871be7d1f09", "19068000e4eb", "194ba9335935", "1c9d90627c10", "1f2f511c6a02",
    "2060157afa1c", "20a3c262bc3d", "23830bca57f3", "26b628a0a623", "271b31f767ed",
    "2abf13f24137", "2c712eb426d9", "302c9c35d3fc", "30c6a41b971d", "30d3baf2251b",
    "30eaf851e9aa", "33166ac2e97e", "3568b4caba24", "35b3b6dcfb42", "35e33f9adb11",
    "364010c23a14", "36f09e08a4dd", "372c27acf127", "3844fa92409f", "3a7c4228219f",
    "3b6f3c26cabe", "3d7082b92f62", "3d8907314057", "3ea94ee0c02b", "40ebf1eecdfa",
    "418103d2353c", "42485e6a5165", "437cab632505", "43a0ca99b6de", "43e6cece379b",
    "4507d1da591a", "452f0e5b8bbd", "46f4415395a7", "47405379ee9a", "487182739510",
    "488369d3010c", "489542439e07", "48b6991ae2f2", "4c25ec0d37bc", "4c3ccc42438a",
    "4c761d524cfd", "51ed60c45714", "53ac7d8265f4", "5691341cf20c", "5a022f475ab1",
    "5a503b7083b8", "5b78854f7917", "5c9a8f851425", "5e95ea682596", "5fec879de0ab",
    "62bf2fd44375", "63804435f1d7", "6608cbfc438c", "66562a41c218", "6779c1695a4e",
    "69d974ad7edd", "69e96a1985f8", "6a7c2d98bdb2", "6b5ba14a343e", "6c031e09e218",
    "6c1d322b8a2e", "6c4f82768b4d", "6da11a5d4b26", "6e6b107d727c", "71b55df338bc",
    "72120d1ebec6", "757edc90a387", "768d66bd38d8", "77241e1e3221", "776ec4ebb554",
    "7d22b5252f1c", "7d7d0ddbc003", "7e90bf79e382", "7ef36e8a7150", "7f1b146695ce",
    "7f91fc2258a0", "807afcd3d082", "81c55882048f", "84387cc20dfc", "849a5e862768",
    "84aece4c4e21", "855e69e311ed", "86be3e9a25cd", "8724d18e9b56", "87649746febe",
    "88276ad8ebb4", "899763c321b2", "89fd306719c3", "8b5f346be712", "8b6ee0adc725",
    "8c3d54583ddd", "8d35c51cfe3f", "8d40365c8f71", "8d519dad6689", "8f382f04beac",
    "8f53bacb52ca", "90554bbf6b21", "90cc0756c607", "91b861114c45", "921cf280aff6",
    "929f38fa476a", "92d817bc7fed", "93467250f0aa", "948b4edcae42", "949c4bf69c9a",
    "94b7cd72e87e", "9645f6f202f6", "96c247087d84", "978b23c25878", "9865063bbd0c",
    "9a81a431311f", "9bdb01baa255", "9decb6a08423", "9ecca1056d03", "9ed33174b730",
    "a05538112662", "a0e8b648f33a", "a3171f949037", "a4696ddf4334", "a549f4bad4f4",
    "a5f326a79f07", "a611d2e180de", "a651daac9d49", "a756a9c2e666", "a823bd2c501a",
    "a89d3d475979", "ab0a8f5ae7a6", "ad94235d4b1f", "ae258cae30af", "ae373729025a",
    "b025500c294d", "b1c0830cd862", "b24f7f6331e4", "b27eaba52730", "b65d54684119",
    "b9ae22a093dd", "b9f7fe7d1341", "ba5c3ff1aec0", "babd9dab3fa6", "bc737f2c4b3f",
    "bc8b6ba83d84", "bc91752b9ee5", "bce6ef71780f", "be3c100ded72", "bf9dc4e91984",
    "c12987599139", "c24c0c2aa014", "c33678000d11", "c69bdd1522f1", "c81cd424aab1",
    "c8f94ac78694", "c986afa40a3a", "ca235d36747b", "ce0a450f5984", "ce6e641bef85",
    "d1bb9dc841c1", "d2b37c56b3f0", "d3a2c50e598b", "d4370735a085", "d6199010485a",
    "d800aed5007a", "d8602a756a06", "d9492cefea67", "d9ab36daffa8", "d9fd9a6f0682",
    "da564541986e", "dc991e438cf8", "de995caae043", "debad8e93a29", "dfa349e642b9",
    "e1430a32a099", "e3cc09811c2c", "e3cc3006f865", "e4b6f8ba5cf7", "e5c6d3916c58",
    "e5c8395cc25f", "e609c50aeafc", "e62865ac2b9b", "e64ce7920d83", "e7d7c2c2d1cb",
    "e85349608f5d", "ec06ea8e9719", "ec6f0794fe58", "ef0cb26f7dcc", "ef7a8f89730a",
    "f0af66485caf", "f500a5a51cf0", "f5ad56ae5f23", "f81c836efbfd", "f85957b38ad8",
    "f8b03c9d7f87", "f95c9821338f", "fb658e6dbfd9", "fb86c4e484f8", "fbd49154a2b5",
    "fc9df8efceec",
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

test("the original 368 listings have separate desktop, touch and preview decisions",()=>{
  const source=readFileSync(path.join(__dirname,"../docs/gameplay-audit-20261227.csv"),"utf8");
  const lines=source.trimEnd().split(/\r?\n/);
  const labels=lines.shift();
  assert(labels.includes('"Desktop","Mobile (touch emulation)"'));
  const seen=new Set();
  for(const line of lines){
    // All fields are quoted. The report normalizes line breaks within cells.
    const fields=Array.from(line.matchAll(/(?:^|,)"((?:[^"]|"")*)"(?=,|$)/g),m=>m[1].replaceAll('""','"'));
    assert.equal(fields.length,14);
    const [name,desktop,touch,preview,route,dNote,mNote,,url,source,dJobs,mJobs,artJob,id]=fields;
    assert.match(id,/^[a-f0-9]{12}$/);
    assert(!seen.has(id),name);
    seen.add(id);
    assert.match(url,/^https:\/\//);
    for(const [result,note,jobs] of [[desktop,dNote,dJobs],[touch,mNote,mJobs]]){
      assert.match(result,/^(Verified|Unverified|On hold)$/);
      assert.equal(result==="On hold",route==="Unavailable");
      assert(note && note!=="Pending",name);
      assert.match(jobs,/^\d+(?: \/ \d+)*$/,name);
    }
    if(preview==="In-game capture"||preview==="Published screenshot"){
      assert.match(source,/^https:\/\//);
      assert.match(artJob,/^(?:\d+|[0-9a-f]{40})$/);
      assert.equal(art.path({id},[]),"play/art/"+id+".webp");
    }else assert(["No verified frame","Already covered"].includes(preview));
  }
  assert.equal(seen.size,368);
});
