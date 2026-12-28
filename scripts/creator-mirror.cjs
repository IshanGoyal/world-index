"use strict";

// Mirror reviewed, pinned single-file releases only. Stage them as inert,
// content-addressed downloads. Never run upstream code during the build.
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {join} = require("node:path");
const {readFileSync,writeFileSync,lstatSync} = require("node:fs");
const {source,pack} = require("./mirror.cjs");
const {approvals,validity,validate,unavailable:held} = require("../src/hosted.js");
const releases = require("../data/creator-mirrors.json");
const limits = {file:4*1024*1024,attemptMs:6000};
const potku = require("./potku.cjs");
const regolith=require("./regolith.cjs");
const expected = {
  "ea7dbffeecda":["winchxyz/moon-rover","f5f25ba6bf7477c612b408b265c9275a4fd1200d","LICENSE","LICENSE"],
  "9e2b7fa1b098":["timborovkov/potkukelkka","4ec00d362001815c57032a01b332f52ef5c8c17f",
    "LICENSE","public/lib/THREE-LICENSE.txt"],
  "973a4e308ee5":["snowmaker/recycling-sorter","69d4d2c64dc93c977b435c5912c9c06219dd7bc7",
    "LICENSE","LICENSE-ASSETS.md","CREDITS.md","web/vendor/THREE-LICENSE.txt"],
  "b34a5e54cfd5":["StarKnightt/operation-ironhold","93ecc95b826b3a1ae02877c430f19a2276690b74",
    "LICENSE","LICENSE"],
  "5792634e6849":["Quinten/black-hole-square","4a760a0f3d182c833e345937a0fe4b7704afd737","LICENSE"]
};
function inputs(r) {return [r.entry,...(r.modules||[]),...(r.library?[r.library]:[]),...r.notices];}
function review(r) {
  assert(Object.hasOwn(expected,r.id),"Missing mirror review");
  assert.deepEqual([r.repo,r.ref,...r.notices.map(f=>f[0])],expected[r.id],"Revision or notices changed");
  if (r.id==="9e2b7fa1b098") {
    potku.review(r);
    assert(!r.library);
  } else if(r.id==="ea7dbffeecda"){
    regolith.review(r);
    assert(!r.library);
  } else assert(!r.modules);
  const game = approvals.find(a=>a.id===r.id);
  if (r.id==="9e2b7fa1b098") assert(game?.mirrorOnly && game.mirrorSha256===r.sha256,"Missing local-only approval");
  validate(game,"tabtourist.com");
  assert.equal(game.repo,"https://github.com/"+r.repo);
  assert.equal(game.hostedUrl,r.hostedUrl);
  assert.equal(game.name,r.name);
  assert(/^[a-f0-9]{64}$/.test(r.sha256),"Unreviewed output");
  assert(r.license && r.credit && r.credit.length>30,"Missing attribution");
  for (const tuple of inputs(r)) {
    const [path,hash] = tuple;
    assert(/^[a-f0-9]{40}$/.test(hash) && /^[\w.-]+(\/[\w.-]+)*$/.test(path) && !path.includes(".."));
    if(tuple.length!==2) {
      if(r.id==="ea7dbffeecda"){
        assert.deepEqual(tuple.slice(2),["mrdoob/three.js","r160"]);
        continue;
      }
      assert.equal(r.id,"b34a5e54cfd5");
      assert.deepEqual(tuple.slice(2),["mrdoob/three.js","r128"]);
    }
  }
  if(r.id==="b34a5e54cfd5"){
    assert.deepEqual(r.library,["build/three.min.js","b14f47c0908bab15e890b468d53bb07db0be3a18","mrdoob/three.js","r128"]);
    assert.deepEqual(r.notices[1],["LICENSE","5303437e406ed22d8cb0b4c12398870792a25878","mrdoob/three.js","r128"]);
  }
  return validity(game);
}
function once(html,target,replacement){
  assert(html.includes(target) && html.indexOf(target)===html.lastIndexOf(target),"Unexpected game markup");
  return html.replace(target,()=>replacement);
}
const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'; connect-src \'none\'; frame-src \'none\'; worker-src \'none\'"><meta name="tt-mirror">';
function assemble(r,buffers) {
  if (r.id==="9e2b7fa1b098") return potku.assemble(r,buffers);
  if (r.id==="ea7dbffeecda") return regolith.assemble(r,buffers);
  const get = tuple => new TextDecoder("utf-8",{fatal:true}).decode(buffers.get(tuple[1]));
  let html = once(get(r.entry),"<head>","<head>"+policy);
  if (r.id==="b34a5e54cfd5") {
    const lib = get(r.library);
    assert(!/<\/script/i.test(lib));
    html = once(html,'<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
      "<script>"+lib+"</script>");
  }
  if (r.id==="5792634e6849") {
    // Keep the original supporter checks, but omit the public demo's
    // unconditional supporter flag. The sandbox starts with empty state
    // and offers only the ordinary free puzzle sequence.
    html=once(html,'z.Z.save("payed",!0);',"");
    assert(!html.includes('save("payed"') && html.includes('load("payed")'));
    // Omit the optional cue engine, its data and calls.
    const remove=(start,end,body)=>{
      const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
      assert(a>0 && b>a && html.lastIndexOf(start)===a,"Unreviewed cue data");
      html=html.slice(0,a)+body+html.slice(b);
    };
    remove("5378:(e,t,a)=>{","2272:(e,t,a)=>{","5378:()=>{},");
    remove(",d={bass:[","let m=!",";");
    html=html.replace(/g\.Z\.playSong\(\{[^{}]*\}\)/g,"void 0")
      .replace(/i\.Z\.playSong\((?:[dh]|[fg]\[a\])\)/g,"void 0");
    assert(!/playSong|AudioContext|melody:|bass:/.test(html));
    // Preserve the original level rules. The game's ordinary in-memory
    // object survives for the visit without depending on origin storage.
    for(const token of [
      '<link rel="manifest" href="manifest.json">',
      '<link rel="icon" type="image/png" href="icon.png">',
      '<link rel="apple-touch-icon" href="icon.png">',
      '<meta name="monetization" content="$ilp.uphold.com/N3GyWXpENLq4">',
      ',"serviceWorker"in navigator&&window.addEventListener("load",(e=>{navigator.serviceWorker.register("./sw.js").then((e=>{}),(e=>{}))}))',
      ',localStorage.setItem(r.u2+" Data",JSON.stringify(s))'
    ]) html=once(html,token,"");
    html=once(html,'localStorage.getItem(r.u2+" Data")','null');
  }
  assert(!/<script\b[^>]*\bsrc\s*=/i.test(html),"External script in mirror");
  const notice=[r.name+" — "+r.license,r.credit,
    "https://github.com/"+r.repo+"/tree/"+r.ref,
    ...r.notices.map(t=>"https://github.com/"+(t[2]||r.repo)+"/blob/"+(t[3]||r.ref)+"/"+t[0]+"\n"+get(t))].join("\n\n");
  assert(!notice.includes("-->"));
  html=once(html,"</html>","</html>\n<!--\n"+notice+"\n-->\n");
  const bytes=Buffer.from(html);
  assert(bytes.length<=limits.file);
  const hash=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  const sha256=createHash("sha256").update(bytes).digest("hex");
  return {bytes,notice,meta:{hash,sha256,bytes:bytes.length}};
}

