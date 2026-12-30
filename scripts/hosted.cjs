"use strict";

// Manual promotion only. Run node scripts/hosted.cjs /path/to/private-approvals.json.
// The build never reads a discovery feed, credentials or raw interaction notes.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {createHash} = require("node:crypto");
const {validate, validity} = require("../src/hosted.js");
const read = file => fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");
const catalog = JSON.parse(read("data/catalog.js").split("const catalog = ")[1].trim().replace(/;$/,""));
const worlds = new Map(catalog.worlds.map(w=>[w.id,w]));
const pins = new Set(require("./live-worlds.json").map(g=>g.id));
const text = (s, min=1, max=300) => typeof s === "string" &&
  s.trim().length>=min && s.length<=max && !/[<>\p{Cc}]/u.test(s);
const sourceURL = s => text(s) && /^https:\/\/[a-z0-9.-]+\.[a-z]+\/[\w./@-]*$/.test(s);
const repository = /^https:\/\/github\.com\/[\w-]+\/[\w.-]+$/;
const post = /^https:\/\/x\.com\/\w{1,15}\/status\/[1-9]\d{0,19}$/i;
const neon = /^https:\/\/neongamewall\.com\/game\/[\w-]+\/?$/;
function subject({id,url,name,maker,repo}) {
  return createHash("sha256").update(JSON.stringify([id,url,name,maker,repo||null])).digest("hex");
}

// Operator-reviewed public snapshots. Each ID binds exactly one title, maker,
// launch URL and repository using subject() above, plus its own YC game slug
// and observed count. These are evidence only. No entry can start a frame.
const ycDay="2026-12-26";
const ycGames=new Map([
  // Existing catalog, including two pins that remain ineligible for embedding.
  ["e3a013f0e138",["f2f4851e51dbd1d42c5c1c741db683e9e7e68ba18174ee75ff41eced92f69087","the-general-from-france-1v",193]],
  ["ec06ea8e9719",["8b46ae97e82475e1d201eaa6212378b52d0c839b2233889230b4d1f84ce765a8","skywing-iy",170]],
  ["dcd5e1c8caad",["9637f3ab5e3fecfd4b46c0f3192a3fec187de9046205b346b1f965ff60b20fc8","san-francisco-parking-simulator-gh",148]],
  ["c0f3f5c50be5",["825d9099b3b735423f10357c5b15d96f6d343eb337367f29efd29a504ffa6c3d","kowloon-walled-city-1",144]],
  ["307a83b841c8",["d2a6bf33b6b6e523ecd59baade32f0bbeb9b6beadd923223edd264a9ff178049","vibe-skate-lj",106]],
  ["5c0c18eb5431",["35318b8bb6d4a967c2c84a24df7bbb9edf747b3efa1edf18b6cc1af619accea4","cargo-ship-crane-operator-1jf",102]],
  ["fadf3be5590b",["78cd8fafb0b51d085352806f28277727015b93f20617b576326b4cb6263201f2","under-the-street-1jj",100]],
  // Additional candidates require individual input reviews and supplements.
  ["f6c5f1a781e5",["fe9d1bdbd7b8b8ae6f4ce18a61018cf615eb8d31c355c1ffe121d2c4a5037d40","old-london-bridge-1600-m6",253]],
  ["3cea76e8b96a",["740f8c7277bd48c65f47c357f33870d8d1881593b919a68c89a0dfb28bcf25f3","price-sticker-after-hours-hf",195]],
  ["a78044091925",["59b36fa19cfc0ed4c39767ad442e595611b94f933c2c2b1518ae8581a61300f2","bridge-e-oo-gu",188]],
  ["78bda92a7b2b",["2314ab7f349c24dfbb1323fca4e78dcc1e0918470f1a87144695a0c095a374b3","office-printer-64",187]],
  ["dcbb67c3c4d1",["e1b2bab3c769d51fb6c54d98df567253c4d7b5f3daf851dc30e632e6fefab140","formula-drip-fz",172]],
  ["d9fb55e79323",["9bf278d1a94025f36eeed345e49b97ac7514d0c877f80e1b7a4a30b2f034b0da","doctor-astra-f7",158]],
  ["6766f90ccc89",["7edfb6a1fe5c3977f2412e2d7d50bd3743b63611ebf13b35d786463b58575e96","the-human-atlas-7y",157]],
  ["27700db72d06",["2e768bd087b937496a52e0fe12dc68701c5973178ad786477a6ca4f968ec4216","final-boss-6b",151]],
  ["ea525ea1ee97",["b2fd8b9d414a387d8e4a9efb730797df4e03dba9f48f5d1b9fc6369849440eda","until-the-sun-sets-twice-4m",132]],
  ["80cf71c77aca",["12e8030acf3a43db9a2af9756042ff94ca844330aea1e83aff9aed1b37417a38","vesper-sunfall-81",120]],
  ["0beadae806bd",["4f143e8e3d73f705478e9c8901912f934416b9bb0b30177217780aac2de4835a","daytona-mt-baker-lv",106]],
  ["19ac9a313250",["5b5c064578388b3c4a028dcd3f50ea01bf457baa3d6a61563225a0acb23cb941","inbound-ds",106]],
  ["6c98714ff87a",["0bad42b4ee70956a24c9a130ff4e663b289f1f7b8b6b39af2fb99ba1af2b7d04","dead-current-id",104]],
  ["c6dbb8031663",["d38f2a6aee07ef7329e1c21635d4eb203ae2aa88b31fe156579111c29f017890","angkor-wat-1150-today-1dl",102]],
  ["651660a91ed3",["99ebdc4a98fea1fc181aefe0997c863d5164bd2706cbd99ce97d2b748ac4789c","dragon-ball-red-ribbon-7s",102]],
  ["973a4e308ee5",["5ae0e38a8033a600ced2bb274969ae8ef8d6ca9ce5406813472685d01c35c160","presort-1jg",101]],
]);
function ycProof(a) {
  const row=ycGames.get(a.id);
  if (!row) return false;
  const [identity,slug,count]=row;
  const {kind,unit,value,date,source,window}=a.proof;
  return identity===subject(a) && source==="https://astra-games.ycombinator.com/g/"+slug &&
    (a.creatorSource===source || a.creatorSource===a.repo) && window==="Game snapshot" &&
    kind==="likes" && unit==="likes" && value>=100 && value===count && date===ycDay;
}

