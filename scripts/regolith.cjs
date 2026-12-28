"use strict";
// Offline, static linker for exactly one reviewed release. Never execute
// creator scripts, import a package or resolve a path outside the manifest.
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {posix}=require("node:path");
const {Script}=require("node:vm");
const digest=data=>createHash("sha256").update(data).digest("hex");
const blob=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
function review(r) {
  assert.equal(r.id,"ea7dbffeecda");
  assert.equal(r.sha256,"475b55c3c2bfe6b46e9906e45fbb8a3e4450e9166487fedb69a92dc0bc2516e2");
  assert.equal(digest(JSON.stringify([r.repo,r.ref,r.entry,r.modules,r.notices])),"60e17a41b488be02e505ad30ef0f36fee7c60abb7eea8a5a10adbf3b09f2efa1","Unreviewed lunar build inputs");
}
const policy='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'; connect-src \'none\'; frame-src \'none\'; worker-src \'none\'"><meta name="tt-mirror">';
function assemble(r,files){
  review(r);
  function read([name,hash]){
    const b=files.get(hash);
    assert(b && b.length<=2*1024*1024 && blob(b)===hash,name);
    return new TextDecoder("utf-8",{fatal:true}).decode(b);
  }
  const modules=new Map(r.modules.map(t=>[t[0],read(t)]));
  const used=new Map(),parts=[];
  const resolve=(from,name)=>name==="three"?"vendor/three/three.module.js":
    name.startsWith("three/addons/")?name.replace("three/addons/","vendor/three/examples/jsm/"):
    posix.join(posix.dirname(from),name);
  function link(path) {
    if(used.has(path))return used.get(path);
    const label="__unit"+used.size;
    used.set(path,label);
    let code=modules.get(path);
    assert(code,path);
    if(path==="src/main.js"){
      // The upstream audio module is never fetched. Keep the game's event
      // callbacks inert and omit the unused audio controls.
      code=code.replace("import { Audio } from './core/audio.js';",
        "class Audio { init(){} resume(){} setMusic(){} setVolumes(){} ui(){} discovery(){} radio(){} thud(){} chirp(){} clunk(){} echo(){} update(){} musicTick(){} }")
        .replace(/^  seg\('SCORE'.*\n.*$/m,"")
        .replace(/^  rng\('(?:EFFECTS|MUSIC) VOLUME'.*$/gm,"")
        .replace("quality: guessQuality()","quality: 'low'")
        .replace("await new Promise(r => setTimeout(r, 260));","");
    }
    // The opaque frame disallows pointer lock. Drag for mouse look instead.
    if(path==="src/core/input.js")code=code.replace(/^ +if .+requestPointerLock.+$/gm,"")
      .replace("if (this.mouse.locked) {","if (e.buttons && this.enabled) {");
    // Keep the full survey and crater field, reducing procedural texture sizes.
    if(path==="src/world/terrain.js")code=code.replace("MACRO_RES = 2048","MACRO_RES = 1024")
      .replace("FAR_RES = 512","FAR_RES = 256").replace("const CO = 640","const CO = 384");
    if(path==="src/main.js")code=code.replace("makeEarthTextures()","makeEarthTextures(512,256)")
      .replace("makeMoonAlbedo()","makeMoonAlbedo(256)");
    if(path==="src/core/save.js"){
      code="const bank=new Map(), storage={getItem:k=>bank.get(k),setItem:(k,v)=>bank.set(k,v),removeItem:k=>bank.delete(k)};\n"+
        code.replaceAll("localStorage.","storage.");
    }
    code=code.replace(/^import \* as THREE from 'three';$/gm,()=>"const THREE="+link(resolve(path,"three"))+";")
      .replace(/^import \{([^{}]+)\} from '([^']+)';$/gm,(_,names,name)=>
        "const {"+names.replace(/ as /g,":")+"}="+link(resolve(path,name))+";");
    // Game modules use named declarations, including multi-value consts.
    // The vendored library instead exports explicit lists with aliases.
    let names=[];
    code=code.replace(/^export \{([^{}]+)\};$/gm,(_,list)=>{
      names.push(list.trim().replace(/(\w+) as (\w+)/g,"$2:$1"));return "";
    }).replace(/^export (class|function\*?|const) (\w+)(.*)$/gm,(_,kind,key,tail)=>{
      names.push(key);
      if(kind==="const")for(const m of tail.matchAll(/,\s+(\w+)\s*=\s*[\d.-]/g))names.push(m[1]);
      return kind+" "+key+tail;
    });
    assert(!/^import |^export |<\/script/i.test(code),path);
    parts.push("const "+label+"=(()=>{\n"+code+"\nreturn {"+names.join(",")+"};\n})();\n");
    return label;
  }
  link("src/main.js");
  assert.equal(used.size,modules.size-1);
  const script='"use strict";\n'+parts.join("");
  new Script(script,{filename:"regolith.js"});
  const css=modules.get("src/ui/styles.css");
  assert(css&&!/<\/style|@import|url\(/i.test(css));
  const notice=[r.name+" — "+r.license,r.credit,"https://github.com/"+r.repo+"/tree/"+r.ref,
    ...r.notices.map(t=>"https://github.com/"+(t[2]||r.repo)+"/blob/"+(t[3]||r.ref)+"/"+t[0]+"\n"+read(t))].join("\n\n");
  assert(!notice.includes("-->"));
  const html=read(r.entry).replace("<head>","<head>"+policy)
    .replace('<link rel="stylesheet" href="src/ui/styles.css?v=4" />',()=>"<style>"+css+"</style>")
    .replace(/<script type="importmap">[\s\S]*?<\/script>/,"")
    .replace('<script type="module" src="src/main.js"></script>',()=>'<script type="module">\n'+script+'\n</script>')
    .replace("</html>",()=>"</html>\n<!--\n"+notice+"\n-->\n");
  assert(html.includes(script)&&html.includes(policy)&&html.includes(notice)&&!/<script\b[^>]*\bsrc=|core\/audio\.js|<link rel="stylesheet"/i.test(html));
  const bytes=Buffer.from(html);
  assert(bytes.length<=4194304);
  const sha256=digest(bytes);
  assert.equal(sha256,r.sha256);
  return {bytes,notice,meta:{hash:blob(bytes),sha256,bytes:bytes.length}};
}
// A local receipt cannot grant entry to a creator site, or vice versa.
// Only an existing desktop AND touch approval can gain a second delivery.
function alternate(r,proof,passes,now=Date.now()){
  review(r);
  if(!proof || proof.id!==r.id || proof.sha256!==r.sha256 || proof.url!==r.hostedUrl ||
      !proof.environment || !proof.method)return null;
  const date=Date.parse(proof.checked), until=date+31*86400000;
  if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==proof.checked||now<date||now>=until)return null;
  for(const device of ["desktop","touch"]){
    const result=proof[device];
    if(passes[device]?.[r.id]!=="creator" || !result || result.device!==device ||
        !(Date.parse(result.at)>=date && Date.parse(result.at)<date+86400000) ||
        result.id!==r.id || result.sha256!==r.sha256 || !Number.isInteger(result.colors) || result.colors<=4 ||
        ![result.startMs,result.inputMs,result.responseMs].every(Number.isSafeInteger) ||
        !(0<result.startMs && result.startMs<=result.inputMs && result.inputMs<result.responseMs) ||
        result.action!==(device==="touch"?"Tap Array":"Press T")||result.result!=="Solar array deploying")return null;
  }
  return until;
}
module.exports={review,assemble,alternate};