// The same integrity checks apply to a scheduled isolated recheck and a
// production export. Source fetches are separate from browser execution.
async function verifiedBuild(r,request=fetch,budget={bytes:16*1024*1024,until:performance.now()+20000}) {
  review(r);
  const files=new Map();
  const queue=inputs(r);
  // Verify the entry first. Batch remaining dependencies within the
  // existing size and time limits to fit multi-module releases.
  const load=async tuple=>{
    const bytes=await source(r,tuple,limits.file,budget,request,limits);
    if(bytes)files.set(tuple[1],bytes);
    return !!bytes;
  };
  if(!await load(queue.shift()))return null;
  while(queue.length){
    const results=await Promise.all(queue.splice(0,3).map(load));
    if(!results.every(Boolean))return null;
  }
  const build=assemble(r,files);
  assert.equal(build.meta.sha256,r.sha256,"Unreviewed mirror output");
  return build;
}

async function mirrorCreators(output,{request=fetch,now=Date.now(),exclude=new Set(),lunarProof=null}={}) {
  const dir=join(output,"_worlds"), path=join(output,"src","creator-mirror.js");
  assert(lstatSync(dir).isDirectory() && lstatSync(path).isFile());
  const client=readFileSync(path,"utf8");
  const marker="/*verified-creator-builds*/{}";
  assert(client.includes(marker),"Expected fresh static export");
  const budget={bytes:16*1024*1024,until:performance.now()+20000};
  const map={},credits=[],unavailable=[];
  const lunar=require("../data/regolith-candidate.json");
  const until=regolith.alternate(lunar,lunarProof,require("../src/device-passes.js"),now);
  const approved=until?[...releases,lunar]:releases;
  assert.equal(new Set(approved.map(r=>r.id)).size,approved.length);
  await Promise.all(approved.filter(r=>!exclude.has(r.id)).map(async r=>{
    const {checked,expires}=review(r);
    // A standalone build is inert until the player has a current device
    // receipt. Keep the exact pinned bytes available for weekly renewals.
    const pinned=approvals.some(a=>a.id===r.id && a.mirrorOnly && a.mirrorSha256===r.sha256);
    if(now<checked || (now>=expires&&!pinned)){unavailable.push(r.id);return;}
    const build=await verifiedBuild(r,request,budget);
    if(!build){unavailable.push(r.id);return;}
    writeFileSync(join(dir,build.meta.hash+".bin"),build.bytes,{flag:"wx"});
    // Match the pinned games' transport. Keep the exact reviewed output
    // for browsers without DecompressionStream and for a failed transfer.
    const compact=pack(build.bytes);
    if(compact){
      writeFileSync(join(dir,compact.id+".bin"),compact.data,{flag:"wx"});
      build.meta.packed=compact.id;
    }
    credits.push(build.notice);
    if(r===lunar)build.meta.alternateUntil=Math.min(until,expires);
    // Expired local-only builds remain usable for renewal checks, but
    // speculative opener requests require a current, available route.
    if(!held(r.hostedUrl,Infinity))Object.assign(build.meta,{checked,expires});
    map[r.id]=build.meta;
  }));
  writeFileSync(join(output,"creator-licenses.txt"),credits.sort().join("\n\n")+"\n",{flag:"wx"});
  const ordered=Object.fromEntries(Object.entries(map).sort());
  writeFileSync(path,once(client,marker,JSON.stringify(ordered)));
  return {worlds:Object.keys(map).length,available:Object.keys(ordered),unavailable};
}
module.exports={verifiedBuild,mirrorCreators,releases,review,assemble,inputs};