// This SF creator linked the launch in a reply to his original post.
// Only that original post supplies likes. The rounded 7.3K display has
// a conservative floor of 7,250. Do not add engagement from the replies.
const sfPost="https://x.com/thijs/status/2091909073038082139";
function sfProof(a) {
  const {provider,kind,unit,source,value,date,window}=a.proof;
  return a.id==="55d410e92aac" && a.url==="https://sf.thijs.gg/" &&
    a.name==="San Francisco: The Game" && a.maker==="Thijs Simonian" && a.repo===null &&
    source===sfPost && provider==="X" && kind==="likes" && unit==="likes" &&
    value===7250 && date==="2026-12-26" && window==="Post snapshot";
}

// Existing catalog games may also qualify on reviewed in-frame gameplay.
// Bind the receipt to the exact creator, launch, build identity and controls.
// A successful workflow, an original-site visit or an input alone cannot add
// an approval. The release still requires an explicit hosted-list entry.
function embeddedReview(a,world) {
  const review=a.mirrorOnly?require("../review/potku-controls.json"):require("../review/embedded-controls.json");
  const local=require("./local-controls.cjs");
  const entry=a.mirrorOnly?review:(local.receipt(a.id) || review.worlds[a.id]);
  const checked=entry?.checked ?? review.checked;
  if(a.mirrorOnly){
    const mirror=require("../data/creator-mirrors.json").find(m=>m.id===a.id);
    if(!mirror || entry.id!==a.id || entry.sha256!==mirror.sha256 || a.mirrorSha256!==mirror.sha256 ||
        mirror.hostedUrl!==a.hostedUrl || a.repo!=="https://github.com/"+mirror.repo)return false;
  }
  world=world||a.supplement;
  if(!world || !entry || entry.subject!==subject(a) || a.hostedUrl!==world.url ||
      entry.creator!==a.creatorSource || a.checked!==checked)return false;
  const {kind,unit,value,date,source,window}=a.proof;
  const profiles=["desktop","touch"].filter(device=>entry[device]);
  const first=entry[profiles[0]];
  if(!first || kind!=="interaction" || unit!=="device profiles" || value!==profiles.length ||
    date!==checked || window!=="In-page controls" ||
    source!==(first.local ? local.source(a.id) :
      "https://github.com/IshanGoyal/world-index/actions/runs/"+(first.run||review.run)+"/job/"+first.job) ||
    a.controls!==first.controls || a.touchControls!==entry.touch?.controls)return false;
  return profiles.every(device=>{
    const r=entry[device];
    if(a.mirrorOnly){
      const {before,after}=r;
      if(before?.mode!=="play" || after?.mode!=="play" || !(Math.abs(before.steer)<0.1) ||
          after.kick!==1 || !(after.steer>0.3) || !(Math.hypot(after.x-before.x,after.z-before.z)>0.4))return false;
    }
    if(r.local){
      const card=require("../review/tour-quality.json").find(row=>row.id===a.id)?.[device];
      return !a.mirrorOnly && card?.ms===r.ms && card.directOnly===r.directOnly &&
        local.reviewed(a.id,device,a.hostedUrl,card.local);
    }
    return Number.isSafeInteger(r.job) && r.job>0 && r.colors>4 && r.ms>0 &&
      text(r.action,5) && text(r.result,8) && text(r.controls,8);
  });
}

// Do not add across sources or treat a rating or a page view as play.
function qualifies(a, world) {
  const {kind,value,unit,provider,source,window}=a.proof;
  if (!Number.isSafeInteger(value) || !text(window) || !sourceURL(source)) return false;
  if (provider==="Tab Tourist") return embeddedReview(a,world);
  if (provider==="GitHub") return kind==="stars" && unit==="GitHub stars" && value>=25 &&
    source===a.repo && repository.test(source);
  if (provider==="YC Astra Games") return ycProof(a);
  const auxiliary=source===sfPost && sfProof(a);
  if (source===sfPost && !auxiliary) return false;
  if (world && !world.sources?.includes(source) && !auxiliary) return false;
  const attributed = post.test(source) && (auxiliary || source===(world ? world.post : a.creatorSource));
  if (provider==="X") return attributed && window==="Post snapshot" && kind===unit &&
    ((kind==="likes" && value>=25) || (kind==="reposts" && value>=5));
  if (kind==="report") return value>=1000 && ["players","unique devices"].includes(unit) &&
    ((provider===a.maker && attributed) || (provider==="Neon Gamewall" && neon.test(source)));
  if (window!=="Total at snapshot") return false;
  if (provider==="Neon Gamewall") return kind==="visits" && unit==="outbound clicks" &&
    value>=500 && neon.test(source);
  return ["plays","players"].includes(kind) && unit===kind && value>=100 &&
    ((provider==="GGGames" && /^https:\/\/gggames\.cc\/game\/[\w-]+\/?$/.test(source)) ||
     (provider==="VibeGameBox" && /^https:\/\/vibegamebox\.com\/games\/[\w-]+\/?$/.test(source)));
}
function checkEntry(a) {
  const {id,name,maker,repo,url,creatorSource}=a;
  validate(a,"tabtourist.com");
  assert(text(name) && text(maker) && !/^(unknown(?: creator| maker| developer)?|uncredited|anonymous|n\/a|tbd|-+)$/i.test(maker.trim()),"Missing attribution");
  assert(repo===null || (text(repo) && repository.test(repo)),"Invalid repository");
  assert(sourceURL(creatorSource) && creatorSource!==url,"Missing creator evidence");
  assert(!pins.has(id),"Cannot replace a pinned world");
  const w=worlds.get(id);
  if(a.mirrorOnly)assert.equal(a.proof.provider,"Tab Tourist");
  if(a.id==="9e2b7fa1b098")assert.equal(a.mirrorOnly,true,"Potkukelkka requires the verified local build");
  // Touch evidence for a standalone copy is specific to its reviewed hash.
  if (a.touchControls && !a.mirrorOnly) {
    assert.equal((w || a.supplement)?.phone, "touch", "Touch instructions require a matching phone review");
  }
  if (w) {
    assert(!a.supplement && !w.unconfirmed && !w.interstitial &&
      (!w.status || w.status==="published"),"Unavailable catalog entry");
    assert.equal(subject(a),subject(w),"Directory identity changed");
    assert(creatorSource===w.evidence?.url || creatorSource===w.repo ||
      creatorSource===w.post || w.sources?.includes(creatorSource) ||
      (creatorSource===sfPost && sfProof(a)),"Creator evidence changed");
  } else {
    assert(a.supplement && !catalog.worlds.some(v=>(v.name===name && v.maker===maker) ||
      new URL(v.url).href===new URL(url).href || (repo && repo===v.repo)),"Missing or duplicate extra world");
    assert.equal(subject(a),subject(a.supplement),"Extra world identity changed");
  }
  assert(qualifies(a,w),"Missing qualifying social proof or in-page review");
}
function extra(row) {
  const {id,name,maker,repo,url,checked,controls}=row;
  const {place,country="",modes,terms=[],phone="desktop",summary}=row.supplement;
  assert(text(place) && text(country,0) && text(summary,8),"Missing description");
  assert(Array.isArray(modes) && modes.length && Array.isArray(terms) &&
    [...modes,...terms].every(s=>text(s)),"Invalid search metadata");
  assert(["desktop","limited","touch"].includes(phone),"Invalid phone support");
  return {id,name,maker,repo,url,place,country,modes,terms,phone,summary,controls,
    checked,added:checked,signals:{}};
}
function compile(records, now=Date.now()) {
  assert(Array.isArray(records),"Supply an array of operator approvals");
  const seen=new Set();
  return records.map(row=>{
    const {id,name,maker,url,hostedUrl,repo,checked,controls,creatorSource}=row;
    assert(row.approved===true && row.mode==="embed" && row.verdict==="interactive","Unapproved review");
    assert(text(row.action,10,1200) && text(row.result,10,1200) &&
      row.action!==row.result && text(row.device,8,400),"Missing input evidence");
    assert.equal(row.subject,subject(row),"Review does not match the world");
    assert(row.proof,"Missing social proof");
    const {kind,value,unit,provider,source,date,window}=row.proof;
    const proof={kind,value,unit,provider,source,date,window};
    const a={id,name,maker,url,hostedUrl,repo,checked,controls,creatorSource,proof};
    if(row.mirrorOnly===true){a.mirrorOnly=true;a.mirrorSha256=row.mirrorSha256;}
    if(row.supplement) a.supplement=extra(row);
    if(row.touchReview) {
      const r=row.touchReview;
      assert(r.url===hostedUrl && r.verdict==="interactive", "Different touch target or incomplete review");
      assert(text(r.action,10,1200) && text(r.result,10,1200) && r.action!==r.result &&
        text(r.device,8,400) && text(r.controls,8), "Missing touch evidence");
      assert(["portrait","landscape"].includes(r.orientation), "Invalid phone orientation");
      const day=Date.parse(r.checked);
      assert(Number.isFinite(day) && day<=now && new Date(day).toISOString().slice(0,10)===r.checked, "Invalid touch review date");
      a.touchControls=r.controls;
      if(r.orientation==="landscape") a.landscape=true;
    }
    checkEntry(a);
    const range=validity(a);
    assert(now>=range.checked && now<range.expires,"Stale or future review or proof");
    for(const key of new Set([id,new URL(url).href,new URL(hostedUrl).href,repo||id,
      JSON.stringify([name,maker]).toLowerCase(),source])) {
      assert(!seen.has(key),"Duplicate creator game, address or social proof");
      seen.add(key);
    }
    return a;
  });
}
function generate(list) {
  return '"use strict";\n// Generated by scripts/hosted.cjs from individually approved interaction reviews.\n' +
    'const HostedList = ' + JSON.stringify(list,null,2) + ';\n' +
    'if (typeof module !== "undefined" && module.exports) module.exports = HostedList;\n';
}
if(require.main===module) {
  assert.equal(process.argv.length,3,"Supply the private approvals file path");
  const list=compile(JSON.parse(fs.readFileSync(process.argv[2],"utf8")));
  fs.writeFileSync(path.join(__dirname,"../src/hosted-list.js"),generate(list));
  console.log("Approved creator games:",list.length,"including",list.filter(a=>a.supplement).length,"additional worlds.");
}
module.exports={compile,checkEntry,subject,generate};
